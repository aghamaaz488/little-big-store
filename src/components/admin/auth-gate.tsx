"use client";

import { usePathname } from "next/navigation";
import { AdminShell } from "./shell";

/**
 * Wraps every /admin route except /admin/login in the AdminShell.
 *
 * Authentication itself is enforced on the server by `proxy.ts` (redirecting
 * unauthenticated requests to /admin/login) and `requireAdmin()` at the top
 * of every Server Action and API route.
 */
const LOGIN_PATH = "/admin/login";

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`)) {
    return <>{children}</>;
  }
  return <AdminShell>{children}</AdminShell>;
}
