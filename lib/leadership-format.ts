import { formatKpi, type KpiFormat } from "./kpi";

export { formatKpi };

export function formatMoneySafe(value: number | null): string {
  if (value == null) return "No data yet";
  return formatKpi(value, "money" satisfies KpiFormat);
}
