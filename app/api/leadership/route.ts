import { NextRequest, NextResponse } from "next/server";
import { buildLeadershipPayload } from "@/lib/leadership";
import { leadershipAuthorized, unauthorized } from "@/lib/leadership-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  if (!(await leadershipAuthorized())) return unauthorized();
  const demo = request.nextUrl.searchParams.get("demo") === "1";
  const payload = await buildLeadershipPayload(new Date(), demo);
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
