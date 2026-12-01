"use client";

import { useState, useTransition } from "react";
import {
  Check,
  CircleCheck,
  Clock,
  Loader2,
  Lock,
  MessageCircle,
  Save,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { AdminCard } from "@/components/admin/shell";
import { saveStoreSettings, updateAdminAccount } from "@/app/admin/settings/actions";
import { formatPKR } from "@/lib/format";
import type { StoreSettings } from "@/lib/domain/types";

export function SettingsForm({
  initialSettings,
  account,
}: {
  initialSettings: StoreSettings;
  account: { email: string; displayName: string; usingDefaultPassword: boolean };
}) {
  const [form, setForm] = useState<StoreSettings>(initialSettings);
  const [addressText, setAddressText] = useState(initialSettings.addressLines.join("\n"));
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // Admin account form state
  const [displayName, setDisplayName] = useState(account.displayName);
  const [adminEmail, setAdminEmail] = useState(account.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountNotice, setAccountNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [accountPending, startAccountTransition] = useTransition();

  function set<K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setNotice(null);
  }

  function togglePaymentMethod(id: string) {
    setForm((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.map((m) =>
        m.id === id ? { ...m, status: m.status === "live" ? "planned" : "live" } : m
      ),
    }));
    setNotice(null);
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const payload: StoreSettings = {
        ...form,
        addressLines: addressText
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
      };
      const res = await saveStoreSettings(payload);
      if (res.ok && res.settings) {
        setForm(res.settings);
        setAddressText(res.settings.addressLines.join("\n"));
      }
      setNotice({ ok: res.ok, message: res.message });
    });
  }

  function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setAccountNotice(null);
    if (newPassword && newPassword !== confirmPassword) {
      setAccountNotice({ ok: false, message: "New password and confirmation do not match." });
      return;
    }

    startAccountTransition(async () => {
      const res = await updateAdminAccount({
        displayName,
        email: adminEmail,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setAccountNotice(res);
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    });
  }

  const whatsappIsOn = form.whatsappPhone.replace(/\D/g, "").length > 0;

  return (
    <div className="space-y-8">
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {notice && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-md border px-4 py-3 text-[0.875rem] ${
              notice.ok
                ? "border-success/35 bg-success/10 text-foreground"
                : "border-destructive/40 bg-destructive/5 text-destructive"
            }`}
          >
            {notice.ok ? (
              <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            )}
            {notice.message}
          </div>
        )}

        {/* ---------------- Store details ---------------- */}
        <AdminCard
          title="Store details"
          description="Your name and how customers reach you."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="shop-name" label="Shop name" hint="Shown at the top of pages and on orders.">
              <input
                id="shop-name"
                value={form.siteName}
                onChange={(e) => set("siteName", e.target.value)}
                className={INPUT}
                required
              />
            </Field>

            <Field
              id="shop-short"
              label="Short name"
              hint="Used where the full name will not fit."
            >
              <input
                id="shop-short"
                value={form.siteNameCompact}
                onChange={(e) => set("siteNameCompact", e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field id="shop-descriptor" label="What you sell" hint="Short line under your name.">
              <input
                id="shop-descriptor"
                value={form.descriptor}
                onChange={(e) => set("descriptor", e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field id="shop-tagline" label="Tagline" hint="One short brand line.">
              <input
                id="shop-tagline"
                value={form.tagline}
                onChange={(e) => set("tagline", e.target.value)}
                className={INPUT}
              />
            </Field>

            <div className="md:col-span-2">
              <Field
                id="shop-desc"
                label="Search & social preview description"
                hint="Shown when your link is shared on WhatsApp, Facebook, or Google."
              >
                <textarea
                  id="shop-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  className={TEXTAREA}
                />
              </Field>
            </div>

            <Field id="contact-email" label="Contact email" hint="Customer support email.">
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field id="support-hours" label="Support hours" hint="When customers can expect replies.">
              <input
                id="support-hours"
                value={form.supportHours}
                onChange={(e) => set("supportHours", e.target.value)}
                className={INPUT}
              />
            </Field>

            <div className="md:col-span-2">
              <Field
                id="shop-address"
                label="Shop address"
                hint="One line per row. Shown on Contact and Returns."
              >
                <textarea
                  id="shop-address"
                  rows={2}
                  value={addressText}
                  onChange={(e) => setAddressText(e.target.value)}
                  className={TEXTAREA}
                />
              </Field>
            </div>

            <Field id="shop-url" label="Website address">
              <input
                id="shop-url"
                value={form.url}
                onChange={(e) => set("url", e.target.value)}
                className={INPUT}
              />
            </Field>

            <div>
              <p className="text-[0.8125rem] font-medium">Currency</p>
              <p className="mt-1.5 text-[0.8125rem] text-muted-foreground">
                Pakistani Rupees, formatted as{" "}
                <span data-numeric className="font-medium text-foreground">
                  {formatPKR(1250)}
                </span>
                .
              </p>
            </div>
          </div>
        </AdminCard>

        {/* ---------------- Delivery & Returns ---------------- */}
        <AdminCard
          title="Delivery & returns"
          description="Live rules used automatically at checkout and manual order creation."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Field
              id="free-delivery"
              label="Free delivery threshold (Rs.)"
              hint="Orders at or above this amount ship free."
            >
              <input
                id="free-delivery"
                type="number"
                min={0}
                value={form.freeDeliveryThreshold}
                onChange={(e) => set("freeDeliveryThreshold", Number(e.target.value) || 0)}
                className={INPUT}
              />
            </Field>

            <Field
              id="delivery-fee"
              label="Standard delivery fee (Rs.)"
              hint="Charged on orders below the threshold above."
            >
              <input
                id="delivery-fee"
                type="number"
                min={0}
                value={form.standardDeliveryFee}
                onChange={(e) => set("standardDeliveryFee", Number(e.target.value) || 0)}
                className={INPUT}
              />
            </Field>

            <Field id="del-est" label="Standard delivery time">
              <input
                id="del-est"
                value={form.deliveryEstimate}
                onChange={(e) => set("deliveryEstimate", e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field id="del-remote" label="Remote areas delivery time">
              <input
                id="del-remote"
                value={form.deliveryEstimateRemote}
                onChange={(e) => set("deliveryEstimateRemote", e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field id="return-days" label="Return window (days)">
              <input
                id="return-days"
                type="number"
                min={0}
                max={90}
                value={form.returnWindowDays}
                onChange={(e) => set("returnWindowDays", Number(e.target.value) || 0)}
                className={INPUT}
              />
            </Field>

            <Field
              id="low-stock"
              label="Default low-stock alert level"
              hint="Products at or below this count are flagged in Dashboard & Stock."
            >
              <input
                id="low-stock"
                type="number"
                min={0}
                value={form.lowStockThreshold}
                onChange={(e) => set("lowStockThreshold", Number(e.target.value) || 0)}
                className={INPUT}
              />
            </Field>
          </div>

          <p className="mt-5 rounded-md border border-border bg-paper/60 p-4 text-[0.875rem] text-muted-foreground">
            <span className="font-medium text-foreground">Live rule:</span> customers pay{" "}
            <span data-numeric className="font-medium text-foreground">
              {formatPKR(form.standardDeliveryFee)}
            </span>{" "}
            for delivery, and <strong className="text-foreground">Free</strong> once their basket
            reaches{" "}
            <span data-numeric className="font-medium text-foreground">
              {formatPKR(form.freeDeliveryThreshold)}
            </span>
            . Returns are accepted for{" "}
            <span data-numeric className="font-medium text-foreground">
              {form.returnWindowDays} days
            </span>
            .
          </p>
        </AdminCard>

        {/* ---------------- WhatsApp ---------------- */}
        <AdminCard
          title="WhatsApp"
          description="Used for customer help buttons and direct order messages."
          actions={
            <span
              className={
                whatsappIsOn
                  ? "inline-flex items-center gap-1.5 rounded-md border border-sage-deep/40 bg-sage/20 px-2.5 py-1 text-[0.75rem] font-medium text-sage-deep"
                  : "inline-flex items-center gap-1.5 rounded-md border border-border bg-paper-sunk px-2.5 py-1 text-[0.75rem] font-medium text-muted-foreground"
              }
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              {whatsappIsOn ? "Connected" : "Off"}
            </span>
          }
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Field
              id="wa-phone"
              label="WhatsApp number (digits with country code)"
              hint="Example: 923355545892 (no + sign or spaces)."
            >
              <input
                id="wa-phone"
                value={form.whatsappPhone}
                onChange={(e) => set("whatsappPhone", e.target.value)}
                placeholder="923001234567"
                className={INPUT}
              />
            </Field>

            <Field
              id="wa-display"
              label="Number shown on screen"
              hint="Formatted nicely for customers to read."
            >
              <input
                id="wa-display"
                value={form.whatsappDisplayPhone}
                onChange={(e) => set("whatsappDisplayPhone", e.target.value)}
                placeholder="0300 1234567"
                className={INPUT}
              />
            </Field>

            <div className="md:col-span-2">
              <Field id="wa-msg" label="Pre-filled greeting message">
                <input
                  id="wa-msg"
                  value={form.whatsappDefaultMessage}
                  onChange={(e) => set("whatsappDefaultMessage", e.target.value)}
                  className={INPUT}
                />
              </Field>
            </div>
          </div>
        </AdminCard>

        {/* ---------------- Payment methods ---------------- */}
        <AdminCard
          title="Payment methods"
          description="Switch payment options on or off for your checkout."
        >
          <ul className="divide-y divide-border">
            {form.paymentMethods.map((m) => {
              const live = m.status === "live";
              return (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-[0.9375rem] font-medium">{m.label}</p>
                    <p className="text-[0.8125rem] text-muted-foreground">{m.blurb}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePaymentMethod(m.id)}
                    className={`inline-flex h-10 items-center gap-2 rounded-md border px-3.5 text-[0.8125rem] font-medium transition-colors ${
                      live
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-border bg-paper-sunk text-muted-foreground hover:bg-white"
                    }`}
                  >
                    {live ? (
                      <>
                        <CircleCheck className="size-4" aria-hidden="true" />
                        Live at checkout
                      </>
                    ) : (
                      <>
                        <Clock className="size-4" aria-hidden="true" />
                        Off (planned)
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </AdminCard>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending}
            className="btn-tactile inline-flex h-12 items-center gap-2 rounded-md bg-ink px-7 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase disabled:opacity-60"
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" />
                Save store settings
              </>
            )}
          </button>
        </div>
      </form>

      {/* ---------------- Admin account & password ---------------- */}
      <AdminCard
        title="Admin account & security"
        description="Update your owner display name, sign-in email, or password."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-paper px-2.5 py-1 text-[0.75rem] font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
            Protected by signed cookie
          </span>
        }
      >
        {account.usingDefaultPassword && (
          <div className="mb-5 flex items-start gap-3 rounded-md border border-mango-deep/40 bg-mango/10 p-4 text-[0.875rem]">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-mango-deep" aria-hidden="true" />
            <p className="text-muted-foreground">
              <strong className="text-foreground">You are still using the default password.</strong>{" "}
              Set a private password below to secure your store admin.
            </p>
          </div>
        )}

        {accountNotice && (
          <div
            role="status"
            className={`mb-5 flex items-center gap-2 rounded-md border px-4 py-3 text-[0.875rem] ${
              accountNotice.ok
                ? "border-success/35 bg-success/10 text-foreground"
                : "border-destructive/40 bg-destructive/5 text-destructive"
            }`}
          >
            {accountNotice.ok ? (
              <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            )}
            {accountNotice.message}
          </div>
        )}

        <form onSubmit={handleSaveAccount} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="adm-name" label="Owner name">
              <input
                id="adm-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={INPUT}
                required
              />
            </Field>
            <Field id="adm-email" label="Admin login email">
              <input
                id="adm-email"
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className={INPUT}
                required
              />
            </Field>
          </div>

          <div className="border-t border-border pt-5">
            <p className="mb-3 flex items-center gap-2 text-[0.8125rem] font-semibold">
              <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Change password (leave blank to keep current password)
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <Field id="adm-cur-pw" label="Current password">
                <input
                  id="adm-cur-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className={INPUT}
                />
              </Field>
              <Field id="adm-new-pw" label="New password">
                <input
                  id="adm-new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  className={INPUT}
                />
              </Field>
              <Field id="adm-conf-pw" label="Confirm new password">
                <input
                  id="adm-conf-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className={INPUT}
                />
              </Field>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={accountPending}
              className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-6 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase disabled:opacity-60"
            >
              {accountPending && <Loader2 className="size-4 animate-spin" />}
              Update admin account
            </button>
          </div>
        </form>
      </AdminCard>
    </div>
  );
}

const INPUT =
  "mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring";
const TEXTAREA =
  "mt-1.5 w-full rounded-md border border-input bg-white px-3 py-2.5 text-[0.9375rem] outline-none focus-visible:border-ring";

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-[0.8125rem] font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[0.75rem] text-muted-foreground">{hint}</p>}
    </div>
  );
}
