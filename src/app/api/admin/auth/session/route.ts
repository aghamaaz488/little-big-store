import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  getAdminAccountInfo,
  verifyAdminSessionToken,
} from "@/lib/services/local-auth";

export async function GET() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE_NAME)?.value;
  const payload = verifyAdminSessionToken(token);
  const info = getAdminAccountInfo();

  return NextResponse.json({
    authenticated: payload !== null,
    session: payload
      ? {
          email: payload.email,
          displayName: payload.displayName,
          signedInAt: payload.iat * 1000,
        }
      : null,
    usingDefaultPassword: info.usingDefaultPassword,
    defaultEmail: info.usingDefaultPassword ? info.email : undefined,
  });
}
