import { NextRequest, NextResponse } from "next/server";
import { leadershipAuthorized, unauthorized } from "@/lib/leadership-auth";
import { buildLeadershipPayload } from "@/lib/leadership";
import { setUploadedWorkbook } from "@/lib/q1-scorecard";
import { parseScorecardWorkbook } from "@/lib/workbook";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await leadershipAuthorized())) return unauthorized();
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Upload an .xlsx scorecard file" }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return NextResponse.json({ error: "File must be an .xlsx workbook" }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > 8_000_000) {
    return NextResponse.json({ error: "Workbook is too large" }, { status: 400 });
  }
  try {
    const parsed = parseScorecardWorkbook(buf);
    setUploadedWorkbook(parsed);
    const payload = await buildLeadershipPayload();
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to parse workbook";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
