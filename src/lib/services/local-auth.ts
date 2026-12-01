import crypto from "node:crypto";
import {
  DEFAULT_ADMIN_EMAIL,
  hashPassword,
  mutateStoreDb,
  readStoreDb,
  verifyPassword,
} from "@/lib/store-db";

/**
 * Server-side signed-cookie authentication for the Store Admin.
 *
 * Uses HMAC-SHA256 signed HttpOnly cookies verified on the server by both
 * `proxy.ts` (for /admin pages) and `requireAdmin()` (for Server Actions and
 * API routes). Passwords are stored salted & hashed with scrypt in `.data/store.json`.
 */

export const ADMIN_COOKIE_NAME = "lb_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminTokenPayload {
  email: string;
  displayName: string;
  iat: number;
  exp: number;
}

function sign(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

export function createAdminSessionToken(payload: {
  email: string;
  displayName: string;
}): string {
  const db = readStoreDb();
  const now = Math.floor(Date.now() / 1000);
  const full: AdminTokenPayload = {
    email: payload.email,
    displayName: payload.displayName,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = sign(body, db.sessionSecret);
  return `${body}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): AdminTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const db = readStoreDb();
  const expected = sign(body, db.sessionSecret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AdminTokenPayload;
    if (!parsed.email || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (parsed.email.toLowerCase() !== db.admin.email.toLowerCase()) return null;
    return {
      ...parsed,
      displayName: db.admin.displayName,
    };
  } catch {
    return null;
  }
}

export function authenticateAdmin(
  email: string,
  password: string
):
  | { ok: true; token: string; session: { email: string; displayName: string } }
  | { ok: false; reason: string } {
  const cleanedEmail = email.trim().toLowerCase();
  if (!cleanedEmail || !password) {
    return { ok: false, reason: "Enter both your email and password." };
  }

  const db = readStoreDb();
  const emailMatch = cleanedEmail === db.admin.email.toLowerCase();
  const passwordMatch = verifyPassword(password, db.admin.passwordSalt, db.admin.passwordHash);

  if (!emailMatch || !passwordMatch) {
    return { ok: false, reason: "Email or password did not match. Please try again." };
  }

  const session = { email: db.admin.email, displayName: db.admin.displayName };
  const token = createAdminSessionToken(session);
  return { ok: true, token, session };
}

export function getAdminAccountInfo() {
  const db = readStoreDb();
  return {
    email: db.admin.email,
    displayName: db.admin.displayName,
    usingDefaultPassword: db.admin.usingDefaultPassword,
    defaultEmail: DEFAULT_ADMIN_EMAIL,
  };
}

export function updateAdminAccountCredentials(input: {
  displayName: string;
  email: string;
  currentPassword?: string;
  newPassword?: string;
}): { ok: true; token: string } | { ok: false; message: string } {
  const displayName = input.displayName.trim();
  const email = input.email.trim().toLowerCase();
  if (!displayName) return { ok: false, message: "Enter a display name." };
  if (!email || !email.includes("@")) return { ok: false, message: "Enter a valid email address." };

  const db = readStoreDb();
  const changingPassword = Boolean(input.newPassword?.trim());

  if (changingPassword) {
    if (!input.currentPassword) {
      return { ok: false, message: "Enter your current password to set a new one." };
    }
    if (!verifyPassword(input.currentPassword, db.admin.passwordSalt, db.admin.passwordHash)) {
      return { ok: false, message: "Your current password did not match." };
    }
    if (input.newPassword!.length < 6) {
      return { ok: false, message: "Choose a new password of at least 6 characters." };
    }
  }

  mutateStoreDb((draft) => {
    draft.admin.displayName = displayName;
    draft.admin.email = email;
    if (changingPassword) {
      const { salt, hash } = hashPassword(input.newPassword!);
      draft.admin.passwordSalt = salt;
      draft.admin.passwordHash = hash;
      draft.admin.usingDefaultPassword = false;
    }
    draft.admin.updatedAt = new Date().toISOString();
  });

  const token = createAdminSessionToken({ email, displayName });
  return { ok: true, token };
}

export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};
