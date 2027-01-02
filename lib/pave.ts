import { ORG_ID } from "./crews";

const PAVE_URL = "https://api.jobtread.com/pave";
export const PAGE_SIZE = 20;
const MAX_PAGES = 80;

type Json = Record<string, unknown>;

export async function pave(grantKey: string, organizationQuery: Json): Promise<Json> {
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

export function org(payload: Json): Json {
  const organization = payload.organization;
  if (!organization || typeof organization !== "object") {
    throw new Error("JobTread response missing organization");
  }
  return organization as Json;
}

export async function paginateNodes<T>(
  grantKey: string,
  connectionName: string,
  connectionArgs: Json,
  selection: Json,
): Promise<T[]> {
  const nodes: T[] = [];
  let page: string | null = null;
  for (let i = 0; i < MAX_PAGES; i += 1) {
    const payload = await pave(grantKey, {
      [connectionName]: {
        $: {
          ...connectionArgs,
          size: PAGE_SIZE,
          ...(page ? { page } : {}),
        },
        nodes: selection,
        nextPage: {},
      },
    });
    const connection = org(payload)[connectionName] as
      | { nodes?: T[]; nextPage?: string | null }
      | undefined;
    nodes.push(...(connection?.nodes ?? []));
    page = connection?.nextPage ?? null;
    if (!page) break;
  }
  return nodes;
}

export async function connectionCount(
  grantKey: string,
  connectionName: string,
  where: unknown,
): Promise<number> {
  const payload = await pave(grantKey, {
    [connectionName]: {
      $: { where, size: 1 },
      count: {},
    },
  });
  const connection = org(payload)[connectionName] as { count?: number } | undefined;
  return connection?.count ?? 0;
}

export async function connectionSum(
  grantKey: string,
  connectionName: string,
  where: unknown,
  field: string,
): Promise<number> {
  const payload = await pave(grantKey, {
    [connectionName]: {
      $: { where, size: 1 },
      sum: { $: field },
    },
  });
  const connection = org(payload)[connectionName] as { sum?: number | null } | undefined;
  return connection?.sum ?? 0;
}
