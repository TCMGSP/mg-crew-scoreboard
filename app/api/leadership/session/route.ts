import { NextRequest, NextResponse } from "next/server";
import {
  LEADERSHIP_COOKIE,
  createSessionValue,
  leadershipAuthorized,
  leadershipKey,
  leadershipLocked,
  leadershipMissingKeyOnDeploy,
  passcodeMatches,
} from "@/lib/leadership-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const locked = leadershipLocked();
  const authorized = await leadershipAuthorized();
  return NextResponse.json({
    locked,
    authorized,
    missingKeyOnDeploy: leadershipMissingKeyOnDeploy(),
    previewBanner: authorized && !locked ? "Local preview only. Set LEADERSHIP_ACCESS_KEY before deploying." : null,
  });
}

export async function POST(request: NextRequest) {
  const secret = leadershipKey();
  if (!secret) {
    if (leadershipMissingKeyOnDeploy()) {
      return NextResponse.json(
        { error: "LEADERSHIP_ACCESS_KEY is required on deployed environments" },
        { status: 401 },
      );
    }
    return NextResponse.json({ ok: true, locked: false });
  }
  const body = (await request.json().catch(() => ({}))) as { passcode?: string };
  if (!body.passcode || !passcodeMatches(body.passcode, secret)) {
    return NextResponse.json({ error: "Invalid access key" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true, locked: true });
  response.cookies.set({
    name: LEADERSHIP_COOKIE,
    value: createSessionValue(secret),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: LEADERSHIP_COOKIE,
    value: "",
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return response;
}
