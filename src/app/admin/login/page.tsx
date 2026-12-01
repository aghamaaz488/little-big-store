"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Info, Loader2, Lock } from "lucide-react";
import { MonogramTile } from "@/components/brand/logo";
import { adminAuth } from "@/lib/services/admin-auth";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [defaultHint, setDefaultHint] = useState<{ email: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminAuth.checkSession().then((res) => {
      if (!active) return;
      if (res.authenticated) {
        router.replace("/admin");
      } else if (res.usingDefaultPassword && res.defaultEmail) {
        setDefaultHint({ email: res.defaultEmail });
        setEmail((prev) => prev || res.defaultEmail!);
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await adminAuth.signIn(email, password);
    if (result.ok) {
      const safeNext = nextPath.startsWith("/admin") ? nextPath : "/admin";
      router.replace(safeNext);
      router.refresh();
    } else {
      setError(result.reason);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-svh place-items-center bg-paper px-4 py-12">
      <div className="w-full max-w-[26rem]">
        <div className="flex items-center gap-3">
          <MonogramTile />
          <div>
            <p className="text-[0.9375rem] font-semibold">LITTLE / BIG</p>
            <p className="text-[0.8125rem] text-muted-foreground">Store admin</p>
          </div>
        </div>

        <div className="mt-8 rounded-lg border border-border bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Lock className="size-4" aria-hidden="true" />
            <span className="text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
              Owner sign in
            </span>
          </div>
          <h1 className="mt-2 font-display text-[1.5rem] font-semibold tracking-[-0.02em]">
            Sign in to your store
          </h1>
          <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
            Manage products, stock, orders, categories, discounts and settings.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="admin-email" className="text-[0.8125rem] font-medium">
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                autoFocus
                autoComplete="email"
                placeholder="admin@littlebig.pk"
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="text-[0.8125rem] font-medium">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  className="h-11 w-full rounded-md border border-input bg-white pr-11 pl-3 text-[0.9375rem] outline-none focus-visible:border-ring"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p id="login-error" role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-tactile mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </div>

        {defaultHint && (
          <div className="mt-4 rounded-lg border border-border bg-white p-4">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="text-[0.8125rem] text-muted-foreground">
                <p className="font-medium text-foreground">First-time setup credentials</p>
                <p className="mt-1">
                  Email:{" "}
                  <code className="rounded bg-paper-sunk px-1.5 py-0.5 font-mono text-foreground">
                    {defaultHint.email}
                  </code>
                </p>
                <p className="mt-1">
                  Password:{" "}
                  <code className="rounded bg-paper-sunk px-1.5 py-0.5 font-mono text-foreground">
                    admin123
                  </code>
                </p>
                <p className="mt-2">
                  Change your password anytime in <strong>Settings → Admin Account</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-[0.875rem] text-muted-foreground underline-offset-4 hover:underline"
          >
            Back to the shop
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-paper" />}>
      <LoginForm />
    </Suspense>
  );
}
