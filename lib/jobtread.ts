import {
  CREW_TASK_TYPE_IDS,
  EMPLOYEE_OUT_TASK_TYPE_ID,
  FOREMAN_FIELD_ID,
  INSTALL_TASK_TYPE_IDS,
  JOB_ISSUE_TASK_TYPE_ID,
  ORG_ID,
  SUB_INSTALL_TASK_TYPE_ID,
  isSubInstallTask,
  matchCrewFromNames,
  matchCrewFromText,
} from "./crews";
import {
  currentWeekRange,
  etDateString,
  etOffsetForDate,
  formatMonthLabel,
  formatWeekLabel,
  monthToDateRange,
  nextDay,
  rangesOverlap,
} from "./dates";
import { crewCapacityHours, workingDaysInRange } from "./holidays";
import {
  laborBudgetHours,
  periodBudgetHours,
  type BudgetCostItem,
  type ScheduleTask,
} from "./budget";
import {
  buildPeriodMetrics,
  isTaskOnSchedule,
  summarizeTeam,
} from "./metrics";
import type { CrewId, CrewScore, JobHours, ScoreboardPayload } from "./types";

function offsetFor(isoDate: string): string {
  return etOffsetForDate(isoDate);
}

const PAVE_URL = "https://api.jobtread.com/pave";
const PAGE_SIZE = 20;
const MAX_PAGES = 100;

type Json = Record<string, unknown>;

interface TaskNode {
  id: string;
  name?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  progress?: number | null;
  taskType?: { id?: string | null; name?: string | null } | null;
  job?: { id?: string | null; number?: string | null; name?: string | null } | null;
  account?: { id?: string | null; name?: string | null } | null;
  assignedMemberships?: {
    nodes?: Array<{ user?: { name?: string | null } | null }>;
  } | null;
}

interface JobNode {
  id: string;
  number?: string | null;
  name?: string | null;
  customFieldValues?: {
    nodes?: Array<{ value?: unknown; customField?: { id?: string | null } | null }>;
  } | null;
}

export class JobTreadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobTreadError";
  }
}

async function pave(grantKey: string, organizationQuery: Json): Promise<Json> {
  const response = await fetch(PAVE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: {
        $: { grantKey },
        organization: {
          $: { id: ORG_ID },
          ...organizationQuery,
        },
      },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new JobTreadError(`JobTread request failed (${response.status})`);
  }

  const payload = (await response.json()) as Json;
  if (payload && typeof payload === "object" && "error" in payload && payload.error) {
    throw new JobTreadError("JobTread returned an error");
  }
  return payload;
}

function org(payload: Json): Json {
  const organization = payload.organization;
  if (!organization || typeof organization !== "object") {
    throw new JobTreadError("JobTread response missing organization");
  }
  return organization as Json;
}

async function paginateNodes<T>(
  grantKey: string,
  connectionName: string,
  connectionArgs: Json,
  selection: Json,
): Promise<T[]> {
  const nodes: T[] = [];
  let page: string | null = null;
  for (let i = 0; i < MAX_PAGES; i += 1) {
    const payload = await pave(grantKey, {
      [connectionName]: {
        $: {
          ...connectionArgs,
          size: PAGE_SIZE,
          ...(page ? { page } : {}),
        },
        nodes: selection,
        nextPage: {},
      },
    });
    const connection = org(payload)[connectionName] as
      | { nodes?: T[]; nextPage?: string | null }
      | undefined;
    nodes.push(...(connection?.nodes ?? []));
    page = connection?.nextPage ?? null;
    if (!page) break;
  }
  return nodes;
}

function assigneeNames(task: TaskNode): string[] {
  return (task.assignedMemberships?.nodes ?? [])
    .map((node) => node.user?.name)
    .filter((name): name is string => Boolean(name));
}

function foremanValue(job: JobNode | undefined): string | null {
  const values = job?.customFieldValues?.nodes ?? [];
  for (const entry of values) {
    if (entry.customField?.id && entry.customField.id !== FOREMAN_FIELD_ID) continue;
    if (typeof entry.value === "string" && entry.value.trim()) return entry.value;
  }
  return null;
}

function resolveCrew(input: {
  taskTypeId?: string | null;
  taskTypeName?: string | null;
  foreman?: string | null;
  assignees?: string[];
  text?: string | null;
}): CrewId | null {
  if (input.taskTypeId && CREW_TASK_TYPE_IDS[input.taskTypeId]) {
    return CREW_TASK_TYPE_IDS[input.taskTypeId];
  }
  const fromType = matchCrewFromText(input.taskTypeName);
  if (fromType) return fromType;
  const fromForeman = matchCrewFromText(input.foreman);
  if (fromForeman) return fromForeman;
  const fromAssignees = matchCrewFromNames(input.assignees ?? []);
  if (fromAssignees) return fromAssignees;
  return matchCrewFromText(input.text);
}

function isInstallTask(task: TaskNode): boolean {
  const typeId = task.taskType?.id ?? "";
  const typeName = task.taskType?.name ?? "";
  if (isSubInstallTask(typeId, typeName)) return false;
  if (typeId === EMPLOYEE_OUT_TASK_TYPE_ID) return false;
  if ((INSTALL_TASK_TYPE_IDS as readonly string[]).includes(typeId)) return true;
  return /crew|install/i.test(typeName) && !/employee out/i.test(typeName);
}

function isJobIssue(task: TaskNode): boolean {
  const typeId = task.taskType?.id ?? "";
  const typeName = task.taskType?.name ?? "";
  return (
    typeId === JOB_ISSUE_TASK_TYPE_ID ||
    /06:\s*job issue/i.test(typeName) ||
    /job issue/i.test(typeName)
  );
}

async function fetchTasks(
  grantKey: string,
  start: string,
  end: string,
  taskTypeIds: string[],
): Promise<TaskNode[]> {
  return paginateNodes<TaskNode>(
    grantKey,
    "tasks",
    {
      where: {
        and: [
          [["taskType", "id"], "in", taskTypeIds],
          ["startDate", "<=", end],
          ["endDate", ">=", start],
        ],
      },
    },
    {
      id: {},
      name: {},
      startDate: {},
      endDate: {},
      progress: {},
      taskType: { id: {}, name: {} },
      job: { id: {}, number: {}, name: {} },
      account: { id: {}, name: {} },
      assignedMemberships: {
        $: { size: 20 },
        nodes: { user: { name: {} } },
      },
    },
  );
}

async function fetchJobs(grantKey: string, jobIds: string[]): Promise<JobNode[]> {
  if (jobIds.length === 0) return [];
  const jobs: JobNode[] = [];
  for (let i = 0; i < jobIds.length; i += 50) {
    const chunk = jobIds.slice(i, i + 50);
    const page = await paginateNodes<JobNode>(
      grantKey,
      "jobs",
      { where: ["id", "in", chunk] },
      {
        id: {},
        number: {},
        name: {},
        customFieldValues: {
          $: {
            size: 10,
            where: [["customField", "id"], FOREMAN_FIELD_ID],
          },
          nodes: {
            value: {},
            customField: { id: {}, name: {} },
          },
        },
      },
    );
    jobs.push(...page);
  }
  return jobs;
}

async function fetchBudgetHours(
  grantKey: string,
  jobIds: string[],
): Promise<Map<string, number>> {
  if (jobIds.length === 0) return new Map();
  const items: BudgetCostItem[] = [];
  for (let i = 0; i < jobIds.length; i += 20) {
    const chunk = jobIds.slice(i, i + 20);
    const page = await paginateNodes<{
      quantity?: number | null;
      unit?: { name?: string | null } | null;
      document?: { name?: string | null } | null;
      job?: { id?: string | null } | null;
    }>(
      grantKey,
      "costItems",
      {
        where: {
          and: [
            [["job", "id"], "in", chunk],
            ["name", "like", "Labor - Installation%"],
            [["document", "type"], "customerOrder"],
            [["document", "status"], "approved"],
          ],
        },
      },
      {
        quantity: {},
        unit: { name: {} },
        document: { name: {} },
        job: { id: {} },
      },
    );
    for (const item of page) {
      items.push({
        quantity: item.quantity,
        unitName: item.unit?.name,
        documentName: item.document?.name,
        jobId: item.job?.id,
      });
    }
  }
  return laborBudgetHours(items);
}

async function fetchJobScheduleTasks(
  grantKey: string,
  jobIds: string[],
): Promise<ScheduleTask[]> {
  const tasks: ScheduleTask[] = [];
  if (jobIds.length === 0) return tasks;
  for (let i = 0; i < jobIds.length; i += 20) {
    const chunk = jobIds.slice(i, i + 20);
    const page = await paginateNodes<{
      startDate?: string | null;
      endDate?: string | null;
      job?: { id?: string | null } | null;
      taskType?: { id?: string | null; name?: string | null } | null;
    }>(
      grantKey,
      "tasks",
      {
        where: {
          and: [
            [["job", "id"], "in", chunk],
            [["taskType", "id"], "in", [...INSTALL_TASK_TYPE_IDS]],
          ],
        },
      },
      {
        startDate: {},
        endDate: {},
        job: { id: {} },
        taskType: { id: {}, name: {} },
      },
    );
    for (const task of page) {
      if (!task.job?.id) continue;
      if (isSubInstallTask(task.taskType?.id, task.taskType?.name)) continue;
      if (task.taskType?.id === SUB_INSTALL_TASK_TYPE_ID) continue;
      if (task.taskType?.id === EMPLOYEE_OUT_TASK_TYPE_ID) continue;
      tasks.push({
        jobId: task.job.id,
        startDate: task.startDate,
        endDate: task.endDate,
      });
    }
  }
  return tasks;
}

async function fetchPeriodHours(
  grantKey: string,
  jobIds: string[],
  start: string,
  end: string,
): Promise<Map<string, number>> {
  const hours = new Map<string, number>();
  if (jobIds.length === 0) return hours;

  for (let i = 0; i < jobIds.length; i += 25) {
    const chunk = jobIds.slice(i, i + 25);
    const payload = await pave(grantKey, {
      timeEntries: {
        $: {
          where: {
            and: [
              [["job", "id"], "in", chunk],
              ["startedAt", ">=", `${start}T00:00:00.000${offsetFor(start)}`],
              ["startedAt", "<", `${nextDay(end)}T00:00:00.000${offsetFor(nextDay(end))}`],
            ],
          },
          group: {
            by: [["job", "id"]],
            aggs: { minutes: { sum: "minutes" } },
          },
          size: 100,
        },
        withValues: {},
      },
    });
    const connection = org(payload).timeEntries as
      | { withValues?: Array<{ minutes?: number; job?: { id?: string } }> }
      | undefined;
    for (const row of connection?.withValues ?? []) {
      const jobId = row.job?.id;
      if (!jobId) continue;
      hours.set(jobId, (hours.get(jobId) ?? 0) + (row.minutes ?? 0) / 60);
    }
  }

  // Fallback to the specified job-level lifetime sum if a period group returns nothing
  // for jobs that still have logged time. Period hours stay preferred for week vs MTD.
  return hours;
}

async function fetchLifetimeHours(
  grantKey: string,
  jobIds: string[],
): Promise<Map<string, number>> {
  const hours = new Map<string, number>();
  if (jobIds.length === 0) return hours;
  for (let i = 0; i < jobIds.length; i += 25) {
    const chunk = jobIds.slice(i, i + 25);
    const jobs = await paginateNodes<{
      id: string;
      timeEntries?: { sum?: number | null };
    }>(
      grantKey,
      "jobs",
      { where: ["id", "in", chunk] },
      {
        id: {},
        timeEntries: { sum: { $: { field: "minutes" } } },
      },
    );
    for (const job of jobs) {
      hours.set(job.id, (job.timeEntries?.sum ?? 0) / 60);
    }
  }
  return hours;
}

function jobHoursForCrew(
  jobIds: Iterable<string>,
  budgets: Map<string, number>,
  actuals: Map<string, number>,
  scheduleByJob: Map<string, ScheduleTask[]>,
  period: { start: string; end: string },
): JobHours[] {
  return [...jobIds].map((jobId) => ({
    jobId,
    budgetHours: periodBudgetHours(
      Math.max(0, budgets.get(jobId) ?? 0),
      scheduleByJob.get(jobId) ?? [],
      period,
    ),
    actualHours: actuals.get(jobId) ?? 0,
  }));
}

function assignJobCrew(
  votes: Record<CrewId, number>,
): CrewId | null {
  const ranked = (Object.entries(votes) as Array<[CrewId, number]>).sort(
    (a, b) => b[1] - a[1],
  );
  if (!ranked[0] || ranked[0][1] === 0) return null;
  return ranked[0][0];
}

export async function buildLiveScoreboard(
  grantKey: string,
  now = new Date(),
): Promise<Omit<ScoreboardPayload, "sales">> {
  const today = etDateString(now);
  const week = currentWeekRange(now);
  const month = monthToDateRange(now);
  const queryStart = month.start < week.start ? month.start : week.start;
  const queryEnd = month.end > week.end ? month.end : week.end;

  const [installTasks, issueTasks] = await Promise.all([
    fetchTasks(grantKey, queryStart, queryEnd, [...INSTALL_TASK_TYPE_IDS]),
    fetchTasks(grantKey, queryStart, queryEnd, [JOB_ISSUE_TASK_TYPE_ID]),
  ]);

  const jobIds = [
    ...new Set(
      [...installTasks, ...issueTasks]
        .map((task) => task.job?.id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const jobs = await fetchJobs(grantKey, jobIds);
  const jobsById = new Map(jobs.map((job) => [job.id, job]));

  const crewJobs: Record<"week" | "month", Record<CrewId, Set<string>>> = {
    week: { martin: new Set(), temo: new Set(), fernando: new Set() },
    month: { martin: new Set(), temo: new Set(), fernando: new Set() },
  };
  const crewTasks: Record<"week" | "month", Record<CrewId, TaskNode[]>> = {
    week: { martin: [], temo: [], fernando: [] },
    month: { martin: [], temo: [], fernando: [] },
  };
  const jobVotes: Record<"week" | "month", Map<string, Record<CrewId, number>>> = {
    week: new Map(),
    month: new Map(),
  };

  for (const task of installTasks) {
    if (!isInstallTask(task)) continue;
    const job = task.job?.id ? jobsById.get(task.job.id) : undefined;
    const crew = resolveCrew({
      taskTypeId: task.taskType?.id,
      taskTypeName: task.taskType?.name,
      foreman: foremanValue(job),
      assignees: assigneeNames(task),
      text: `${task.name ?? ""} ${task.job?.name ?? ""}`,
    });
    if (!crew) continue;

    if (rangesOverlap(task.startDate, task.endDate, week.start, week.end)) {
      crewTasks.week[crew].push(task);
      if (task.job?.id) {
        const votes = jobVotes.week.get(task.job.id) ?? { martin: 0, temo: 0, fernando: 0 };
        votes[crew] += 1;
        jobVotes.week.set(task.job.id, votes);
      }
    }
    if (rangesOverlap(task.startDate, task.endDate, month.start, month.end)) {
      crewTasks.month[crew].push(task);
      if (task.job?.id) {
        const votes = jobVotes.month.get(task.job.id) ?? { martin: 0, temo: 0, fernando: 0 };
        votes[crew] += 1;
        jobVotes.month.set(task.job.id, votes);
      }
    }
  }

  for (const period of ["week", "month"] as const) {
    for (const [jobId, votes] of jobVotes[period]) {
      const crew = assignJobCrew(votes);
      if (crew) crewJobs[period][crew].add(jobId);
    }
  }

  const allJobIds = [
    ...new Set(
      (["week", "month"] as const).flatMap((period) =>
        (["martin", "temo", "fernando"] as CrewId[]).flatMap((crew) => [
          ...crewJobs[period][crew],
        ]),
      ),
    ),
  ];

  const [budgets, weekHours, monthHours, lifetimeHours, scheduleTasks] = await Promise.all([
    fetchBudgetHours(grantKey, allJobIds),
    fetchPeriodHours(grantKey, allJobIds, week.start, week.end),
    fetchPeriodHours(grantKey, allJobIds, month.start, month.end),
    fetchLifetimeHours(grantKey, allJobIds),
    fetchJobScheduleTasks(grantKey, allJobIds),
  ]);

  const scheduleByJob = new Map<string, ScheduleTask[]>();
  for (const task of scheduleTasks) {
    const list = scheduleByJob.get(task.jobId) ?? [];
    list.push(task);
    scheduleByJob.set(task.jobId, list);
  }

  const weekActuals = weekHours.size > 0 ? weekHours : lifetimeHours;
  const monthActuals = monthHours.size > 0 ? monthHours : lifetimeHours;

  const callbacks: Record<"week" | "month", Record<CrewId, number>> = {
    week: { martin: 0, temo: 0, fernando: 0 },
    month: { martin: 0, temo: 0, fernando: 0 },
  };

  for (const task of issueTasks) {
    if (!isJobIssue(task)) continue;
    const job = task.job?.id ? jobsById.get(task.job.id) : undefined;
    let crew = resolveCrew({
      taskTypeId: null,
      taskTypeName: null,
      foreman: foremanValue(job),
      assignees: assigneeNames(task),
      text: `${task.name ?? ""} ${task.job?.name ?? ""} ${task.account?.name ?? ""}`,
    });

    if (!crew && task.job?.id) {
      for (const id of ["martin", "temo", "fernando"] as CrewId[]) {
        if (crewJobs.month[id].has(task.job.id) || crewJobs.week[id].has(task.job.id)) {
          crew = id;
          break;
        }
      }
    }

    if (!crew && task.account?.name) {
      const related = installTasks.find((install) =>
        (install.job?.name ?? "").toLowerCase().includes(
          task.account!.name!.split(",")[0].toLowerCase(),
        ),
      );
      if (related) {
        crew = resolveCrew({
          taskTypeId: related.taskType?.id,
          taskTypeName: related.taskType?.name,
          assignees: assigneeNames(related),
          text: related.name,
        });
      }
    }

    if (!crew) continue;
    if (rangesOverlap(task.startDate, task.endDate, week.start, week.end)) {
      callbacks.week[crew] += 1;
    }
    if (rangesOverlap(task.startDate, task.endDate, month.start, month.end)) {
      callbacks.month[crew] += 1;
    }
  }

  const weekWorkingDays = workingDaysInRange(week.start, week.end);
  const monthWorkingDays = workingDaysInRange(month.start, month.end);
  const weekCapacity = crewCapacityHours(weekWorkingDays);
  const monthCapacity = crewCapacityHours(monthWorkingDays);
  const weekCapacityLabel = `Full week · ${weekWorkingDays} working days`;
  const monthCapacityLabel = `Working days elapsed · ${monthWorkingDays} days`;

  const crews: CrewScore[] = (["martin", "temo", "fernando"] as CrewId[]).map((id) => {
    const meta = {
      martin: { name: "Martin's Crew", members: "Martin · Omar · Donie" },
      temo: { name: "Temo's Crew", members: "Temo · Chema · Sleep" },
      fernando: { name: "Fernando's Crew", members: "Fernando · Freddie · Kiba" },
    }[id];

    const weekOnTime = crewTasks.week[id].filter((task) =>
      isTaskOnSchedule({
        progress: task.progress,
        endDate: task.endDate,
        today,
      }),
    ).length;
    const monthOnTime = crewTasks.month[id].filter((task) =>
      isTaskOnSchedule({
        progress: task.progress,
        endDate: task.endDate,
        today,
      }),
    ).length;

    return {
      id,
      name: meta.name,
      members: meta.members,
      week: buildPeriodMetrics({
        jobs: jobHoursForCrew(crewJobs.week[id], budgets, weekActuals, scheduleByJob, week),
        jobsOnTime: weekOnTime,
        jobsScheduled: crewTasks.week[id].length,
        callbacks: callbacks.week[id],
        capacityHours: weekCapacity,
        workingDays: weekWorkingDays,
        capacityLabel: weekCapacityLabel,
      }),
      month: buildPeriodMetrics({
        jobs: jobHoursForCrew(crewJobs.month[id], budgets, monthActuals, scheduleByJob, month),
        jobsOnTime: monthOnTime,
        jobsScheduled: crewTasks.month[id].length,
        callbacks: callbacks.month[id],
        capacityHours: monthCapacity,
        workingDays: monthWorkingDays,
        capacityLabel: monthCapacityLabel,
      }),
    };
  });

  return {
    mode: "live",
    statusLabel: "Live JobTread",
    generatedAt: now.toISOString(),
    timezone: "America/New_York",
    weekLabel: formatWeekLabel(week.start, week.end),
    monthLabel: formatMonthLabel(month.start),
    crews,
    teamWeek: summarizeTeam(crews, "week"),
    teamMonth: summarizeTeam(crews, "month"),
  };
}
