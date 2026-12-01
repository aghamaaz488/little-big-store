"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_OPTIONS,
  updateAdminAccountCredentials,
} from "@/lib/services/local-auth";
import type { StoreSettings } from "@/lib/domain/types";

export type SettingsActionResult =
  | { ok: true; message: string; settings?: StoreSettings }
  | { ok: false; message: string };

export async function saveStoreSettings(
  input: StoreSettings
): Promise<SettingsActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const siteName = String(input.siteName ?? "").trim();
  if (!siteName) {
    return { ok: false, message: "Enter your shop name before saving." };
  }

  const freeDeliveryThreshold = Math.max(
    0,
    Math.round(Number(input.freeDeliveryThreshold) || 0)
  );
  const standardDeliveryFee = Math.max(
    0,
    Math.round(Number(input.standardDeliveryFee) || 0)
  );
  const returnWindowDays = Math.max(
    0,
    Math.min(90, Math.round(Number(input.returnWindowDays) || 7))
  );
  const lowStockThreshold = Math.max(
    0,
    Math.min(1000, Math.round(Number(input.lowStockThreshold) || 5))
  );

  const next: StoreSettings = {
    siteName,
    siteNameCompact: String(input.siteNameCompact ?? "").trim() || siteName,
    descriptor: String(input.descriptor ?? "").trim(),
    tagline: String(input.tagline ?? "").trim(),
    description: String(input.description ?? "").trim(),
    url: String(input.url ?? "").trim(),
    email: String(input.email ?? "").trim(),
    supportHours: String(input.supportHours ?? "").trim(),
    addressLines: Array.isArray(input.addressLines)
      ? input.addressLines.map((l) => String(l).trim()).filter(Boolean)
      : [],
    whatsappPhone: String(input.whatsappPhone ?? "").replace(/\D/g, ""),
    whatsappDisplayPhone: String(input.whatsappDisplayPhone ?? "").trim(),
    whatsappDefaultMessage: String(input.whatsappDefaultMessage ?? "").trim(),
    freeDeliveryThreshold,
    standardDeliveryFee,
    deliveryEstimate: String(input.deliveryEstimate ?? "").trim() || "2–4 working days",
    deliveryEstimateRemote:
      String(input.deliveryEstimateRemote ?? "").trim() || "4–7 working days",
    returnWindowDays,
    lowStockThreshold,
    paymentMethods: Array.isArray(input.paymentMethods)
      ? input.paymentMethods.map((m) => ({
          id: String(m.id),
          label: String(m.label),
          blurb: String(m.blurb),
          status: m.status === "live" ? "live" : "planned",
        }))
      : [],
  };

  const saved = await repo.settings.save(next);

  revalidatePath("/admin/settings");
  revalidatePath("/admin/orders");
  revalidatePath("/checkout");
  revalidatePath("/");

  return {
    ok: true,
    settings: saved,
    message: "Store settings saved permanently.",
  };
}

export async function updateAdminAccount(input: {
  displayName: string;
  email: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<{ ok: boolean; message: string }> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const result = updateAdminAccountCredentials(input);
  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  // Refresh the signed session cookie immediately so the owner stays signed in
  // with their updated email / display name.
  const jar = await cookies();
  jar.set(ADMIN_COOKIE_NAME, result.token, ADMIN_COOKIE_OPTIONS);

  revalidatePath("/admin");
  revalidatePath("/admin/settings");

  return {
    ok: true,
    message: input.newPassword?.trim()
      ? "Admin account and password updated."
      : "Admin account details updated.",
  };
}
