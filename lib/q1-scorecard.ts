import {
  gaugePercent,
  paceTarget,
  stoplightFor,
  thresholdById,
  type KpiThreshold,
} from "./kpi";
import { publicSafeJson } from "./privacy";
import {
  currentQtdDisplayLabel,
  currentScorecardWeek,
  currentWeekDisplayLabel,
  q1HasStarted,
  q1ToDateRange,
  q1Weeks,
} from "./q1-calendar";
import { fetchLivePeriod, type LivePeriodMetrics } from "./q1-jobtread";
import { SAMPLE_WEEK, sampleWorkbookOverlay } from "./q1-sample";
import type { KpiCard, MetricSource, PublicQ1Payload } from "./q1-types";
import { isDemoMode } from "./runtime";
import { loadScorecardWorkbook } from "./scorecard-store";
import { qtdFromWeeks, type WorkbookScorecard } from "./workbook";

const CACHE_MS = 5 * 60 * 1000;

let publicCache: { expiresAt: number; key: string; payload: PublicQ1Payload } | null = null;

export function clearScorecardCache(): void {
  publicCache = null;
}

function resolveMetric(
  live: number | null | undefined,
  workbook: number | null | undefined,
  sample: number,
  liveEnabled: boolean,
  demo: boolean,
): { value: number | null; source: MetricSource } {
  if (liveEnabled && live != null && Number.isFinite(live)) {
    return { value: live, source: "live" };
  }
  if (workbook != null && Number.isFinite(workbook)) {
    return { value: workbook, source: "workbook" };
  }
  if (demo) return { value: sample, source: "sample" };
  return { value: null, source: "missing" };
}

function card(input: {
  id: string;
  thresholds: KpiThreshold[];
  weekValue: number | null;
  qtdValue: number | null;
  weeksElapsed: number;
  source: MetricSource;
  helper?: string;
}): KpiCard {
  const threshold = thresholdById(input.thresholds, input.id);
  const qtdTarget = paceTarget(threshold, input.weeksElapsed);
  return {
    id: threshold.id,
    section: threshold.section,
    name: threshold.name,
    format: threshold.format,
    betterIf: threshold.betterIf,
    weekValue: input.weekValue,
    qtdValue: input.qtdValue,
    weekTarget: threshold.weeklyTarget,
    qtdTarget,
    weekTone: stoplightFor(input.weekValue, threshold),
    qtdTone: stoplightFor(input.qtdValue, {
      ...threshold,
      greenAt: threshold.format === "percent" ? threshold.greenAt : qtdTarget,
      redAt:
        threshold.format === "percent" || threshold.redAt == null || threshold.weeklyTarget == null
          ? threshold.redAt
          : threshold.redAt * Math.max(1, input.weeksElapsed),
    }),
    weekGauge: gaugePercent(input.weekValue, threshold.weeklyTarget, threshold.betterIf),
    qtdGauge: gaugePercent(
      input.qtdValue,
      threshold.format === "percent" ? threshold.weeklyTarget : qtdTarget,
      threshold.betterIf,
    ),
    source: input.source,
    helper: input.helper,
  };
}

function hoursPct(actual: number | null, budget: number | null): number | null {
  if (actual == null || budget == null || budget <= 0) return null;
  return actual / budget;
}

function publicThresholds(workbook: WorkbookScorecard): KpiThreshold[] {
  const publicIds = new Set([
    "weeklyLeads",
    "sfSold",
    "resWon",
    "resSent",
    "resWonCount",
    "commWon",
    "commSent",
    "commWonCount",
    "sfLaid",
    "hoursPct",
    "callbacks",
    "productionBilled",
    "depositBilled",
    "collected",
  ]);
  return workbook.thresholds.filter((item) => publicIds.has(item.id));
}

export async function buildPublicQ1Scorecard(options?: {
  refresh?: boolean;
  now?: Date;
  demo?: boolean;
}): Promise<PublicQ1Payload> {
  const now = options?.now ?? new Date();
  const demo = isDemoMode(Boolean(options?.demo));
  const cacheKey = demo ? "demo" : "live";
  if (!options?.refresh && publicCache && publicCache.expiresAt > Date.now() && publicCache.key === cacheKey) {
    return publicCache.payload;
  }

  const week = currentScorecardWeek(now);
  const qtd = q1ToDateRange(now);
  const started = q1HasStarted(now);
  const loaded = await loadScorecardWorkbook();
  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  let liveWeek: LivePeriodMetrics | null = null;
  let liveQtd: LivePeriodMetrics | null = null;
  let liveOk = false;

  if (grantKey && !demo && started) {
    try {
      [liveWeek, liveQtd] = await Promise.all([
        fetchLivePeriod(grantKey, week.start, week.end > qtd.end ? qtd.end : week.end),
        fetchLivePeriod(grantKey, qtd.start, qtd.end),
      ]);
      liveOk = true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live Q1 JobTread metrics failed; showing available real data only.", message);
    }
  }

  const workbook = demo && started ? sampleWorkbookOverlay(loaded.workbook) : loaded.workbook;
  const weekIndex = Math.max(0, week.index - 1);
  const wb = (id: string) =>
    !started ? null : demo ? workbook.weeks[id]?.[weekIndex] ?? null : loaded.workbook.weeks[id]?.[weekIndex] ?? null;
  const qtdSum = (id: string) =>
    qtdFromWeeks(demo && started ? workbook.weeks[id] : loaded.workbook.weeks[id], qtd.weeksElapsed, "sum");
  const thresholds = publicThresholds(workbook);

  const demoActive = demo && started;
  const leads = resolveMetric(liveWeek?.weeklyLeads, wb("weeklyLeads"), SAMPLE_WEEK.weeklyLeads, liveOk, demoActive);
  const sfSold = resolveMetric(liveWeek?.sfSold, wb("sfSold"), SAMPLE_WEEK.sfSold, liveOk, demoActive);
  const resWon = resolveMetric(liveWeek?.resWon, wb("resWon"), SAMPLE_WEEK.resWon, liveOk, demoActive);
  const resSent = resolveMetric(liveWeek?.resSent, wb("resSent"), SAMPLE_WEEK.resSent, liveOk, demoActive);
  const resWonCount = resolveMetric(liveWeek?.resWonCount, wb("resWonCount"), SAMPLE_WEEK.resWonCount, liveOk, demoActive);
  const commWon = resolveMetric(liveWeek?.commWon, wb("commWon"), SAMPLE_WEEK.commWon, liveOk, demoActive);
  const commSent = resolveMetric(liveWeek?.commSent, wb("commSent"), SAMPLE_WEEK.commSent, liveOk, demoActive);
  const commWonCount = resolveMetric(liveWeek?.commWonCount, wb("commWonCount"), SAMPLE_WEEK.commWonCount, liveOk, demoActive);
  const sfLaid = resolveMetric(null, wb("sfLaid"), SAMPLE_WEEK.sfLaid, false, demoActive);
  const hoursActual = resolveMetric(liveWeek?.hoursActual, wb("hoursActual"), SAMPLE_WEEK.hoursActual, liveOk, demoActive);
  const hoursBudget = resolveMetric(liveWeek?.hoursBudget, wb("hoursBudget"), SAMPLE_WEEK.hoursBudget, liveOk && liveWeek?.hoursBudget != null, demoActive);
  const callbacks = resolveMetric(liveWeek?.callbacks, wb("callbacks"), SAMPLE_WEEK.callbacks, liveOk, demoActive);
  const production = resolveMetric(liveWeek?.productionBilled, wb("productionBilled"), SAMPLE_WEEK.productionBilled, liveOk, demoActive);
  const deposits = resolveMetric(liveWeek?.depositBilled, wb("depositBilled"), SAMPLE_WEEK.depositBilled, liveOk, demoActive);
  const collected = resolveMetric(liveWeek?.collected, wb("collected"), SAMPLE_WEEK.collected, liveOk, demoActive);

  const hoursWeek = hoursPct(hoursActual.value, hoursBudget.value);
  const hoursQtdActual = liveOk ? liveQtd?.hoursActual ?? hoursActual.value : qtdSum("hoursActual") ?? hoursActual.value;
  const hoursQtdBudget = liveOk ? liveQtd?.hoursBudget ?? hoursBudget.value : qtdSum("hoursBudget") ?? hoursBudget.value;
  const hoursQtd = hoursPct(hoursQtdActual, hoursQtdBudget);

  const cards: KpiCard[] = [
    card({ id: "weeklyLeads", thresholds, weekValue: leads.value, qtdValue: liveOk ? liveQtd?.weeklyLeads ?? leads.value : qtdSum("weeklyLeads") ?? leads.value, weeksElapsed: qtd.weeksElapsed, source: leads.source }),
    card({ id: "sfSold", thresholds, weekValue: sfSold.value, qtdValue: liveOk ? liveQtd?.sfSold ?? sfSold.value : qtdSum("sfSold") ?? sfSold.value, weeksElapsed: qtd.weeksElapsed, source: sfSold.source }),
    card({ id: "resWon", thresholds, weekValue: resWon.value, qtdValue: liveOk ? liveQtd?.resWon ?? resWon.value : qtdSum("resWon") ?? resWon.value, weeksElapsed: qtd.weeksElapsed, source: resWon.source }),
    card({ id: "resSent", thresholds, weekValue: resSent.value, qtdValue: liveOk ? liveQtd?.resSent ?? resSent.value : qtdSum("resSent") ?? resSent.value, weeksElapsed: qtd.weeksElapsed, source: resSent.source, helper: resWonCount.value == null ? undefined : `${resWonCount.value} won this week` }),
    card({ id: "resWonCount", thresholds, weekValue: resWonCount.value, qtdValue: liveOk ? liveQtd?.resWonCount ?? resWonCount.value : qtdSum("resWonCount") ?? resWonCount.value, weeksElapsed: qtd.weeksElapsed, source: resWonCount.source }),
    card({ id: "commWon", thresholds, weekValue: commWon.value, qtdValue: liveOk ? liveQtd?.commWon ?? commWon.value : qtdSum("commWon") ?? commWon.value, weeksElapsed: qtd.weeksElapsed, source: commWon.source }),
    card({ id: "commSent", thresholds, weekValue: commSent.value, qtdValue: liveOk ? liveQtd?.commSent ?? commSent.value : qtdSum("commSent") ?? commSent.value, weeksElapsed: qtd.weeksElapsed, source: commSent.source, helper: commWonCount.value == null ? undefined : `${commWonCount.value} won this week` }),
    card({ id: "commWonCount", thresholds, weekValue: commWonCount.value, qtdValue: liveOk ? liveQtd?.commWonCount ?? commWonCount.value : qtdSum("commWonCount") ?? commWonCount.value, weeksElapsed: qtd.weeksElapsed, source: commWonCount.source }),
    card({ id: "sfLaid", thresholds, weekValue: sfLaid.value, qtdValue: qtdSum("sfLaid") ?? sfLaid.value, weeksElapsed: qtd.weeksElapsed, source: sfLaid.source, helper: "From the 2027 scorecard workbook" }),
    card({
      id: "hoursPct",
      thresholds,
      weekValue: hoursWeek,
      qtdValue: hoursQtd,
      weeksElapsed: qtd.weeksElapsed,
      source: hoursActual.source === "live" && hoursBudget.source === "live" ? "live" : hoursActual.source,
      helper:
        hoursActual.value == null || hoursBudget.value == null
          ? "No data yet"
          : `${hoursActual.value} actual / ${hoursBudget.value} budget hrs`,
    }),
    card({ id: "callbacks", thresholds, weekValue: callbacks.value, qtdValue: liveOk ? liveQtd?.callbacks ?? callbacks.value : qtdSum("callbacks") ?? callbacks.value, weeksElapsed: qtd.weeksElapsed, source: callbacks.source, helper: "Lower is better" }),
    card({ id: "productionBilled", thresholds, weekValue: production.value, qtdValue: liveOk ? liveQtd?.productionBilled ?? production.value : qtdSum("productionBilled") ?? production.value, weeksElapsed: qtd.weeksElapsed, source: production.source }),
    card({ id: "depositBilled", thresholds, weekValue: deposits.value, qtdValue: liveOk ? liveQtd?.depositBilled ?? deposits.value : qtdSum("depositBilled") ?? deposits.value, weeksElapsed: qtd.weeksElapsed, source: deposits.source }),
    card({ id: "collected", thresholds, weekValue: collected.value, qtdValue: liveOk ? liveQtd?.collected ?? collected.value : qtdSum("collected") ?? collected.value, weeksElapsed: qtd.weeksElapsed, source: collected.source }),
  ];

  if (demoActive) {
    for (const item of cards) item.source = "sample";
  }

  const sourcesUsed = new Set(cards.map((item) => item.source));
  const mode = demo
    ? "sample"
    : liveOk
      ? sourcesUsed.has("workbook")
        ? "mixed"
        : "live"
      : sourcesUsed.has("workbook")
        ? "mixed"
        : "empty";
  const statusLabel = demo
    ? "Demo Data — local only"
    : liveOk
      ? sourcesUsed.has("workbook")
        ? "Live JobTread + Scorecard workbook"
        : "Live JobTread"
      : sourcesUsed.has("workbook")
        ? "Scorecard workbook"
        : "No data yet";

  const payload: PublicQ1Payload = {
    mode,
    statusLabel,
    generatedAt: now.toISOString(),
    timezone: "America/New_York",
    weekLabel: currentWeekDisplayLabel(now),
    weekEnding: week.end,
    qtdLabel: currentQtdDisplayLabel(now),
    weeksElapsed: qtd.weeksElapsed,
    salesMix: { commercial: 0.76, residential: 0.24 },
    annualPace: 4_200_000,
    cards,
    sources: {
      leads: leads.source,
      sales: resWon.source,
      operations: callbacks.source,
      billing: collected.source,
    },
  };

  publicSafeJson(payload);
  publicCache = { expiresAt: Date.now() + CACHE_MS, key: cacheKey, payload };
  return payload;
}

export function q1WeekHeaders() {
  return q1Weeks();
}
