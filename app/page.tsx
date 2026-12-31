"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Q1ScorecardPage } from "@/app/components/Q1ScorecardPage";
import { formatClock, formatMoney, formatUpdatedAt } from "@/lib/dates";
import type { PublicQ1Payload } from "@/lib/q1-types";
import type {
  CrewScore,
  PeriodMetrics,
  SalesBucket,
  SalespersonScore,
  ScoreboardPayload,
  TeamSummary,
} from "@/lib/types";

const REFRESH_MS = 5 * 60 * 1000;
const ROTATE_MS = 25 * 1000;

type PageId = 1 | 2 | 3;

function HoursBlock({ metrics }: { metrics: PeriodMetrics }) {
  const budgetWidth =
    metrics.budgetHours > 0
      ? Math.min(100, (metrics.actualHours / metrics.budgetHours) * 100)
      : metrics.actualHours > 0
        ? 100
        : 0;
  const capacityWidth =
    metrics.capacityHours > 0
      ? Math.min(100, (metrics.actualHours / metrics.capacityHours) * 100)
      : metrics.actualHours > 0
        ? 100
        : 0;
  return (
    <>
      <div>
        <div className="metric-label">JOB BUDGET</div>
        <div className={`hours-value tone-${metrics.hoursTone}`}>
          {metrics.actualHours} <span>/ {metrics.budgetHours} mh</span>
        </div>
        <div className="bar" aria-hidden="true">
          <i className={`tone-${metrics.hoursTone}`} style={{ width: `${budgetWidth}%` }} />
        </div>
      </div>
      <div>
        <div className="metric-label">CREW UTILIZATION</div>
        <div className={`hours-value tone-${metrics.utilizationTone}`}>
          {metrics.actualHours} <span>/ {metrics.capacityHours} hrs · {metrics.utilizationPercent}%</span>
        </div>
        <div className="range">{metrics.capacityLabel}</div>
        <div className="bar" aria-hidden="true">
          <i className={`tone-${metrics.utilizationTone}`} style={{ width: `${capacityWidth}%` }} />
        </div>
      </div>
    </>
  );
}

function PeriodColumn({
  title,
  range,
  metrics,
}: {
  title: string;
  range: string;
  metrics: PeriodMetrics;
}) {
  return (
    <section className="period">
      <div>
        <h3>{title}</h3>
        <div className="range">{range}</div>
      </div>
      <HoursBlock metrics={metrics} />
      <div>
        <div className="metric-label">JOBS ON SCHEDULE</div>
        <div className={`jobs-value tone-${metrics.jobsTone}`}>
          {metrics.jobsOnTime} / {metrics.jobsScheduled}{" "}
          <span>· {metrics.jobsPercent}%</span>
        </div>
      </div>
      <div>
        <div className="metric-label">BONUS PACE</div>
        <div className={`badge tone-${metrics.paceTone}`}>{metrics.paceLabel}</div>
      </div>
      <div>
        <div className="metric-label">CALLBACKS</div>
        <div className={`callback-value tone-${metrics.callbackTone}`}>{metrics.callbacks}</div>
      </div>
    </section>
  );
}

function CrewCard({
  crew,
  weekLabel,
  monthLabel,
}: {
  crew: CrewScore;
  weekLabel: string;
  monthLabel: string;
}) {
  return (
    <article className="crew-card">
      <div>
        <h2>{crew.name}</h2>
        <p className="members">{crew.members}</p>
      </div>
      <div className="periods">
        <PeriodColumn title="Current Week" range={weekLabel} metrics={crew.week} />
        <PeriodColumn title="Month to Date" range={monthLabel} metrics={crew.month} />
      </div>
    </article>
  );
}

function TeamBar({ label, summary }: { label: string; summary: TeamSummary }) {
  return (
    <div className="team-bar">
      <span className="label">{label}</span>
      <span>
        {summary.actualHours} / {summary.budgetHours} budget mh
      </span>
      <span>
        {summary.actualHours} / {summary.capacityHours} capacity · {summary.utilizationPercent}%
      </span>
      <span className="label">{summary.capacityLabel}</span>
      <span>
        {summary.jobsOnTime}/{summary.jobsScheduled} on time
      </span>
      <span className={`tone-${summary.paceTone}`}>{summary.paceLabel}</span>
      <span className={summary.callbacks > 0 ? "tone-amber" : "tone-green"}>
        {summary.callbacks} callbacks
      </span>
    </div>
  );
}

function SalesMetric({
  label,
  range,
  bucket,
}: {
  label: string;
  range: string;
  bucket: SalesBucket;
}) {
  return (
    <section className="sales-metric">
      <div className="metric-label">{label}</div>
      <div className="range">{range}</div>
      <div className="sales-amount">{formatMoney(bucket.amount)}</div>
      <div className="sales-count">
        {bucket.count} approved deal{bucket.count === 1 ? "" : "s"}
      </div>
    </section>
  );
}

function SalespersonCard({
  person,
  weekLabel,
  ytdLabel,
}: {
  person: SalespersonScore;
  weekLabel: string;
  ytdLabel: string;
}) {
  return (
    <article className="crew-card sales-card">
      <div className="sales-card-head">
        <h2>{person.name}</h2>
        {person.badge ? <span className="part-time">{person.badge}</span> : null}
      </div>
      <div className="sales-periods">
        <SalesMetric
          label="CURRENT WEEK APPROVED SALES"
          range={weekLabel}
          bucket={person.week}
        />
        <SalesMetric
          label="RUNNING YTD APPROVED SALES"
          range={ytdLabel}
          bucket={person.ytd}
        />
      </div>
    </article>
  );
}

function InvoiceCard({
  label,
  range,
  bucket,
}: {
  label: string;
  range: string;
  bucket: SalesBucket;
}) {
  return (
    <article className="invoice-card">
      <div className="metric-label">{label}</div>
      <div className="range">{range}</div>
      <div className="invoice-amount">{formatMoney(bucket.amount)}</div>
      <div className="sales-count">
        {bucket.count} invoice{bucket.count === 1 ? "" : "s"}
      </div>
    </article>
  );
}

export default function ScoreboardPage() {
  const [data, setData] = useState<ScoreboardPayload | null>(null);
  const [q1, setQ1] = useState<PublicQ1Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => formatClock());
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState<PageId>(1);
  const [paused, setPaused] = useState(false);
  const [rotateStartedAt, setRotateStartedAt] = useState(() => Date.now());
  const [progress, setProgress] = useState(0);

  const load = useCallback(async (manual = false) => {
    try {
      if (manual) setRefreshing(true);
      const demo = new URLSearchParams(window.location.search).get("demo") === "1";
      const params = new URLSearchParams();
      if (manual) params.set("refresh", "1");
      if (demo) params.set("demo", "1");
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const [response, q1Response] = await Promise.all([
        fetch(`/api/scoreboard${suffix}`, { cache: "no-store" }),
        fetch(`/api/q1-scorecard${suffix}`, { cache: "no-store" }),
      ]);
      if (!response.ok) throw new Error("Scoreboard request failed");
      const payload = (await response.json()) as ScoreboardPayload;
      setData(payload);
      if (q1Response.ok) {
        setQ1((await q1Response.json()) as PublicQ1Payload);
      }
      setError(null);
    } catch {
      setError("Unable to refresh scoreboard data.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const goToPage = useCallback((next: PageId) => {
    setPage(next);
    setRotateStartedAt(Date.now());
    setProgress(0);
  }, []);

  useEffect(() => {
    void load(false);
    const dataTimer = window.setInterval(() => {
      void load(false);
    }, REFRESH_MS);
    const clockTimer = window.setInterval(() => {
      setClock(formatClock());
    }, 1000);
    return () => {
      window.clearInterval(dataTimer);
      window.clearInterval(clockTimer);
    };
  }, [load]);

  useEffect(() => {
    if (paused) return;
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - rotateStartedAt;
      setProgress(Math.min(1, elapsed / ROTATE_MS));
      if (elapsed >= ROTATE_MS) {
        setPage((current) => (current === 1 ? 2 : current === 2 ? 3 : 1));
        setRotateStartedAt(Date.now());
        setProgress(0);
      }
    }, 200);
    return () => window.clearInterval(tick);
  }, [paused, rotateStartedAt]);

  const updated = useMemo(
    () => (data ? formatUpdatedAt(data.generatedAt) : ""),
    [data],
  );

  if (!data && !error) {
    return <div className="loading">Loading crew scoreboard…</div>;
  }

  if (!data) {
    return <div className="error">{error}</div>;
  }

  return (
    <main className="board">
      <header className="header">
        <div>
          <p className="eyebrow">MODERN GROUNDS LLC</p>
          <h1>
            {page === 1
              ? "Modern Grounds — Crew Scoreboard"
              : page === 2
                ? "Modern Grounds — Sales & Invoicing"
                : "Modern Grounds — Q1 2027 Scorecard"}
          </h1>
          <div className="page-nav">
            <button
              className={`page-pill ${page === 1 ? "active" : ""}`}
              onClick={() => goToPage(1)}
            >
              1 · Crew Scoreboard
            </button>
            <button
              className={`page-pill ${page === 2 ? "active" : ""}`}
              onClick={() => goToPage(2)}
            >
              2 · Sales & Invoicing
            </button>
            <button
              className={`page-pill ${page === 3 ? "active" : ""}`}
              onClick={() => goToPage(3)}
            >
              3 · Q1 Scorecard
            </button>
            <button
              className="pause-toggle"
              onClick={() => {
                setPaused((value) => !value);
                setRotateStartedAt(Date.now());
                setProgress(0);
              }}
            >
              {paused ? "Play" : "Pause"}
            </button>
            <div className="rotate-track" aria-hidden="true">
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        </div>
        <div className="header-right">
          <div className="clock">{clock.time}</div>
          <div className="date-line">{clock.date}</div>
          <div className="status-row">
            <span
              className={`pill ${
                (page === 3 ? q1?.mode : data.mode) === "sample" || (page === 3 && q1?.mode === "empty")
                  ? "sample"
                  : "live"
              }`}
            >
              {page === 3 ? q1?.statusLabel ?? data.statusLabel : data.statusLabel}
            </span>
          </div>
          <div className="status-row">
            <span className="updated">{updated}</span>
            <button className="refresh" onClick={() => void load(true)} disabled={refreshing}>
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>
      </header>

      <div className={`page-stage ${page === 1 ? "show-crew" : page === 2 ? "show-sales" : "show-q1"}`}>
        <section className={`page-panel crew-page ${page === 1 ? "active" : ""}`}>
          <section className="crews">
            {data.crews.map((crew) => (
              <CrewCard
                key={crew.id}
                crew={crew}
                weekLabel={data.weekLabel}
                monthLabel={data.monthLabel}
              />
            ))}
          </section>
          <footer className="footer">
            <TeamBar label="TEAM WEEK" summary={data.teamWeek} />
            <TeamBar label="TEAM MTD" summary={data.teamMonth} />
          </footer>
        </section>

        <section className={`page-panel sales-page ${page === 2 ? "active" : ""}`}>
          <section className="crews">
            {data.sales.salespeople.map((person) => (
              <SalespersonCard
                key={person.id}
                person={person}
                weekLabel={data.sales.weekLabel}
                ytdLabel={data.sales.ytdLabel}
              />
            ))}
          </section>
          <section className="invoice-row">
            <InvoiceCard
              label="INVOICED THIS WEEK"
              range={data.sales.weekLabel}
              bucket={data.sales.invoicedWeek}
            />
            <InvoiceCard
              label="INVOICED YTD"
              range={data.sales.ytdLabel}
              bucket={data.sales.invoicedYtd}
            />
          </section>
        </section>

        <section className={`page-panel q1-panel ${page === 3 ? "active" : ""}`}>
          {q1 ? (
            <Q1ScorecardPage data={q1} />
          ) : (
            <div className="loading">Loading Q1 scorecard…</div>
          )}
        </section>
      </div>
    </main>
  );
}
