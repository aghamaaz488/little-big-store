"use server";

import { revalidatePath } from "next/cache";
import type { Order, OrderItem, OrderStatus, PaymentStatus } from "@/lib/domain/types";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, normalizePkPhone } from "@/lib/format";
import { PROVINCES } from "@/lib/site";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";

export type OrderActionResult = { ok: boolean; message: string; orderNumber?: string };

const KNOWN_STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[];
const KNOWN_PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "cod_pending", "paid", "refunded"];
const NOTE_MAX_CHARACTERS = 1000;

export async function updateOrderStatus(
  orderNumber: string,
  status: OrderStatus
): Promise<OrderActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const number = String(orderNumber ?? "").trim();

  if (!KNOWN_STATUSES.includes(status)) {
    return {
      ok: false,
      message: "That is not a stage we use. Please pick one from the list.",
    };
  }

  const order = await repo.orders.getByNumber(number);
  if (!order) {
    return {
      ok: false,
      message: `We could not find order ${number}. Refresh the page and try again.`,
    };
  }

  await repo.orders.updateStatus(number, status);
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/customers");

  return {
    ok: true,
    message: `Order ${number} is now “${ORDER_STATUS_LABEL[status]}”.`,
  };
}

export async function updatePaymentStatus(
  orderNumber: string,
  paymentStatus: PaymentStatus
): Promise<OrderActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const number = String(orderNumber ?? "").trim();
  if (!KNOWN_PAYMENT_STATUSES.includes(paymentStatus)) {
    return { ok: false, message: "Invalid payment status." };
  }

  const order = await repo.orders.getByNumber(number);
  if (!order) {
    return { ok: false, message: `Order ${number} could not be found.` };
  }

  await repo.orders.updatePaymentStatus(number, paymentStatus);
  revalidatePath("/admin");
  revalidatePath("/admin/orders");

  return {
    ok: true,
    message: `Payment for ${number} marked as “${PAYMENT_STATUS_LABEL[paymentStatus]}”.`,
  };
}

export async function saveInternalNote(
  orderNumber: string,
  note: string
): Promise<OrderActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const number = String(orderNumber ?? "").trim();
  const order = await repo.orders.getByNumber(number);
  if (!order) {
    return {
      ok: false,
      message: `We could not find order ${number}. Refresh the page and try again.`,
    };
  }

  const cleaned = String(note ?? "").trim().slice(0, NOTE_MAX_CHARACTERS);
  await repo.orders.updateInternalNotes(number, cleaned);
  revalidatePath("/admin/orders");

  return {
    ok: true,
    message: cleaned
      ? `Note saved on order ${number}.`
      : `Note cleared on order ${number}.`,
  };
}

export interface ManualOrderInput {
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  province: string;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  notes?: string;
  discountCode?: string;
  items: Array<{ productId: string; variantId: string; quantity: number }>;
}

export async function createManualOrder(
  input: ManualOrderInput
): Promise<OrderActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const fullName = String(input.fullName ?? "").trim();
  const phone = normalizePkPhone(String(input.phone ?? ""));
  const address = String(input.address ?? "").trim();
  const city = String(input.city ?? "").trim();
  const province = String(input.province ?? "").trim();

  if (fullName.length < 2) return { ok: false, message: "Enter the customer's full name." };
  if (phone.replace(/\D/g, "").length < 10)
    return { ok: false, message: "Enter a valid phone number." };
  if (address.length < 5) return { ok: false, message: "Enter a delivery address." };
  if (city.length < 2) return { ok: false, message: "Enter the city." };
  if (!PROVINCES.includes(province as (typeof PROVINCES)[number])) {
    return { ok: false, message: "Choose a province." };
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, message: "Add at least one item to the order." };
  }

  const settings = await repo.settings.get();
  const items: OrderItem[] = [];

  for (const line of input.items) {
    const product = await repo.products.getById(line.productId);
    if (!product) return { ok: false, message: "One of the selected products no longer exists." };
    const variant = product.variants.find((v) => v.id === line.variantId) ?? product.variants[0];
    if (!variant) return { ok: false, message: `${product.name} has no colour variants.` };

    const qty = Math.max(1, Math.round(Number(line.quantity) || 1));
    const unitPrice = variant.priceOverride ?? product.price;

    items.push({
      productId: product.id,
      productName: product.name,
      variantLabel: variant.colorName,
      sku: variant.sku,
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
      imageSrc:
        product.images.find((i) => i.colorName === variant.colorName)?.src ??
        product.images[0]?.src,
    });
  }

  const subtotal = items.reduce((n, i) => n + i.lineTotal, 0);
  let discount = 0;
  let freeDelivery = subtotal >= settings.freeDeliveryThreshold;
  let appliedCode: string | undefined;

  if (input.discountCode?.trim()) {
    const rule = await repo.discounts.getByCode(input.discountCode.trim());
    if (rule && (!rule.minSubtotal || subtotal >= rule.minSubtotal)) {
      if (rule.type === "percent") discount = Math.round((subtotal * rule.value) / 100);
      else if (rule.type === "fixed") discount = Math.min(subtotal, rule.value);
      else freeDelivery = true;
      appliedCode = rule.code;
    }
  }

  const deliveryFee = freeDelivery ? 0 : settings.standardDeliveryFee;

  const order: Order = {
    id: `o-${Date.now()}`,
    orderNumber: "",
    createdAt: new Date().toISOString(),
    customer: {
      fullName,
      phone,
      email: input.email?.trim() || undefined,
      address,
      city,
      province,
    },
    items,
    subtotal,
    deliveryFee,
    discount,
    discountCode: appliedCode,
    total: Math.max(0, subtotal - discount + deliveryFee),
    paymentMethod: input.paymentMethod || "cod",
    paymentStatus: KNOWN_PAYMENT_STATUSES.includes(input.paymentStatus)
      ? input.paymentStatus
      : "cod_pending",
    status: "confirmed",
    internalNotes: input.notes?.trim() || "Created manually in Store Admin",
    isDemo: false,
  };

  const created = await repo.orders.create(order);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/customers");
  revalidatePath("/admin/inventory");

  return {
    ok: true,
    orderNumber: created.orderNumber,
    message: `Order ${created.orderNumber} created.`,
  };
}

export async function deleteOrder(orderNumber: string): Promise<OrderActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const number = String(orderNumber ?? "").trim();
  const order = await repo.orders.getByNumber(number);
  if (!order) return { ok: false, message: `Order ${number} was already removed.` };

  await repo.orders.delete(number);

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/customers");

  return { ok: true, message: `Order ${number} deleted.` };
}
