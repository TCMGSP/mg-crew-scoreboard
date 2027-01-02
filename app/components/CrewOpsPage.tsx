"use client";

import { formatKpi } from "@/lib/kpi";
import type { CrewOpsScore, PublicQ1Payload } from "@/lib/q1-types";

function toneClass(tone: CrewOpsScore["sfTone"]): string {
  if (tone === "yellow") return "tone-amber";
  if (tone === "neutral") return "tone-muted";
  return `tone-${tone}`;
}

function CrewMetric({
  label,
  value,
  tone,
  detail,
  gauge,
}: {
  label: string;
  value: string;
  tone: CrewOpsScore["sfTone"];
  detail: string;
  gauge: number;
}) {
  return (
    <div className={`crew-ops-metric tone-${tone}`}>
      <div className="tv-kpi-top">
        <div className="metric-label">{label}</div>
        <span className={`stoplight ${tone}`}>{value === "No data yet" ? "no data" : tone}</span>
      </div>
      <div className={`crew-ops-value ${toneClass(tone)}`}>{value}</div>
      <div className="bar tv-bar" aria-hidden="true">
        <i className={toneClass(tone)} style={{ width: `${gauge}%` }} />
      </div>
      <div className="tv-kpi-meta">{detail}</div>
    </div>
  );
}

export function CrewOpsPage({ data }: { data: PublicQ1Payload }) {
  return (
    <section className="tv-page">
      <div className="tv-banner">
        <div className="tv-week">
          <strong>{data.weekLabel}</strong>
          <span>{data.qtdLabel}</span>
        </div>
        <div className="tv-week">
          <span>Same Operations measures as Scorecard, by crew</span>
        </div>
      </div>
      <div className="crew-ops-grid">
        {data.crews.map((crew) => {
          const sfGauge = crew.sfLaid == null ? 0 : Math.min(100, (crew.sfLaid / 2667) * 100);
          const hoursGauge =
            crew.hoursPct == null || crew.hoursPct <= 0 ? 0 : Math.min(100, (1 / crew.hoursPct) * 100);
          const callbackGauge = crew.callbacks == null ? 0 : crew.callbacks <= 1 ? 100 : Math.max(8, 100 - crew.callbacks * 25);
          const tones = [crew.sfTone, crew.hoursTone, crew.callbackTone];
          const crewTone = tones.includes("red")
            ? "red"
            : tones.includes("yellow")
              ? "yellow"
              : tones.every((tone) => tone === "neutral")
                ? "neutral"
                : "green";
          return (
            <article key={crew.id} className={`crew-ops-card tone-${crewTone}`}>
              <header>
                <h2>{crew.name}</h2>
                <p>{crew.members}</p>
                <div className="crew-ops-jobs">
                  {crew.jobsScheduled == null
                    ? "No data yet"
                    : `${crew.jobsOnTime ?? 0}/${crew.jobsScheduled} jobs on schedule`}
                </div>
              </header>
              <CrewMetric
                label="Sq Ft of Turf Laid"
                value={formatKpi(crew.sfLaid, "sf")}
                tone={crew.sfTone}
                detail="From the scorecard"
                gauge={sfGauge}
              />
              <CrewMetric
                label="Crew Hours — Actual % of Budget"
                value={formatKpi(crew.hoursPct, "percent")}
                tone={crew.hoursTone}
                detail={
                  crew.hoursActual == null || crew.hoursBudget == null
                    ? "No data yet"
                    : `${crew.hoursActual} actual / ${crew.hoursBudget} budget hrs`
                }
                gauge={hoursGauge}
              />
              <CrewMetric
                label="Return to Jobs & Callbacks"
                value={formatKpi(crew.callbacks, "number")}
                tone={crew.callbackTone}
                detail="Lower is better"
                gauge={callbackGauge}
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}
