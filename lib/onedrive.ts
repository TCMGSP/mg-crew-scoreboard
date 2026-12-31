import { envFlag } from "./runtime";

const BLOCKED_2026_NAMES = [
  "modern grounds weekly scorecard.xlsx",
];

export interface OneDriveConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
  driveUser: string | null;
  driveId: string | null;
  itemId: string | null;
  path: string | null;
}

export function oneDriveConfig(): OneDriveConfig | null {
  const clientId = envFlag("MG_MS_CLIENT_ID");
  const clientSecret = envFlag("MG_MS_CLIENT_SECRET");
  const tenantId = envFlag("MG_MS_TENANT_ID");
  if (!clientId || !clientSecret || !tenantId) return null;
  return {
    clientId,
    clientSecret,
    tenantId,
    driveUser: envFlag("MG_MS_DRIVE_USER"),
    driveId: envFlag("MG_MS_DRIVE_ID"),
    itemId: envFlag("MG_SCORECARD_2027_ITEM_ID"),
    path: envFlag("MG_SCORECARD_2027_PATH"),
  };
}

export function isBlocked2026Target(pathOrName: string | null, itemId: string | null): boolean {
  const name = (pathOrName ?? "").split("/").pop()?.trim().toLowerCase() ?? "";
  if (BLOCKED_2026_NAMES.includes(name)) return true;
  const blockedId = envFlag("MG_SCORECARD_2026_ITEM_ID");
  return Boolean(blockedId && itemId && blockedId === itemId);
}

async function graphToken(config: OneDriveConfig): Promise<string> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });
  const response = await fetch(
    `https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new Error(`Microsoft Graph token request failed (${response.status})`);
  }
  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) throw new Error("Microsoft Graph token missing");
  return payload.access_token;
}

function contentUrl(config: OneDriveConfig): string {
  if (config.itemId) {
    if (config.driveId) {
      return `https://graph.microsoft.com/v1.0/drives/${config.driveId}/items/${config.itemId}/content`;
    }
    if (config.driveUser) {
      return `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(config.driveUser)}/drive/items/${config.itemId}/content`;
    }
  }
  if (config.path) {
    const encoded = config.path
      .split("/")
      .filter(Boolean)
      .map(encodeURIComponent)
      .join("/");
    if (config.driveId) {
      return `https://graph.microsoft.com/v1.0/drives/${config.driveId}/root:/${encoded}:/content`;
    }
    if (config.driveUser) {
      return `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(config.driveUser)}/drive/root:/${encoded}:/content`;
    }
  }
  throw new Error("Set MG_SCORECARD_2027_ITEM_ID or MG_SCORECARD_2027_PATH, plus MG_MS_DRIVE_USER or MG_MS_DRIVE_ID");
}

export async function download2027Scorecard(): Promise<Buffer | null> {
  const config = oneDriveConfig();
  if (!config) return null;
  if (!config.itemId && !config.path) return null;
  if (isBlocked2026Target(config.path, config.itemId)) {
    throw new Error("Refusing to read or overwrite the 2026 Modern Grounds Weekly Scorecard.xlsx");
  }
  const token = await graphToken(config);
  const response = await fetch(contentUrl(config), {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`OneDrive scorecard read failed (${response.status})`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export function oneDriveSetupNote(): string {
  return [
    "Read the 2027 workbook from Modern Grounds OneDrive with MG_MS_CLIENT_ID, MG_MS_CLIENT_SECRET, MG_MS_TENANT_ID,",
    "MG_MS_DRIVE_USER or MG_MS_DRIVE_ID, and MG_SCORECARD_2027_PATH or MG_SCORECARD_2027_ITEM_ID.",
    "Do not point those variables at Documents/01 MG Weekly Tracking/Modern Grounds Weekly Scorecard.xlsx.",
    "The Microsoft app needs Graph application permission to read that drive; write permission is not assumed.",
  ].join(" ");
}
