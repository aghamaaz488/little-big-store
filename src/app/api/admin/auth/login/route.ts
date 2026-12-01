import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_OPTIONS,
  authenticateAdmin,
} from "@/lib/services/local-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const result = authenticateAdmin(body.email ?? "", body.password ?? "");

    if (!result.ok) {
      return NextResponse.json({ ok: false, reason: result.reason }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true, session: result.session });
    res.cookies.set(ADMIN_COOKIE_NAME, result.token, ADMIN_COOKIE_OPTIONS);
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, reason: "Could not read your login details. Please try again." },
      { status: 400 }
    );
  }
}
