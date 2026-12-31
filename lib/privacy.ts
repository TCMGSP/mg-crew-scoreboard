const FORBIDDEN_PATTERNS = [
  /cash on hand/i,
  /cashOnHand/,
  /avgDailyExpense/,
  /average daily expense/i,
  /cash runway/i,
  /cashRunway/,
  /payroll/i,
  /\bwages\b/i,
  /bonus payout/i,
  /gross margin/i,
  /grossMargin/,
  /net profit/i,
  /netProfit/,
  /ar aging/i,
  /customer details/i,
];

export function assertPublicSafe(payload: unknown, label: string): void {
  const text = JSON.stringify(payload);
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(`${label} leaked private field matching ${pattern}`);
    }
  }
}

export function publicSafeJson(payload: unknown): unknown {
  assertPublicSafe(payload, "public payload");
  return payload;
}
