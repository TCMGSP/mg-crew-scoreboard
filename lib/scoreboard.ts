import { buildLiveScoreboard } from "./jobtread";
import { buildLiveSales } from "./sales";
import { buildSampleSales, buildSampleScoreboard } from "./sample-data";
import type { ScoreboardPayload } from "./types";

const CACHE_MS = 5 * 60 * 1000;

let cache: { expiresAt: number; payload: ScoreboardPayload } | null = null;

function sanitize(payload: ScoreboardPayload): ScoreboardPayload {
  return JSON.parse(JSON.stringify(payload)) as ScoreboardPayload;
}

export async function getScoreboard(options?: {
  refresh?: boolean;
}): Promise<ScoreboardPayload> {
  const now = Date.now();
  if (!options?.refresh && cache && cache.expiresAt > now) {
    return cache.payload;
  }

  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  let payload: ScoreboardPayload;

  if (!grantKey) {
    payload = buildSampleScoreboard();
  } else {
    try {
      const [crew, sales] = await Promise.all([
        buildLiveScoreboard(grantKey),
        buildLiveSales(grantKey),
      ]);
      payload = { ...crew, sales };
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live JobTread scoreboard failed; serving sample data.", message);
      payload = {
        ...buildSampleScoreboard(),
        sales: buildSampleSales(),
        statusLabel: "Sample Data — Add JOBTREAD_GRANT_KEY for Live JobTread",
      };
    }
  }

  payload = sanitize(payload);
  cache = { expiresAt: now + CACHE_MS, payload };
  return payload;
}
