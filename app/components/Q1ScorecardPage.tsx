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
    <article className={`q1-card tone-border-${card.weekTone}`}>
      <div className="q1-card-top">
        <div className="metric-label">{card.name}</div>
        <span className={`stoplight ${card.weekTone}`}>{card.weekValue == null ? "no data" : card.weekTone}</span>
      </div>
      <div className={`q1-value ${toneClass(card.weekTone)}`}>{formatKpi(card.weekValue, card.format)}</div>
      <div className="bar" aria-hidden="true">
        <i className={toneClass(card.weekTone)} style={{ width: `${card.weekGauge}%` }} />
      </div>
      <div className="q1-meta">
        <span>Week target {formatKpi(card.weekTarget, card.format)}</span>
        <span className={`source-chip ${card.source}`}>{card.source}</span>
      </div>
      <div className="q1-qtd">
        <span>Q1 pace</span>
        <strong className={toneClass(card.qtdTone)}>{formatKpi(card.qtdValue, card.format)}</strong>
        <span>vs {formatKpi(card.qtdTarget, card.format)}</span>
      </div>
      {card.helper ? <div className="q1-helper">{card.helper}</div> : null}
    </article>
  );
}

export function Q1ScorecardPage({ data }: { data: PublicQ1Payload }) {
  const sections = [
    { title: "Marketing", ids: ["weeklyLeads"] },
    { title: "Sales Mix · 76% Comm / 24% Res", ids: ["sfSold", "resWon", "resSent", "resWonCount", "commWon", "commSent", "commWonCount"] },
    { title: "Operations", ids: ["sfLaid", "hoursPct", "callbacks"] },
    { title: "Production & Billing Pace", ids: ["productionBilled", "depositBilled", "collected"] },
  ];

  return (
    <section className="q1-page">
      <div className="q1-banner">
        <div>
          <div className="metric-label">Q1 2027 · $4.2M ANNUAL PACE</div>
          <strong>{data.weekLabel}</strong>
          <span>{data.qtdLabel}</span>
          {data.weeksElapsed === 0 ? <span>Q1 Week 1 is not active yet</span> : null}
        </div>
        <div className="q1-mix">
          <span>Sales mix target</span>
          <strong>76% Commercial</strong>
          <strong>24% Residential</strong>
        </div>
        <div className="q1-lights">
          {(["green", "yellow", "red"] as const).map((tone) => (
            <span key={tone}>
              <i className={`dot ${tone}`} />
              {data.cards.filter((card) => card.weekValue != null && card.weekTone === tone).length} {tone}
            </span>
          ))}
          <span>
            {data.cards.filter((card) => card.weekValue == null).length} no data
          </span>
        </div>
      </div>
      <div className="q1-grid">
        {sections.map((section) => (
          <section key={section.title} className="q1-section">
            <h2>{section.title}</h2>
            <div className={`q1-cards count-${section.ids.length}`}>
              {section.ids.map((id) => {
                const card = data.cards.find((item) => item.id === id);
                return card ? <KpiTile key={id} card={card} /> : null;
              })}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
