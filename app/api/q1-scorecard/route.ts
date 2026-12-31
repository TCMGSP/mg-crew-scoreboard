import { NextRequest, NextResponse } from "next/server";
import { publicSafeJson } from "@/lib/privacy";
import { buildPublicQ1Scorecard } from "@/lib/q1-scorecard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const demo = request.nextUrl.searchParams.get("demo") === "1";
  const payload = await buildPublicQ1Scorecard({ refresh, demo });
  return NextResponse.json(publicSafeJson(payload), {
    headers: { "Cache-Control": "no-store" },
  });
}
