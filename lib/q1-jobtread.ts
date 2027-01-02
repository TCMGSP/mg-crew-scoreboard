import {
  laborBudgetHours,
  periodBudgetHours,
  type BudgetCostItem,
  type ScheduleTask,
} from "./budget";
import {
  CREW_TASK_TYPE_IDS,
  EMPLOYEE_OUT_TASK_TYPE_ID,
  INSTALL_TASK_TYPE_IDS,
  JOB_ISSUE_TASK_TYPE_ID,
  isSubInstallTask,
  matchCrewFromText,
} from "./crews";
import { isTaskOnSchedule } from "./metrics";
import type { CrewId } from "./types";
import { etDateString, etDayStartIso, nextDay } from "./dates";
import { connectionSum, paginateNodes } from "./pave";

const JOB_TYPE_FIELD_ID = "22NqgDaJfcse";

export interface LivePeriodMetrics {
  weeklyLeads: number;
  sfSold: number;
  resWon: number;
  resProposed: number;
  resSent: number;
  resWonCount: number;
  commWon: number;
  commProposed: number;
  commSent: number;
  commWonCount: number;
  hoursActual: number;
  hoursBudget: number | null;
  callbacks: number;
  productionBilled: number;
  depositBilled: number;
  collected: number;
  invoicedTotal: number;
}

export interface LiveArAging {
  current: number;
  d31: number;
  d61: number;
  d90: number;
}

interface JobNode {
  id: string;
  createdAt?: string | null;
}

interface DocumentNode {
  id: string;
  name?: string | null;
  fullName?: string | null;
  subject?: string | null;
  status?: string | null;
  type?: string | null;
  issueDate?: string | null;
  closedAt?: string | null;
  createdAt?: string | null;
  price?: number | null;
  balance?: number | null;
  dueDate?: string | null;
  job?: {
    customFieldValues?: {
      nodes?: Array<{ value?: unknown }>;
    } | null;
  } | null;
}

interface CostItemNode {
  name?: string | null;
  quantity?: number | null;
  unit?: { name?: string | null } | null;
  document?: {
    status?: string | null;
    closedAt?: string | null;
    issueDate?: string | null;
  } | null;
}

interface TaskNode {
  startDate?: string | null;
  endDate?: string | null;
}

function inRange(date: string | null | undefined, start: string, end: string): boolean {
  return Boolean(date && date >= start && date <= end);
}

function approvalDate(doc: DocumentNode): string | null {
  if (doc.closedAt) return etDateString(new Date(doc.closedAt));
  return doc.issueDate ?? (doc.createdAt ? etDateString(new Date(doc.createdAt)) : null);
}

function sentDate(doc: DocumentNode): string | null {
  return doc.issueDate ?? (doc.createdAt ? etDateString(new Date(doc.createdAt)) : null);
}

function jobType(doc: DocumentNode): "residential" | "commercial" | "other" {
  const value = doc.job?.customFieldValues?.nodes?.find(
    (node) => typeof node.value === "string" && node.value.trim(),
  )?.value;
  const text = `${typeof value === "string" ? value : ""} ${doc.name ?? ""} ${doc.fullName ?? ""}`.toLowerCase();
  if (text.includes("residential")) return "residential";
  if (text.includes("commercial")) return "commercial";
  return "other";
}

function isProposal(doc: DocumentNode): boolean {
  const name = `${doc.name ?? ""} ${doc.fullName ?? ""}`.toLowerCase();
  if (name.includes("change order")) return false;
  return name.includes("proposal") || doc.name === "Proposal";
}

function isDepositInvoice(doc: DocumentNode): boolean {
  return /deposit/i.test(`${doc.subject ?? ""} ${doc.name ?? ""} ${doc.fullName ?? ""}`);
}

function isTurfItem(item: CostItemNode): boolean {
  const name = item.name ?? "";
  const unit = item.unit?.name ?? "";
  if (/shipping/i.test(name)) return false;
  if (!/sq\.?\s*ft|sqft/i.test(unit)) return false;
  return /turf|fieldturf|synlawn|artificial grass/i.test(name);
}

async function fetchJobsCreated(grantKey: string, start: string, end: string): Promise<number> {
  const jobs = await paginateNodes<JobNode>(
    grantKey,
    "jobs",
    {
      where: {
        and: [
          ["createdAt", ">=", etDayStartIso(start)],
          ["createdAt", "<", etDayStartIso(nextDay(end))],
        ],
      },
    },
    { id: {}, createdAt: {} },
  );
  return jobs.length;
}

async function fetchOrders(grantKey: string, start: string): Promise<DocumentNode[]> {
  return paginateNodes<DocumentNode>(
    grantKey,
    "documents",
    {
      where: {
        and: [
          ["type", "customerOrder"],
          ["status", "!=", "draft"],
          {
            or: [
              ["issueDate", ">=", start],
              ["closedAt", ">=", etDayStartIso(start)],
              ["createdAt", ">=", etDayStartIso(start)],
            ],
          },
        ],
      },
    },
    {
      id: {},
      name: {},
      fullName: {},
      status: {},
      type: {},
      issueDate: {},
      closedAt: {},
      createdAt: {},
      price: {},
      job: {
        customFieldValues: {
          $: { size: 3, where: [["customField", "id"], JOB_TYPE_FIELD_ID] },
          nodes: { value: {} },
        },
      },
    },
  );
}

async function fetchInvoices(grantKey: string, start: string, end: string): Promise<DocumentNode[]> {
  return paginateNodes<DocumentNode>(
    grantKey,
    "documents",
    {
      where: {
        and: [
          ["type", "customerInvoice"],
          ["status", "!=", "draft"],
          ["issueDate", ">=", start],
          ["issueDate", "<=", end],
        ],
      },
    },
    {
      id: {},
      name: {},
      fullName: {},
      subject: {},
      status: {},
      issueDate: {},
      price: {},
    },
  );
}

async function fetchTurfSold(grantKey: string, start: string, end: string): Promise<number> {
  const items = await paginateNodes<CostItemNode>(
    grantKey,
    "costItems",
    {
      where: {
        and: [
          [["document", "type"], "customerOrder"],
          [["document", "status"], "approved"],
          ["name", "like", "%Turf%"],
        ],
      },
    },
    {
      name: {},
      quantity: {},
      unit: { name: {} },
      document: { status: {}, closedAt: {}, issueDate: {} },
    },
  );
  let total = 0;
  for (const item of items) {
    if (!isTurfItem(item)) continue;
    const date = item.document?.closedAt
      ? etDateString(new Date(item.document.closedAt))
      : item.document?.issueDate;
    if (!inRange(date, start, end)) continue;
    total += item.quantity ?? 0;
  }
  return total;
}

async function fetchCrewHours(
  grantKey: string,
  start: string,
  end: string,
): Promise<{ actual: number; budget: number | null }> {
  const tasks = await paginateNodes<{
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
          [["taskType", "id"], "in", [...INSTALL_TASK_TYPE_IDS]],
          ["startDate", "<=", end],
          ["endDate", ">=", start],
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

  const scheduleByJob = new Map<string, ScheduleTask[]>();
  for (const task of tasks) {
    if (!task.job?.id) continue;
    if (isSubInstallTask(task.taskType?.id, task.taskType?.name)) continue;
    if (task.taskType?.id === EMPLOYEE_OUT_TASK_TYPE_ID) continue;
    const list = scheduleByJob.get(task.job.id) ?? [];
    list.push({ jobId: task.job.id, startDate: task.startDate, endDate: task.endDate });
    scheduleByJob.set(task.job.id, list);
  }
  const jobIds = [...scheduleByJob.keys()];
  if (jobIds.length === 0) return { actual: 0, budget: null };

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
  const budgets = laborBudgetHours(items);
  let budget = 0;
  let budgetJobs = 0;
  for (const jobId of jobIds) {
    const full = budgets.get(jobId);
    if (full == null) continue;
    budget += periodBudgetHours(full, scheduleByJob.get(jobId) ?? [], { start, end });
    budgetJobs += 1;
  }

  let actualMinutes = 0;
  for (let i = 0; i < jobIds.length; i += 20) {
    const chunk = jobIds.slice(i, i + 20);
    actualMinutes += await connectionSum(
      grantKey,
      "timeEntries",
      {
        and: [
          [["job", "id"], "in", chunk],
          ["startedAt", ">=", etDayStartIso(start)],
          ["startedAt", "<", etDayStartIso(nextDay(end))],
        ],
      },
      "minutes",
    );
  }

  return {
    actual: actualMinutes / 60,
    budget: budgetJobs > 0 ? budget : null,
  };
}

async function fetchCallbacks(grantKey: string, start: string, end: string): Promise<number> {
  const tasks = await paginateNodes<TaskNode>(
    grantKey,
    "tasks",
    {
      where: {
        and: [
          [["taskType", "id"], JOB_ISSUE_TASK_TYPE_ID],
          ["startDate", "<=", end],
          ["endDate", ">=", start],
        ],
      },
    },
    { startDate: {}, endDate: {} },
  );
  return tasks.length;
}

export async function fetchLivePeriod(
  grantKey: string,
  start: string,
  end: string,
): Promise<LivePeriodMetrics> {
  const [leads, orders, invoices, sfSold, hours, callbacks, collected] = await Promise.all([
    fetchJobsCreated(grantKey, start, end),
    fetchOrders(grantKey, start),
    fetchInvoices(grantKey, start, end),
    fetchTurfSold(grantKey, start, end),
    fetchCrewHours(grantKey, start, end),
    fetchCallbacks(grantKey, start, end),
    connectionSum(
      grantKey,
      "payments",
      {
        and: [
          ["type", "credit"],
          ["paidAt", ">=", etDayStartIso(start)],
          ["paidAt", "<", etDayStartIso(nextDay(end))],
        ],
      },
      "amount",
    ),
  ]);

  const metrics: LivePeriodMetrics = {
    weeklyLeads: leads,
    sfSold,
    resWon: 0,
    resProposed: 0,
    resSent: 0,
    resWonCount: 0,
    commWon: 0,
    commProposed: 0,
    commSent: 0,
    commWonCount: 0,
    hoursActual: hours.actual,
    hoursBudget: hours.budget,
    callbacks,
    productionBilled: 0,
    depositBilled: 0,
    collected,
    invoicedTotal: 0,
  };

  for (const order of orders) {
    if (!isProposal(order)) continue;
    const pipeline = jobType(order);
    const sent = sentDate(order);
    const won = approvalDate(order);
    if (order.status !== "draft" && inRange(sent, start, end)) {
      const proposed = order.price ?? 0;
      if (pipeline === "residential") {
        metrics.resSent += 1;
        metrics.resProposed += proposed;
      }
      if (pipeline === "commercial") {
        metrics.commSent += 1;
        metrics.commProposed += proposed;
      }
    }
    if (order.status === "approved" && inRange(won, start, end)) {
      const amount = order.price ?? 0;
      if (pipeline === "residential") {
        metrics.resWon += amount;
        metrics.resWonCount += 1;
      }
      if (pipeline === "commercial") {
        metrics.commWon += amount;
        metrics.commWonCount += 1;
      }
    }
  }

  for (const invoice of invoices) {
    if (invoice.status === "draft" || invoice.status === "denied") continue;
    const amount = invoice.price ?? 0;
    metrics.invoicedTotal += amount;
    if (isDepositInvoice(invoice)) metrics.depositBilled += amount;
    else metrics.productionBilled += amount;
  }

  metrics.resWon = Math.round(metrics.resWon);
  metrics.resProposed = Math.round(metrics.resProposed);
  metrics.commWon = Math.round(metrics.commWon);
  metrics.commProposed = Math.round(metrics.commProposed);
  metrics.productionBilled = Math.round(metrics.productionBilled);
  metrics.depositBilled = Math.round(metrics.depositBilled);
  metrics.collected = Math.round(metrics.collected);
  metrics.invoicedTotal = Math.round(metrics.invoicedTotal);
  metrics.sfSold = Math.round(metrics.sfSold);
  metrics.hoursActual = Math.round(metrics.hoursActual);
  metrics.hoursBudget = metrics.hoursBudget == null ? null : Math.round(metrics.hoursBudget);
  return metrics;
}

export interface LiveCrewOps {
  id: CrewId;
  hoursActual: number;
  hoursBudget: number | null;
  callbacks: number;
  jobsScheduled: number;
  jobsOnTime: number;
}

export async function fetchLiveCrewOps(
  grantKey: string,
  start: string,
  end: string,
  today: string,
): Promise<LiveCrewOps[]> {
  const ids: CrewId[] = ["martin", "temo", "fernando"];
  const tasks = await paginateNodes<{
    startDate?: string | null;
    endDate?: string | null;
    progress?: number | null;
    job?: { id?: string | null; name?: string | null } | null;
    taskType?: { id?: string | null; name?: string | null } | null;
    name?: string | null;
  }>(
    grantKey,
    "tasks",
    {
      where: {
        and: [
          [["taskType", "id"], "in", [...INSTALL_TASK_TYPE_IDS, JOB_ISSUE_TASK_TYPE_ID]],
          ["startDate", "<=", end],
          ["endDate", ">=", start],
        ],
      },
    },
    {
      name: {},
      startDate: {},
      endDate: {},
      progress: {},
      job: { id: {}, name: {} },
      taskType: { id: {}, name: {} },
    },
  );

  const jobsByCrew: Record<CrewId, Set<string>> = {
    martin: new Set(),
    temo: new Set(),
    fernando: new Set(),
  };
  const scheduleByCrew: Record<CrewId, ScheduleTask[]> = {
    martin: [],
    temo: [],
    fernando: [],
  };
  const result: Record<CrewId, LiveCrewOps> = {
    martin: { id: "martin", hoursActual: 0, hoursBudget: null, callbacks: 0, jobsScheduled: 0, jobsOnTime: 0 },
    temo: { id: "temo", hoursActual: 0, hoursBudget: null, callbacks: 0, jobsScheduled: 0, jobsOnTime: 0 },
    fernando: { id: "fernando", hoursActual: 0, hoursBudget: null, callbacks: 0, jobsScheduled: 0, jobsOnTime: 0 },
  };

  for (const task of tasks) {
    const typeId = task.taskType?.id ?? "";
    const typeName = task.taskType?.name ?? "";
    if (isSubInstallTask(typeId, typeName) || typeId === EMPLOYEE_OUT_TASK_TYPE_ID) continue;
    const crew =
      CREW_TASK_TYPE_IDS[typeId] ??
      matchCrewFromText(typeName) ??
      matchCrewFromText(`${task.name ?? ""} ${task.job?.name ?? ""}`);
    if (!crew) continue;
    if (typeId === JOB_ISSUE_TASK_TYPE_ID || /job issue/i.test(typeName)) {
      result[crew].callbacks += 1;
      continue;
    }
    result[crew].jobsScheduled += 1;
    if (isTaskOnSchedule({ progress: task.progress, endDate: task.endDate, today })) {
      result[crew].jobsOnTime += 1;
    }
    if (task.job?.id) {
      jobsByCrew[crew].add(task.job.id);
      scheduleByCrew[crew].push({
        jobId: task.job.id,
        startDate: task.startDate,
        endDate: task.endDate,
      });
    }
  }

  for (const crew of ids) {
    const jobIds = [...jobsByCrew[crew]];
    if (jobIds.length === 0) continue;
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
    const budgets = laborBudgetHours(items);
    let budget = 0;
    let budgetJobs = 0;
    const scheduleByJob = new Map<string, ScheduleTask[]>();
    for (const task of scheduleByCrew[crew]) {
      const list = scheduleByJob.get(task.jobId) ?? [];
      list.push(task);
      scheduleByJob.set(task.jobId, list);
    }
    for (const jobId of jobIds) {
      const full = budgets.get(jobId);
      if (full == null) continue;
      budget += periodBudgetHours(full, scheduleByJob.get(jobId) ?? [], { start, end });
      budgetJobs += 1;
    }
    let minutes = 0;
    for (let i = 0; i < jobIds.length; i += 20) {
      const chunk = jobIds.slice(i, i + 20);
      minutes += await connectionSum(
        grantKey,
        "timeEntries",
        {
          and: [
            [["job", "id"], "in", chunk],
            ["startedAt", ">=", etDayStartIso(start)],
            ["startedAt", "<", etDayStartIso(nextDay(end))],
          ],
        },
        "minutes",
      );
    }
    result[crew].hoursActual = Math.round(minutes / 60);
    result[crew].hoursBudget = budgetJobs > 0 ? Math.round(budget) : null;
  }

  return ids.map((id) => result[id]);
}

export async function fetchLiveArAging(grantKey: string, today: string): Promise<LiveArAging> {
  const invoices = await paginateNodes<DocumentNode>(
    grantKey,
    "documents",
    {
      where: {
        and: [
          ["type", "customerInvoice"],
          ["status", "in", ["pending", "approved"]],
          ["balance", ">", 0],
        ],
      },
    },
    {
      id: {},
      balance: {},
      dueDate: {},
      issueDate: {},
    },
  );

  const aging: LiveArAging = { current: 0, d31: 0, d61: 0, d90: 0 };
  for (const invoice of invoices) {
    const anchor = invoice.dueDate || invoice.issueDate;
    if (!anchor) continue;
    const days = Math.floor(
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${anchor}T00:00:00Z`)) / 86400000,
    );
    const balance = invoice.balance ?? 0;
    if (days <= 30) aging.current += balance;
    else if (days <= 60) aging.d31 += balance;
    else if (days <= 90) aging.d61 += balance;
    else aging.d90 += balance;
  }
  return {
    current: Math.round(aging.current),
    d31: Math.round(aging.d31),
    d61: Math.round(aging.d61),
    d90: Math.round(aging.d90),
  };
}
