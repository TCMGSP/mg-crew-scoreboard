import { ORG_ID } from "./crews";
import {
  currentWeekRange,
  etDateString,
  etDayStartIso,
  formatWeekLabel,
  formatYtdLabel,
  yearToDateRange,
} from "./dates";
import {
  CUSTOMER_AE_FIELD_ID,
  JOB_AE_FIELD_ID,
  SALESPEOPLE,
  matchSalesperson,
} from "./salespeople";
import type { SalesBucket, SalesPayload, SalespersonId, SalespersonScore } from "./types";

const PAVE_URL = "https://api.jobtread.com/pave";
const PAGE_SIZE = 100;

type Json = Record<string, unknown>;

interface DocumentNode {
  id: string;
  issueDate?: string | null;
  closedAt?: string | null;
  price?: number | null;
  status?: string | null;
  type?: string | null;
  job?: {
    customFieldValues?: {
      nodes?: Array<{ value?: unknown }>;
    } | null;
  } | null;
  account?: {
    customFieldValues?: {
      nodes?: Array<{ value?: unknown }>;
    } | null;
  } | null;
}

async function pave(grantKey: string, organizationQuery: Json): Promise<Json> {
  const response = await fetch(PAVE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: {
        $: { grantKey },
        organization: {
          $: { id: ORG_ID },
          ...organizationQuery,
        },
      },
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`JobTread request failed (${response.status})`);
  }
  const payload = (await response.json()) as Json;
  if (payload && typeof payload === "object" && "error" in payload && payload.error) {
    throw new Error("JobTread returned an error");
  }
  return payload;
}

function org(payload: Json): Json {
  const organization = payload.organization;
  if (!organization || typeof organization !== "object") {
    throw new Error("JobTread response missing organization");
  }
  return organization as Json;
}

async function paginateDocuments(
  grantKey: string,
  where: unknown,
  selection: Json,
): Promise<DocumentNode[]> {
  const nodes: DocumentNode[] = [];
  let page: string | null = null;
  for (let i = 0; i < 40; i += 1) {
    const payload = await pave(grantKey, {
      documents: {
        $: {
          size: PAGE_SIZE,
          where,
          ...(page ? { page } : {}),
        },
        nodes: selection,
        nextPage: {},
      },
    });
    const connection = org(payload).documents as
      | { nodes?: DocumentNode[]; nextPage?: string | null }
      | undefined;
    nodes.push(...(connection?.nodes ?? []));
    page = connection?.nextPage ?? null;
    if (!page) break;
  }
  return nodes;
}

function fieldValue(
  nodes: Array<{ value?: unknown }> | undefined,
): string | null {
  for (const node of nodes ?? []) {
    if (typeof node.value === "string" && node.value.trim()) return node.value;
  }
  return null;
}

function approvalDate(doc: DocumentNode): string | null {
  if (doc.closedAt) return etDateString(new Date(doc.closedAt));
  return doc.issueDate ?? null;
}

function inRange(date: string | null, start: string, end: string): boolean {
  return Boolean(date && date >= start && date <= end);
}

function emptyBucket(): SalesBucket {
  return { amount: 0, count: 0 };
}

function addSale(bucket: SalesBucket, amount: number) {
  bucket.amount += amount;
  bucket.count += 1;
}

function roundBucket(bucket: SalesBucket): SalesBucket {
  return { amount: Math.round(bucket.amount), count: bucket.count };
}

export async function buildLiveSales(grantKey: string, now = new Date()): Promise<SalesPayload> {
  const week = currentWeekRange(now);
  const ytd = yearToDateRange(now);

  const orders = await paginateDocuments(
    grantKey,
    {
      and: [
        ["type", "customerOrder"],
        ["status", "approved"],
        {
          or: [
            ["issueDate", ">=", ytd.start],
            ["closedAt", ">=", etDayStartIso(ytd.start)],
          ],
        },
      ],
    },
    {
      id: {},
      issueDate: {},
      closedAt: {},
      price: {},
      status: {},
      type: {},
      job: {
        customFieldValues: {
          $: { size: 5, where: [["customField", "id"], JOB_AE_FIELD_ID] },
          nodes: { value: {} },
        },
      },
      account: {
        customFieldValues: {
          $: { size: 5, where: [["customField", "id"], CUSTOMER_AE_FIELD_ID] },
          nodes: { value: {} },
        },
      },
    },
  );

  const invoices = await paginateDocuments(
    grantKey,
    {
      and: [
        ["type", "customerInvoice"],
        ["status", "!=", "draft"],
        ["issueDate", ">=", ytd.start],
        ["issueDate", "<=", ytd.end],
      ],
    },
    {
      id: {},
      issueDate: {},
      price: {},
      status: {},
      type: {},
    },
  );

  const weekSales: Record<SalespersonId, SalesBucket> = {
    tommy: emptyBucket(),
    jason: emptyBucket(),
    ryan: emptyBucket(),
  };
  const ytdSales: Record<SalespersonId, SalesBucket> = {
    tommy: emptyBucket(),
    jason: emptyBucket(),
    ryan: emptyBucket(),
  };

  for (const order of orders) {
    const date = approvalDate(order);
    const jobAe = fieldValue(order.job?.customFieldValues?.nodes);
    const customerAe = fieldValue(order.account?.customFieldValues?.nodes);
    const salesperson = matchSalesperson(jobAe) ?? matchSalesperson(customerAe);
    if (!salesperson) continue;
    const amount = order.price ?? 0;
    if (inRange(date, ytd.start, ytd.end)) addSale(ytdSales[salesperson], amount);
    if (inRange(date, week.start, week.end)) addSale(weekSales[salesperson], amount);
  }

  const invoicedWeek = emptyBucket();
  const invoicedYtd = emptyBucket();
  for (const invoice of invoices) {
    if (invoice.status === "draft") continue;
    const amount = invoice.price ?? 0;
    if (inRange(invoice.issueDate ?? null, ytd.start, ytd.end)) {
      addSale(invoicedYtd, amount);
    }
    if (inRange(invoice.issueDate ?? null, week.start, week.end)) {
      addSale(invoicedWeek, amount);
    }
  }

  const salespeople: SalespersonScore[] = SALESPEOPLE.map((person) => ({
    id: person.id,
    name: person.name,
    badge: person.badge,
    week: roundBucket(weekSales[person.id]),
    ytd: roundBucket(ytdSales[person.id]),
  }));

  const teamWeek = salespeople.reduce(
    (sum, person) => ({
      amount: sum.amount + person.week.amount,
      count: sum.count + person.week.count,
    }),
    emptyBucket(),
  );
  const teamYtd = salespeople.reduce(
    (sum, person) => ({
      amount: sum.amount + person.ytd.amount,
      count: sum.count + person.ytd.count,
    }),
    emptyBucket(),
  );

  return {
    weekLabel: formatWeekLabel(week.start, week.end),
    ytdLabel: formatYtdLabel(ytd.start, ytd.end),
    amountLabel: "Pre-tax",
    salespeople,
    invoicedWeek: roundBucket(invoicedWeek),
    invoicedYtd: roundBucket(invoicedYtd),
    teamWeek,
    teamYtd,
  };
}

export function emptySalesPayload(now = new Date()): SalesPayload {
  const week = currentWeekRange(now);
  const ytd = yearToDateRange(now);
  return {
    weekLabel: formatWeekLabel(week.start, week.end),
    ytdLabel: formatYtdLabel(ytd.start, ytd.end),
    amountLabel: "Pre-tax",
    salespeople: SALESPEOPLE.map((person) => ({
      id: person.id,
      name: person.name,
      badge: person.badge,
      week: emptyBucket(),
      ytd: emptyBucket(),
    })),
    invoicedWeek: emptyBucket(),
    invoicedYtd: emptyBucket(),
    teamWeek: emptyBucket(),
    teamYtd: emptyBucket(),
  };
}
