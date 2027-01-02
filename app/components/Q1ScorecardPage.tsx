"use client";

import { formatKpi } from "@/lib/kpi";
import type { KpiCard, PublicQ1Payload } from "@/lib/q1-types";

function toneClass(tone: KpiCard["weekTone"]): string {
  if (tone === "yellow") return "tone-amber";
  if (tone === "neutral") return "tone-muted";
  return `tone-${tone}`;
}

function KpiTile({ card }: { card: KpiCard }) {
  return (
    <article className={`tv-kpi tone-${card.weekTone}`}>
      <div className="tv-kpi-top">
        <div className="metric-label">{card.name}</div>
        <span className={`stoplight ${card.weekTone}`}>{card.weekValue == null ? "no data" : card.weekTone}</span>
      </div>
      <div className={`tv-kpi-value ${toneClass(card.weekTone)}`}>{formatKpi(card.weekValue, card.format)}</div>
      <div className="bar tv-bar" aria-hidden="true">
        <i className={toneClass(card.weekTone)} style={{ width: `${card.weekValue == null ? 0 : card.weekGauge}%` }} />
      </div>
      <div className="tv-kpi-meta">
        <span>Target {formatKpi(card.weekTarget, card.format)}</span>
        <span>Q1 {formatKpi(card.qtdValue, card.format)}</span>
      </div>
    </article>
  );
}

export function Q1ScorecardPage({ data }: { data: PublicQ1Payload }) {
  const sections = [
    { title: "Marketing", ids: ["weeklyLeads", "marketingLeads"] },
    { title: "Sales", ids: ["sfSold", "resWon", "resProposed", "commWon", "commProposed"] },
    { title: "Operations", ids: ["sfLaid", "hoursPct", "callbacks"] },
  ];
  const production = data.cards.find((card) => card.id === "productionBilled");

  return (
    <section className="tv-page">
      <div className="tv-banner">
        <div className="tv-week">
          <strong>{data.weekLabel}</strong>
          <span>{data.qtdLabel}</span>
        </div>
        <div className="q1-lights">
          {(["green", "yellow", "red"] as const).map((tone) => (
            <span key={tone}>
              <i className={`dot ${tone}`} />
              {data.cards.filter((card) => card.weekValue != null && card.weekTone === tone).length} {tone}
            </span>
          ))}
          <span>{data.cards.filter((card) => card.weekValue == null).length} no data</span>
        </div>
      </div>
      <div className="tv-zones tv-zones-airy">
        {sections.map((section) => (
          <section key={section.title} className={`tv-zone zone-${section.ids.length}`}>
            <h2>{section.title}</h2>
            <div className="tv-zone-cards">
              {section.ids.map((id) => {
                const card = data.cards.find((item) => item.id === id);
                return card ? <KpiTile key={id} card={card} /> : null;
              })}
            </div>
          </section>
        ))}
      </div>
      <div className={`pace-strip tone-${data.pace.paceTone}`}>
        <div>
          <div className="metric-label">PRODUCTION & BILLING PACE</div>
          <strong className={toneClass(data.pace.paceTone)}>
            {data.pace.cumulativeProduction == null
              ? "No data yet"
              : formatKpi(data.pace.cumulativeProduction, "money")}
          </strong>
          <span>Q1 billed vs $1.05M · full charts on Page 4</span>
        </div>
        <div>
          <div className="metric-label">THIS WEEK BILLED</div>
          <strong className={toneClass(production?.weekTone ?? "neutral")}>
            {formatKpi(production?.weekValue ?? null, "money")}
          </strong>
          <span>Target $83.2K</span>
        </div>
        <div>
          <div className="metric-label">DEPOSITS</div>
          <strong className={toneClass(data.pace.depositTone)}>{formatKpi(data.pace.depositWeek, "money")}</strong>
          <span>Target $18.8K</span>
        </div>
        <div>
          <div className="metric-label">TURF LAID</div>
          <strong className={toneClass(data.pace.turfTone)}>{formatKpi(data.pace.turfWeek, "sf")}</strong>
          <span>Target 8,000 SF</span>
        </div>
        <span className={`stoplight ${data.pace.paceTone}`}>
          {data.pace.cumulativeProduction == null ? "no data" : data.pace.paceTone}
        </span>
      </div>
    </section>
  );
}
