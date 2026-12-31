import { NextResponse } from "next/server";
import { buildLeadershipPayload } from "@/lib/leadership";
import { leadershipAuthorized, unauthorized } from "@/lib/leadership-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  if (!(await leadershipAuthorized())) return unauthorized();
  const payload = await buildLeadershipPayload();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
