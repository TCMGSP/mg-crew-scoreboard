import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isDeployedEnvironment } from "./runtime";

export const LEADERSHIP_COOKIE = "mg_leadership_session";
const SESSION_MS = 12 * 60 * 60 * 1000;

export function leadershipKey(): string | null {
  const key = process.env.LEADERSHIP_ACCESS_KEY?.trim();
  return key ? key : null;
}

export function leadershipLocked(): boolean {
  return isDeployedEnvironment() || Boolean(leadershipKey());
}

export function leadershipMissingKeyOnDeploy(): boolean {
  return isDeployedEnvironment() && !leadershipKey();
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function createSessionValue(secret: string, now = Date.now()): string {
  const expires = String(now + SESSION_MS);
  return `${expires}.${sign(expires, secret)}`;
}

export function sessionIsValid(value: string | undefined, secret: string, now = Date.now()): boolean {
  if (!value) return false;
  const [expires, digest] = value.split(".");
  if (!expires || !digest) return false;
  if (Number(expires) < now) return false;
  const expected = sign(expires, secret);
  const a = Buffer.from(digest);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function passcodeMatches(input: string, secret: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(secret);
  if (a.length !== b.length) {
    timingSafeEqual(Buffer.alloc(b.length), b);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function leadershipAuthorized(): Promise<boolean> {
  const secret = leadershipKey();
  if (!secret) return !isDeployedEnvironment();
  const jar = await cookies();
  return sessionIsValid(jar.get(LEADERSHIP_COOKIE)?.value, secret);
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
