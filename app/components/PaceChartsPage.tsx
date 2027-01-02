"use client";

import { formatKpi } from "@/lib/kpi";
import type { PublicQ1Payload } from "@/lib/q1-types";

const TONE_FILL: Record<string, string> = {
  green: "#00E676",
  yellow: "#FFD600",
  red: "#FF3B30",
  neutral: "#94A3B8",
};

function toneClass(tone: string): string {
  if (tone === "yellow") return "tone-amber";
  if (tone === "neutral") return "tone-muted";
  return `tone-${tone}`;
}

function WeeklyBars({ data }: { data: PublicQ1Payload }) {
  const width = 1180;
  const height = 360;
  const pad = { left: 72, right: 18, top: 22, bottom: 48 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const target = data.pace.weeklyProductionTarget;
  const peak = Math.max(
    target * 1.25,
    ...data.pace.weeks.map((week) => week.productionBilled ?? 0),
  );
  const y = (value: number) => pad.top + innerH - (value / peak) * innerH;
  const slot = innerW / data.pace.weeks.length;
  const targetY = y(target);

  return (
    <svg className="pace-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Weekly production billed versus target">
      {[0, 0.5, 1].map((tick) => {
        const value = peak * tick;
        const yy = y(value);
        return (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={yy} y2={yy} stroke="#64748B" strokeWidth="1" />
            <text x={pad.left - 8} y={yy + 4} textAnchor="end" fill="#CBD5E1" fontSize="12">
              ${Math.round(value / 1000)}K
            </text>
          </g>
        );
      })}
      {data.pace.weeks.map((week, index) => {
        const x = pad.left + index * slot + slot * 0.18;
        const barW = slot * 0.64;
        const value = week.productionBilled;
        const barH = value == null ? 0 : Math.max(0, ((value / peak) * innerH));
        return (
          <g key={week.index}>
            {value != null ? (
              <rect
                x={x}
                y={pad.top + innerH - barH}
                width={barW}
                height={barH}
                rx="4"
                fill={TONE_FILL[week.productionTone]}
              />
            ) : null}
            <text x={x + barW / 2} y={height - 26} textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="700">
              {week.label}
            </text>
            <text x={x + barW / 2} y={height - 10} textAnchor="middle" fill="#CBD5E1" fontSize="10">
              {index === 0 ? "Jan 4–10" : index === 12 ? "Mar 29–Apr 4" : ""}
            </text>
          </g>
        );
      })}
      <line
        x1={pad.left}
        x2={width - pad.right}
        y1={targetY}
        y2={targetY}
        stroke="#38BDF8"
        strokeWidth="2.5"
        strokeDasharray="8 6"
      />
      <text x={width - pad.right} y={targetY - 8} textAnchor="end" fill="#38BDF8" fontSize="13" fontWeight="700">
        Target $83.2K/wk
      </text>
    </svg>
  );
}

function CumulativeChart({ data }: { data: PublicQ1Payload }) {
  const width = 760;
  const height = 280;
  const pad = { left: 64, right: 16, top: 18, bottom: 36 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const goal = data.pace.quarterlyTarget;
  const x = (week: number) => pad.left + (week / 13) * innerW;
  const y = (value: number) => pad.top + innerH - (Math.min(value, goal * 1.15) / (goal * 1.15)) * innerH;

  let running = 0;
  let seen = false;
  const actual: Array<{ week: number; value: number }> = [{ week: 0, value: 0 }];
  for (const week of data.pace.weeks) {
    if (week.productionBilled == null) continue;
    running += week.productionBilled;
    seen = true;
    actual.push({ week: week.index, value: running });
  }
  const actualPath = actual
    .map((point, index) => `${index === 0 ? "M" : "L"} ${x(point.week)} ${y(point.value)}`)
    .join(" ");
  const areaPath = `${actualPath} L ${x(actual[actual.length - 1].week)} ${y(0)} Z`;
  const targetPath = `M ${x(0)} ${y(0)} L ${x(13)} ${y(goal)}`;

  return (
    <svg className="pace-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative Q1 production pace">
      <line x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} stroke="#64748B" />
      <line x1={pad.left} x2={pad.left} y1={pad.top} y2={y(0)} stroke="#64748B" />
      <text x={pad.left - 8} y={y(goal) + 4} textAnchor="end" fill="#CBD5E1" fontSize="12">
        $1.05M
      </text>
      <text x={pad.left - 8} y={y(0) + 4} textAnchor="end" fill="#CBD5E1" fontSize="12">
        $0
      </text>
      <path d={targetPath} fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="7 6" />
      {seen ? <path d={areaPath} fill="rgba(0, 230, 118, 0.28)" /> : null}
      {seen ? <path d={actualPath} fill="none" stroke={TONE_FILL[data.pace.paceTone]} strokeWidth="3" /> : null}
      {[1, 4, 7, 10, 13].map((week) => (
        <text key={week} x={x(week)} y={height - 12} textAnchor="middle" fill="#CBD5E1" fontSize="12">
          W{week}
        </text>
      ))}
      <text x={x(13)} y={y(goal) - 8} textAnchor="end" fill="#38BDF8" fontSize="12">
        Q1 target
      </text>
    </svg>
  );
}

function PaceGauge({
  label,
  value,
  target,
  tone,
  format,
}: {
  label: string;
  value: number | null;
  target: number;
  tone: PublicQ1Payload["pace"]["depositTone"];
  format: "money" | "sf" | "percent";
}) {
  const pct = value == null || target === 0 ? 0 : Math.max(0, Math.min(1.2, value / target));
  const radius = 54;
  const circ = Math.PI * radius;
  const dash = circ * Math.min(1, pct);
  return (
    <article className={`pace-gauge tone-${tone}`}>
      <div className="tv-kpi-top">
        <div className="metric-label">{label}</div>
        <span className={`stoplight ${tone}`}>{value == null ? "no data" : tone}</span>
      </div>
      <svg viewBox="0 0 140 86" className="gauge-svg" aria-hidden="true">
        <path d="M 16 74 A 54 54 0 0 1 124 74" fill="none" stroke="#64748B" strokeWidth="12" strokeLinecap="round" />
        <path
          d="M 16 74 A 54 54 0 0 1 124 74"
          fill="none"
          stroke={TONE_FILL[tone]}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
      </svg>
      <div className={`pace-gauge-value ${toneClass(tone)} ${value == null ? "is-empty" : ""}`}>
        {format === "percent"
          ? value == null
            ? "No data yet"
            : `${Math.round(value * 1000) / 10}%`
          : formatKpi(value, format)}
      </div>
      <div className="tv-kpi-meta">
        <span>Target {format === "percent" ? "100% of Q1 goal" : formatKpi(target, format)}</span>
      </div>
    </article>
  );
}

export function PaceChartsPage({ data }: { data: PublicQ1Payload }) {
  const empty = data.pace.emptyLabel;
  return (
    <section className="tv-page pace-page">
      <div className="tv-banner">
        <div className="tv-week">
          <strong>{data.weekLabel}</strong>
          <span>{data.qtdLabel}</span>
        </div>
        <div className="tv-week">
          <span>{empty ?? "Weekly billed, cumulative Q1 pace, deposits, and turf laid"}</span>
        </div>
      </div>
      <div className="pace-layout">
        <section className="pace-panel pace-weekly">
          <h2>Weekly Production Billed vs $83.2K</h2>
          <WeeklyBars data={data} />
          {empty ? <p className="pace-empty">{empty}</p> : null}
        </section>
        <section className="pace-panel">
          <h2>Cumulative Q1 Pace vs $1.05M</h2>
          <div className="pace-cumulative">
            <CumulativeChart data={data} />
            <PaceGauge
              label="% of Q1 goal"
              value={data.pace.pacePercent}
              target={1}
              tone={data.pace.paceTone}
              format="percent"
            />
          </div>
          {empty ? <p className="pace-empty">{empty}</p> : null}
        </section>
        <div className="pace-gauges">
          <PaceGauge
            label="Deposits Collected"
            value={data.pace.depositWeek}
            target={data.pace.weeklyDepositTarget}
            tone={data.pace.depositTone}
            format="money"
          />
          <PaceGauge
            label="Turf Laid Pace"
            value={data.pace.turfWeek}
            target={data.pace.weeklyTurfTarget}
            tone={data.pace.turfTone}
            format="sf"
          />
        </div>
      </div>
    </section>
  );
}
