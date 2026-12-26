# Modern Grounds Crew Scoreboard

24/7 shop-floor TV dashboard for Modern Grounds LLC. The screen rotates between two pages every 25 seconds:

1. **Crew Scoreboard** — hours vs budget, jobs on schedule, bonus pace, and callbacks for Martin's, Temo's, and Fernando's crews.
2. **Sales & Invoicing** — approved sales by salesperson and invoiced totals for the current week and year to date.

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

Crew bonus pace shows only tier status. Dollar amounts on Page 1 are never displayed. Page 2 shows pre-tax approved sales and invoiced totals.

## Local

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
