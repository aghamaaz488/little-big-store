"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";
import type { Discount } from "@/lib/domain/types";

export type DiscountActionResult =
  | { ok: true; message: string; discount?: Discount }
  | { ok: false; message: string };

export async function saveDiscount(input: {
  id?: string;
  code: string;
  type: Discount["type"];
  value: number;
  minSubtotal?: number;
  active?: boolean;
  expiresAt?: string;
}): Promise<DiscountActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const code = String(input.code ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) {
    return {
      ok: false,
      message: "Code must be 3–20 capital letters or numbers (no spaces).",
    };
  }

  const type: Discount["type"] =
    input.type === "percent" || input.type === "fixed" || input.type === "free_delivery"
      ? input.type
      : "percent";

  let value = Math.round(Number(input.value) || 0);
  if (type === "free_delivery") {
    value = 0;
  } else if (type === "percent") {
    if (value < 1 || value > 90) {
      return { ok: false, message: "Percent off must be between 1 and 90." };
    }
  } else if (value <= 0) {
    return { ok: false, message: "Fixed amount off must be greater than zero." };
  }

  const minSubtotal =
    typeof input.minSubtotal === "number" && Number.isFinite(input.minSubtotal) && input.minSubtotal > 0
      ? Math.round(input.minSubtotal)
      : undefined;

  const existing = await repo.discounts.list();
  const duplicate = existing.find(
    (d) => d.code.toUpperCase() === code && d.id !== input.id
  );
  if (duplicate) {
    return {
      ok: false,
      message: `A discount code called "${code}" already exists.`,
    };
  }

  const previous = input.id ? existing.find((d) => d.id === input.id) : undefined;
  let expiresAt: string | undefined;
  if (input.expiresAt?.trim()) {
    const parsed = new Date(input.expiresAt.trim());
    if (!Number.isNaN(parsed.getTime())) {
      expiresAt = parsed.toISOString();
    }
  }

  const discount: Discount = {
    id: input.id?.trim() || `disc-${crypto.randomBytes(4).toString("hex")}`,
    code,
    type,
    value,
    minSubtotal,
    active: input.active ?? previous?.active ?? true,
    usageCount: previous?.usageCount ?? 0,
    expiresAt,
  };

  await repo.discounts.save(discount);

  revalidatePath("/admin/discounts");
  revalidatePath("/checkout");

  return {
    ok: true,
    discount,
    message: input.id
      ? `Updated discount code “${code}”.`
      : `Discount code “${code}” is now live at checkout.`,
  };
}

export async function toggleDiscount(
  id: string,
  active: boolean
): Promise<DiscountActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const list = await repo.discounts.list();
  const target = list.find((d) => d.id === id);
  if (!target) return { ok: false, message: "Discount code not found." };

  await repo.discounts.toggle(id, active);

  revalidatePath("/admin/discounts");
  revalidatePath("/checkout");

  return {
    ok: true,
    message: active
      ? `“${target.code}” is now active.`
      : `“${target.code}” has been turned off.`,
  };
}

export async function deleteDiscount(id: string): Promise<DiscountActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  await repo.discounts.delete(id);

  revalidatePath("/admin/discounts");
  revalidatePath("/checkout");

  return { ok: true, message: "Discount code deleted." };
}
