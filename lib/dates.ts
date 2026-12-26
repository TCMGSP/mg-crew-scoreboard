const TZ = "America/New_York";

export function nowInEt(date = new Date()): Date {
  return date;
}

function partsInEt(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    weekday: bag.weekday,
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
  };
}

export function etDateString(date = new Date()): string {
  const p = partsInEt(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

export function weekdayIndexMondayFirst(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return utcDay === 0 ? 6 : utcDay - 1;
}

export function currentWeekRange(date = new Date()): { start: string; end: string } {
  const today = etDateString(date);
  const mondayOffset = weekdayIndexMondayFirst(today);
  const start = addDays(today, -mondayOffset);
  const end = addDays(start, 6);
  return { start, end };
}

export function monthToDateRange(date = new Date()): { start: string; end: string } {
  const today = etDateString(date);
  const start = `${today.slice(0, 7)}-01`;
  return { start, end: today };
}

export function yearToDateRange(date = new Date()): { start: string; end: string } {
  const today = etDateString(date);
  return { start: `${today.slice(0, 4)}-01-01`, end: today };
}

export function formatYtdLabel(start: string, end: string): string {
  const startFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const endFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${startFmt.format(parseIso(start))} – ${endFmt.format(parseIso(end))}`;
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatWeekLabel(start: string, end: string): string {
  const startDate = parseIso(start);
  const endDate = parseIso(end);
  const startFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const endFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${startFmt.format(startDate)} – ${endFmt.format(endDate)}`;
}

export function formatMonthLabel(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseIso(isoDate));
}

export function formatClock(date = new Date()): { time: string; date: string } {
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
  return { time, date: `${day} ET` };
}

export function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  const stamp = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `Last updated ${stamp}`;
}

export function rangesOverlap(
  startA: string | null | undefined,
  endA: string | null | undefined,
  startB: string,
  endB: string,
): boolean {
  if (!startA && !endA) return false;
  const aStart = startA || endA!;
  const aEnd = endA || startA!;
  return aStart <= endB && aEnd >= startB;
}

export function etOffsetForDate(isoDate: string): string {
  const probe = new Date(`${isoDate}T12:00:00Z`);
  const tzName = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    timeZoneName: "shortOffset",
  })
    .formatToParts(probe)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = tzName?.match(/GMT([+-]\d{1,2})(?::?(\d{2}))?/);
  if (!match) return "-05:00";
  const hours = Number(match[1]);
  const minutes = match[2] ?? "00";
  const sign = hours >= 0 ? "+" : "-";
  return `${sign}${String(Math.abs(hours)).padStart(2, "0")}:${minutes}`;
}

export function etDayStartIso(isoDate: string): string {
  return `${isoDate}T00:00:00.000${etOffsetForDate(isoDate)}`;
}

export function nextDay(isoDate: string): string {
  return addDays(isoDate, 1);
}

function parseIso(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function compareIso(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
