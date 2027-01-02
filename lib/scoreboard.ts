import { buildLiveScoreboard } from "./jobtread";
import { buildLiveSales } from "./sales";
import { isDemoMode } from "./runtime";
import { buildEmptyScoreboard, buildSampleScoreboard } from "./sample-data";
import type { ScoreboardPayload } from "./types";

const CACHE_MS = 5 * 60 * 1000;

let cache: { expiresAt: number; key: string; payload: ScoreboardPayload } | null = null;

function sanitize(payload: ScoreboardPayload): ScoreboardPayload {
  return JSON.parse(JSON.stringify(payload)) as ScoreboardPayload;
}

export async function getScoreboard(options?: {
  refresh?: boolean;
  demo?: boolean;
}): Promise<ScoreboardPayload> {
  const demo = isDemoMode(Boolean(options?.demo));
  const cacheKey = demo ? "demo" : "live";
  const now = Date.now();
  if (!options?.refresh && cache && cache.expiresAt > now && cache.key === cacheKey) {
    return cache.payload;
  }

  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  let payload: ScoreboardPayload;

  if (demo) {
    payload = buildSampleScoreboard();
  } else if (!grantKey) {
    payload = buildEmptyScoreboard();
  } else {
    try {
      const [crew, sales] = await Promise.all([
        buildLiveScoreboard(grantKey),
        buildLiveSales(grantKey),
      ]);
      payload = { ...crew, sales };
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live JobTread scoreboard failed; showing no data yet.", message);
      payload = buildEmptyScoreboard();
    }
  }

  payload = sanitize(payload);
  cache = { expiresAt: now + CACHE_MS, key: cacheKey, payload };
  return payload;
}
