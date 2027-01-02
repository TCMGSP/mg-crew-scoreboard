import { NextRequest, NextResponse } from "next/server";
import { getScoreboard } from "@/lib/scoreboard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const demo = request.nextUrl.searchParams.get("demo") === "1";
  const payload = await getScoreboard({ refresh, demo });
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
