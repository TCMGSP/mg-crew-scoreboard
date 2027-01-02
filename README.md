# Modern Grounds Crew Scoreboard

24/7 shop-floor TV dashboard for Modern Grounds LLC. The screen rotates between three pages every 25 seconds:

1. **Crew Scoreboard** — hours vs budget, jobs on schedule, bonus pace, and callbacks for Martin's, Temo's, and Fernando's crews.
2. **Sales & Invoicing** — approved sales by salesperson and invoiced totals for the current week and year to date.
3. **Q1 2027 Scorecard** — shop-safe Green / Yellow / Red KPI cards for weekly and Q1-to-date pace against the $4.2M plan.

## Display

- Designed for 1920×1080 TVs and OptiSigns Website app
- Live clock in America/New_York
- Silent background refresh every 5 minutes
- Manual Refresh button
- Page pills and Pause/Play for phone or desktop preview
- Auto-rotation starts on load

## Data

The server route `/api/scoreboard` reads JobTread with `JOBTREAD_GRANT_KEY`. The key never ships to the browser.

When the key is missing or JobTread is unreachable, Pages 1 and 2 still serve labeled sample data so the existing TV can run. Page 3 and `/leadership` show only real JobTread and scorecard values on every deployed production and preview environment. Missing values show **No data yet**. Sample scorecard figures appear only in explicit local demo mode (`SCOREBOARD_DEMO_MODE=1` or `?demo=1` on localhost).

Crew bonus pace shows only tier status. Dollar amounts on Page 1 are never displayed. Page 2 shows approved sales and invoiced totals.

Page 3 reads live JobTread figures where available (leads, proposals, crew hours vs JobTread budget, callbacks, billed/collected). Turf installed comes only from the 2027 scorecard. Pages 1–3 never show cash on hand, daily expense, cash runway, payroll, wages, bonus payouts, margins, or AR customer details.

The 2027 workbook is not stored in this public repository. Configure a separate OneDrive path or item ID for the 2027 file. Do not reuse `Documents/01 MG Weekly Tracking/Modern Grounds Weekly Scorecard.xlsx`.

## Private leadership view

`/leadership` is excluded from TV rotation and is not linked from the public header. It shows cash and runway, the 13-week cash forecast, gross/net margin, AR aging totals, and the full Q1 weekly scorecard. The 2027 gross margin target is 42%.

Set `LEADERSHIP_ACCESS_KEY` on every Vercel production and preview deployment. When the key is missing on a deployed environment, `/leadership` and all of its APIs deny access. When the key is set, `/api/leadership` returns `401` without a valid httpOnly session cookie.

## Required setup

1. `JOBTREAD_GRANT_KEY` for live JobTread.
2. `LEADERSHIP_ACCESS_KEY` on Vercel production and preview.
3. OneDrive read access for the 2027 workbook:
   - `MG_MS_CLIENT_ID`
   - `MG_MS_CLIENT_SECRET`
   - `MG_MS_TENANT_ID`
   - `MG_MS_DRIVE_USER` or `MG_MS_DRIVE_ID`
   - `MG_SCORECARD_2027_PATH` or `MG_SCORECARD_2027_ITEM_ID`
   The Microsoft app must already be allowed to read that Modern Grounds drive. Write permission is not assumed. The 2026 file must stay untouched.
4. Durable manual uploads need the existing Modern Grounds Supabase database:
   - `MG_SCOREBOARD_SUPABASE_URL`
   - `MG_SCOREBOARD_SUPABASE_SERVICE_ROLE_KEY`
   - table `mg_crew_scoreboard_workbook` with columns `id text primary key`, `payload jsonb not null`, `updated_at timestamptz not null default now()`
   Keep that table separate from other apps. If those variables are missing, persistent uploads stay disabled and the leadership page says so.

## Local

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. For local demo scorecard figures, open `http://localhost:3000/?demo=1`.
