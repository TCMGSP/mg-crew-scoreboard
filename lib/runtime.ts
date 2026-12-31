export function isDeployedEnvironment(): boolean {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
}

export function isDemoMode(requestDemo = false): boolean {
  if (isDeployedEnvironment()) return false;
  if (process.env.SCOREBOARD_DEMO_MODE === "1") return true;
  return requestDemo;
}

export function envFlag(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}
