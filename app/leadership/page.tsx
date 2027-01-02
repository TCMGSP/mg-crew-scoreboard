"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { formatKpi, formatMoneySafe } from "@/lib/leadership-format";
import type { LeadershipPayload } from "@/lib/q1-types";

function money(value: number | null): string {
  return formatMoneySafe(value);
}

export default function LeadershipPage() {
  const [session, setSession] = useState<{ locked: boolean; authorized: boolean; previewBanner: string | null; missingKeyOnDeploy?: boolean } | null>(null);
  const [data, setData] = useState<LeadershipPayload | null>(null);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadSession = useCallback(async () => {
    const response = await fetch("/api/leadership/session", { cache: "no-store" });
    const payload = (await response.json()) as { locked: boolean; authorized: boolean; previewBanner: string | null; missingKeyOnDeploy?: boolean };
    setSession(payload);
    return payload;
  }, []);

  const loadData = useCallback(async () => {
    const demo = new URLSearchParams(window.location.search).get("demo") === "1";
    const response = await fetch(`/api/leadership${demo ? "?demo=1" : ""}`, { cache: "no-store" });
    if (response.status === 401) {
      setData(null);
      setError("Enter the leadership access key to continue.");
      return;
    }
    if (!response.ok) {
      setError("Unable to load leadership metrics.");
      return;
    }
    setData((await response.json()) as LeadershipPayload);
    setError(null);
  }, []);

  useEffect(() => {
    void (async () => {
      const current = await loadSession();
      if (current.authorized) await loadData();
    })();
  }, [loadData, loadSession]);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/leadership/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    if (!response.ok) {
      setError("Invalid access key.");
      return;
    }
    setPasscode("");
    await loadSession();
    await loadData();
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const demo = new URLSearchParams(window.location.search).get("demo") === "1";
      const response = await fetch(`/api/leadership/upload${demo ? "?demo=1" : ""}`, { method: "POST", body: form });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "Upload failed");
      }
      setData((await response.json()) as LeadershipPayload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const maxEnding = useMemo(() => {
    const values = data?.forecast.weeks.map((week) => week.endingCash ?? 0) ?? [1];
    return Math.max(1, ...values);
  }, [data]);

  if (!session) return <div className="loading">Loading leadership view…</div>;

  if (session.locked && !session.authorized) {
    return (
      <main className="leadership-lock">
        <form className="lock-card" onSubmit={(event) => void onLogin(event)}>
          <p className="eyebrow">MODERN GROUNDS LLC</p>
          <h1>Leadership access</h1>
          <p>This private view is excluded from the shop TV rotation.</p>
          {session.missingKeyOnDeploy ? (
            <p className="lock-error">LEADERSHIP_ACCESS_KEY is required on this deployed environment.</p>
          ) : null}
          <input
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            placeholder="Access key"
            autoComplete="current-password"
          />
          <button type="submit">Unlock</button>
          {error ? <p className="lock-error">{error}</p> : null}
        </form>
      </main>
    );
  }

  if (!data) return <div className="loading">{error ?? "Loading leadership metrics…"}</div>;

  const arTotal = data.ar.total ?? 0;
  const buckets = [
    { label: "0–30", value: data.ar.current, color: "#00E676" },
    { label: "31–60", value: data.ar.d31, color: "#FFD600" },
    { label: "61–90", value: data.ar.d61, color: "#F59E0B" },
    { label: "90+", value: data.ar.d90, color: "#FF3B30" },
  ];

  return (
    <main className="leadership">
      {data.lockBanner ? <div className="preview-banner">{data.lockBanner}</div> : null}
      {data.storageNote ? <div className="preview-banner">{data.storageNote}</div> : null}
      <header className="leadership-header">
        <div>
          <p className="eyebrow">PRIVATE LEADERSHIP VIEW</p>
          <h1>Modern Grounds — Cash, Margin & Q1 Scorecard</h1>
          <p className="muted">Excluded from shop TV rotation. No customer-level AR is shown.</p>
        </div>
        <div className="leadership-actions">
          <span className={`pill ${data.mode === "sample" ? "sample" : "live"}`}>{data.statusLabel}</span>
          {data.uploadEnabled ? (
            <label className="upload">
              {uploading ? "Uploading…" : "Upload .xlsx scorecard"}
              <input
                type="file"
                accept=".xlsx"
                onChange={(event) => void onUpload(event.target.files?.[0])}
              />
            </label>
          ) : (
            <span className="muted">Uploads disabled until durable storage is configured</span>
          )}
        </div>
      </header>

      {error ? <p className="lock-error">{error}</p> : null}

      <section className="lead-grid cash-grid">
        <article className="lead-card">
          <div className="metric-label">CASH ON HAND</div>
          <div className="lead-value">{money(data.cashOnHand)}</div>
        </article>
        <article className="lead-card">
          <div className="metric-label">AVG DAILY EXPENSE</div>
          <div className="lead-value">{money(data.avgDailyExpense)}</div>
        </article>
        <article className="lead-card">
          <div className="metric-label">CASH RUNWAY</div>
          <div className={`lead-value tone-${data.cashRunwayTone === "yellow" ? "amber" : data.cashRunwayTone}`}>
            {data.cashRunwayDays == null ? "No data yet" : `${data.cashRunwayDays} days`}
          </div>
          <div className="bar">
            <i
              className={`tone-${data.cashRunwayTone === "yellow" ? "amber" : data.cashRunwayTone}`}
              style={{ width: `${Math.min(100, ((data.cashRunwayDays ?? 0) / 90) * 100)}%` }}
            />
          </div>
          <p className="muted">Green ≥ 90 days · Red &lt; 45 days</p>
        </article>
      </section>

      <section className="lead-card">
        <div className="metric-label">13-WEEK CASH FORECAST</div>
        <div className="forecast-chart">
          {data.forecast.weeks.map((week) => (
            <div key={week.weekEnding} className="forecast-col">
              <i
                className={week.endingCash == null ? "empty" : undefined}
                style={{ height: `${Math.max(8, ((week.endingCash ?? 0) / maxEnding) * 100)}%` }}
              />
              <span>{week.weekEnding.slice(5)}</span>
            </div>
          ))}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Week ending</th>
                {data.forecast.weeks.map((week) => (
                  <th key={week.weekEnding}>{week.weekEnding.slice(5)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Ending cash</td>
                {data.forecast.weeks.map((week) => (
                  <td key={week.weekEnding}>{money(week.endingCash)}</td>
                ))}
              </tr>
              <tr>
                <td>Net cash flow</td>
                {data.forecast.weeks.map((week) => (
                  <td key={week.weekEnding}>{money(week.netCash)}</td>
                ))}
              </tr>
              <tr>
                <td>Runway days</td>
                {data.forecast.weeks.map((week) => (
                  <td key={week.weekEnding}>{week.runwayDays ?? "—"}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="lead-grid">
        <article className="lead-card">
          <div className="metric-label">GROSS MARGIN · COMPLETED JOBS</div>
          <div className="lead-split">
            <div>
              <span>Estimated</span>
              <strong>{formatKpi(data.margins.estimatedGm, "percent")}</strong>
            </div>
            <div>
              <span>Actual</span>
              <strong className={`tone-${data.margins.gmTone === "yellow" ? "amber" : data.margins.gmTone}`}>
                {formatKpi(data.margins.actualGm, "percent")}
              </strong>
            </div>
            <div>
              <span>Actual vs est.</span>
              <strong>
                {data.margins.variancePts == null
                  ? "No data yet"
                  : `${(data.margins.variancePts * 100).toFixed(1)} pts`}
              </strong>
            </div>
          </div>
          <p className="muted">
            2027 operating plan target {Math.round(data.margins.planTarget * 100)}% GM · {data.margins.jobsCompleted} jobs
          </p>
        </article>
        <article className="lead-card">
          <div className="metric-label">NET PROFIT MARGIN</div>
          <div className={`lead-value tone-${data.margins.netTone === "yellow" ? "amber" : data.margins.netTone}`}>
            {formatKpi(data.margins.netProfitMargin, "percent")}
          </div>
          <p className="muted">Green ≥ 15% · Red &lt; 10% · monthly P&amp;L reference</p>
        </article>
      </section>

      <section className="lead-card">
        <div className="metric-label">AR AGING & COLLECTIONS</div>
        <div className="ar-stack" aria-hidden="true">
          {buckets.map((bucket) => (
            <i
              key={bucket.label}
              style={{
                width: `${arTotal && bucket.value ? (bucket.value / arTotal) * 100 : 0}%`,
                background: bucket.color,
              }}
            />
          ))}
        </div>
        <div className="lead-grid ar-cards">
          {buckets.map((bucket) => (
            <div key={bucket.label}>
              <span>{bucket.label} days</span>
              <strong>{bucket.value == null ? "No data yet" : money(bucket.value)}</strong>
            </div>
          ))}
        </div>
        <div className="lead-split">
          <div>
            <span>Total AR</span>
            <strong>{money(data.ar.total)}</strong>
          </div>
          <div>
            <span>% over 30 days</span>
            <strong className={`tone-${data.ar.over30Tone === "yellow" ? "amber" : data.ar.over30Tone}`}>
              {formatKpi(data.ar.over30Pct, "percent")}
            </strong>
          </div>
          <div>
            <span>DSO</span>
            <strong>{data.ar.dso == null ? "No data yet" : `${data.ar.dso} days`}</strong>
          </div>
        </div>
      </section>

      <section className="lead-card">
        <div className="metric-label">FULL Q1 2027 WEEKLY SCORECARD</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>KPI</th>
                {data.weeks.map((week) => (
                  <th key={week.ending}>{week.label}</th>
                ))}
                <th>QTD</th>
              </tr>
            </thead>
            <tbody>
              {data.scorecard.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  {row.values.map((value, index) => (
                    <td key={`${row.id}-${index}`}>{formatKpi(value, row.format)}</td>
                  ))}
                  <td>{formatKpi(row.qtd, row.format)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
