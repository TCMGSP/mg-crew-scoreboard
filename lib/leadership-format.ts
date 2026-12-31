import { formatKpi, type KpiFormat } from "./kpi";

export { formatKpi };

export function formatMoneySafe(value: number | null): string {
  return formatKpi(value, "money" satisfies KpiFormat);
}
