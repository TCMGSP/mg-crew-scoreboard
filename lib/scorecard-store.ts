import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { download2027Scorecard, oneDriveConfig, oneDriveSetupNote } from "./onedrive";
import { envFlag, isDeployedEnvironment } from "./runtime";
import { emptyWorkbook, parseScorecardWorkbook, type WorkbookScorecard } from "./workbook";

const TABLE = "mg_crew_scoreboard_workbook";
let demoWorkbook: WorkbookScorecard | null = null;

export function setDemoWorkbook(workbook: WorkbookScorecard | null): void {
  demoWorkbook = workbook;
}

export interface StoreStatus {
  durable: boolean;
  backend: "supabase" | "local-test" | "none";
  setup: string;
}

function supabaseConfig(): { url: string; key: string } | null {
  const url = envFlag("MG_SCOREBOARD_SUPABASE_URL") ?? envFlag("SUPABASE_URL");
  const key =
    envFlag("MG_SCOREBOARD_SUPABASE_SERVICE_ROLE_KEY") ??
    envFlag("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function storeStatus(): StoreStatus {
  if (supabaseConfig()) {
    return {
      durable: true,
      backend: "supabase",
      setup: `Uploads persist in Supabase table ${TABLE}.`,
    };
  }
  const localDir = envFlag("SCORECARD_STORE_DIR");
  if (localDir && !isDeployedEnvironment()) {
    return {
      durable: true,
      backend: "local-test",
      setup: `Local test store at ${localDir}.`,
    };
  }
  return {
    durable: false,
    backend: "none",
    setup: [
      "Persistent uploads are disabled until durable storage is configured.",
      "Set MG_SCOREBOARD_SUPABASE_URL and MG_SCOREBOARD_SUPABASE_SERVICE_ROLE_KEY for the existing Modern Grounds Supabase database,",
      `then create table ${TABLE} (id text primary key, payload jsonb not null, updated_at timestamptz not null default now()).`,
      "Keep this table separate from other apps.",
      oneDriveSetupNote(),
    ].join(" "),
  };
}

async function supabaseFetch(pathname: string, init?: RequestInit): Promise<Response> {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  return fetch(`${config.url}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: config.key,
      authorization: `Bearer ${config.key}`,
      "content-type": "application/json",
      prefer: "return=representation",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
}

export async function loadDurableWorkbook(): Promise<WorkbookScorecard | null> {
  const supabase = supabaseConfig();
  if (supabase) {
    const response = await supabaseFetch(
      `${TABLE}?id=eq.q1-2027&select=payload`,
    );
    if (!response.ok) {
      throw new Error(`Supabase scorecard read failed (${response.status})`);
    }
    const rows = (await response.json()) as Array<{ payload?: WorkbookScorecard }>;
    return rows[0]?.payload ?? null;
  }

  const localDir = envFlag("SCORECARD_STORE_DIR");
  if (localDir && !isDeployedEnvironment()) {
    try {
      const raw = readFileSync(path.join(localDir, "q1-2027.json"), "utf8");
      return JSON.parse(raw) as WorkbookScorecard;
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveDurableWorkbook(workbook: WorkbookScorecard): Promise<void> {
  const status = storeStatus();
  if (!status.durable) {
    throw new Error(status.setup);
  }
  if (status.backend === "supabase") {
    const response = await supabaseFetch(`${TABLE}?on_conflict=id`, {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        id: "q1-2027",
        payload: workbook,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!response.ok) {
      throw new Error(`Supabase scorecard write failed (${response.status})`);
    }
    return;
  }
  const localDir = envFlag("SCORECARD_STORE_DIR");
  if (!localDir) throw new Error(status.setup);
  mkdirSync(localDir, { recursive: true });
  writeFileSync(path.join(localDir, "q1-2027.json"), JSON.stringify(workbook));
}

export async function loadScorecardWorkbook(): Promise<{
  workbook: WorkbookScorecard;
  source: "upload" | "onedrive" | "empty";
  note: string | null;
}> {
  if (demoWorkbook && !isDeployedEnvironment()) {
    return { workbook: demoWorkbook, source: "upload", note: null };
  }

  try {
    const uploaded = await loadDurableWorkbook();
    if (uploaded) return { workbook: uploaded, source: "upload", note: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "durable store failed";
    console.error("Durable scorecard read failed.", message);
  }

  if (oneDriveConfig()) {
    try {
      const buf = await download2027Scorecard();
      if (buf) {
        return { workbook: parseScorecardWorkbook(buf), source: "onedrive", note: null };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "OneDrive read failed";
      console.error("OneDrive scorecard read failed.", message);
      return { workbook: emptyWorkbook(), source: "empty", note: message };
    }
  }

  return {
    workbook: emptyWorkbook(),
    source: "empty",
    note: oneDriveConfig()
      ? "2027 scorecard workbook was not found on OneDrive."
      : oneDriveSetupNote(),
  };
}
