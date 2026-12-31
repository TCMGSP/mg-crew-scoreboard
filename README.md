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

When the key is missing or JobTread is unreachable, the board serves labeled sample data so the TV can run immediately.

Crew bonus pace shows only tier status. Dollar amounts on Page 1 are never displayed. Page 2 shows approved sales and invoiced totals.

Page 3 reads live JobTread figures where available (leads, proposals, hours, callbacks, billed/collected) and fills remaining shop-safe KPIs from the 2027 scorecard workbook. Pages 1–3 never show cash on hand, daily expense, cash runway, payroll, wages, bonus payouts, margins, or AR customer details.

## Private leadership view

`/leadership` is excluded from TV rotation and is not linked from the public header. It shows cash and runway, the 13-week cash forecast, gross/net margin, AR aging totals, and the full Q1 weekly scorecard. Upload an updated `.xlsx` workbook to refresh that view.

Set `LEADERSHIP_ACCESS_KEY` in production. When the key is set, `/api/leadership` returns `401` without a valid httpOnly session cookie. When the key is unset, the page stays previewable and shows **Set LEADERSHIP_ACCESS_KEY to lock in production**.

## Local

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
