/**
 * Client-side admin auth service.
 *
 * Talks to `/api/admin/auth/*` which issues and clears a server-signed
 * HttpOnly session cookie verified by both `proxy.ts` and `requireAdmin()`.
 */

export interface AdminSession {
  email: string;
  displayName: string;
  signedInAt: number;
}

export interface AdminAuth {
  signIn(phrase: string): Promise<{ ok: true; session: AdminSession } | { ok: false; reason: string }>;
  signOut(): Promise<void>;
  getSession(): AdminSession | null;
  readonly isDemo: boolean;
}

export interface AdminSessionCheck {
  authenticated: boolean;
  session: AdminSession | null;
  usingDefaultPassword?: boolean;
  defaultEmail?: string;
}

export const adminAuth = {
  async signIn(
    email: string,
    password: string
  ): Promise<{ ok: true; session: AdminSession } | { ok: false; reason: string }> {
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        session?: AdminSession;
        reason?: string;
      };
      if (res.ok && data.ok && data.session) {
        return { ok: true, session: data.session };
      }
      return { ok: false, reason: data.reason || "Could not sign in. Please try again." };
    } catch {
      return { ok: false, reason: "Could not reach the server. Please check your connection." };
    }
  },

  async signOut(): Promise<void> {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
  },

  async checkSession(): Promise<AdminSessionCheck> {
    try {
      const res = await fetch("/api/admin/auth/session", { cache: "no-store" });
      if (!res.ok) return { authenticated: false, session: null };
      return (await res.json()) as AdminSessionCheck;
    } catch {
      return { authenticated: false, session: null };
    }
  },
};
