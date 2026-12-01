"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createManualOrder } from "@/app/admin/orders/actions";
import { formatPKR } from "@/lib/format";
import { MAJOR_CITIES, PROVINCES } from "@/lib/site";
import type { PaymentStatus } from "@/lib/domain/types";

export interface OrderableProduct {
  id: string;
  name: string;
  price: number;
  variants: Array<{ id: string; colorName: string; stock: number; priceOverride?: number }>;
}

interface LineDraft {
  key: string;
  productId: string;
  variantId: string;
  quantity: number;
}

export function ManualOrderDialog({
  products,
  freeDeliveryThreshold,
  standardDeliveryFee,
}: {
  products: OrderableProduct[];
  freeDeliveryThreshold: number;
  standardDeliveryFee: number;
}) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Rawalpindi");
  const [province, setProvince] = useState<string>("Punjab");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("cod_pending");
  const [discountCode, setDiscountCode] = useState("");
  const [notes, setNotes] = useState("");

  const firstProduct = products[0];
  const [lines, setLines] = useState<LineDraft[]>(() =>
    firstProduct && firstProduct.variants[0]
      ? [
          {
            key: "line-1",
            productId: firstProduct.id,
            variantId: firstProduct.variants[0].id,
            quantity: 1,
          },
        ]
      : []
  );

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function addLine() {
    if (!firstProduct || !firstProduct.variants[0]) return;
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        productId: firstProduct.id,
        variantId: firstProduct.variants[0].id,
        quantity: 1,
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, ...patch };
        if (patch.productId && patch.productId !== l.productId) {
          const prod = products.find((p) => p.id === patch.productId);
          next.variantId = prod?.variants[0]?.id ?? "";
        }
        return next;
      })
    );
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  const subtotal = lines.reduce((sum, line) => {
    const prod = products.find((p) => p.id === line.productId);
    const variant = prod?.variants.find((v) => v.id === line.variantId);
    const unit = variant?.priceOverride ?? prod?.price ?? 0;
    return sum + unit * line.quantity;
  }, 0);
  const delivery = subtotal >= freeDeliveryThreshold || subtotal === 0 ? 0 : standardDeliveryFee;
  const total = subtotal + delivery;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createManualOrder({
        fullName,
        phone,
        email,
        address,
        city,
        province,
        paymentMethod,
        paymentStatus,
        discountCode,
        notes,
        items: lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          quantity: l.quantity,
        })),
      });

      if (res.ok) {
        setOpen(false);
        setFullName("");
        setPhone("");
        setEmail("");
        setAddress("");
        setDiscountCode("");
        setNotes("");
      } else {
        setError(res.message);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase"
        >
          <Plus className="size-4" aria-hidden="true" />
          New order
        </button>
      </DialogTrigger>

      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100svh-2rem)] gap-0 overflow-y-auto rounded-lg border border-border bg-white p-0 sm:max-w-[38rem]"
      >
        <DialogHeader className="border-b border-border p-5 pr-14 text-left">
          <DialogTitle className="font-display text-[1.25rem] font-semibold normal-case">
            Create a manual order
          </DialogTitle>
          <DialogDescription className="text-[0.875rem]">
            Log a WhatsApp, phone, or walk-in order. Stock is automatically deducted.
          </DialogDescription>
        </DialogHeader>
        <DialogClose
          aria-label="Close"
          className="absolute top-4 right-4 grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-paper-sunk"
        >
          <X className="size-4" />
        </DialogClose>

        <form onSubmit={submit} className="space-y-5 p-5">
          {/* Items */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[0.8125rem] font-semibold">Items</span>
              <button
                type="button"
                onClick={addLine}
                className="inline-flex h-8 items-center gap-1 rounded border border-border px-2.5 text-[0.75rem] font-medium hover:bg-paper-sunk"
              >
                <Plus className="size-3.5" />
                Add item
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {lines.map((line) => {
                const prod = products.find((p) => p.id === line.productId);
                return (
                  <div
                    key={line.key}
                    className="grid grid-cols-1 gap-2 rounded-md border border-border bg-paper/50 p-2.5 sm:grid-cols-[1fr_9rem_4.5rem_auto]"
                  >
                    <select
                      aria-label="Product"
                      value={line.productId}
                      onChange={(e) => updateLine(line.key, { productId: e.target.value })}
                      className="h-10 rounded border border-input bg-white px-2 text-[0.8125rem]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatPKR(p.price)})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Colour"
                      value={line.variantId}
                      onChange={(e) => updateLine(line.key, { variantId: e.target.value })}
                      className="h-10 rounded border border-input bg-white px-2 text-[0.8125rem]"
                    >
                      {(prod?.variants ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.colorName} ({v.stock} left)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      aria-label="Quantity"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(line.key, {
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-10 rounded border border-input bg-white px-2 text-center text-[0.8125rem]"
                    />
                    <button
                      type="button"
                      disabled={lines.length <= 1}
                      onClick={() => removeLine(line.key)}
                      aria-label="Remove item"
                      className="grid size-10 place-items-center rounded border border-border bg-white text-muted-foreground hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mo-name" className="text-[0.8125rem] font-medium">
                Customer name *
              </label>
              <input
                id="mo-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Khan"
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
              />
            </div>
            <div>
              <label htmlFor="mo-phone" className="text-[0.8125rem] font-medium">
                Phone *
              </label>
              <input
                id="mo-phone"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300 1234567"
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="mo-addr" className="text-[0.8125rem] font-medium">
                Delivery address *
              </label>
              <input
                id="mo-addr"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House 14, Street 6, Satellite Town"
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
              />
            </div>
            <div>
              <label htmlFor="mo-city" className="text-[0.8125rem] font-medium">
                City *
              </label>
              <input
                id="mo-city"
                list="mo-cities"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
              />
              <datalist id="mo-cities">
                {MAJOR_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="mo-prov" className="text-[0.8125rem] font-medium">
                Province *
              </label>
              <select
                id="mo-prov"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment + code */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="mo-pay" className="text-[0.8125rem] font-medium">
                Payment method
              </label>
              <select
                id="mo-pay"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-2.5 text-[0.875rem]"
              >
                <option value="cod">Cash on Delivery</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">Easypaisa</option>
              </select>
            </div>
            <div>
              <label htmlFor="mo-pstat" className="text-[0.8125rem] font-medium">
                Payment status
              </label>
              <select
                id="mo-pstat"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-2.5 text-[0.875rem]"
              >
                <option value="cod_pending">COD Pending</option>
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            <div>
              <label htmlFor="mo-code" className="text-[0.8125rem] font-medium">
                Discount code
              </label>
              <input
                id="mo-code"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="Optional"
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 font-mono text-[0.875rem]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mo-notes" className="text-[0.8125rem] font-medium">
              Internal note (optional)
            </label>
            <input
              id="mo-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ordered via WhatsApp…"
              className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-[0.875rem]"
            />
          </div>

          {/* Summary */}
          <div className="rounded-md border border-border bg-paper p-3 text-[0.875rem]">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span data-numeric>{formatPKR(subtotal)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Estimated delivery</span>
              <span data-numeric>{delivery === 0 ? "Free" : formatPKR(delivery)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
              <span>Estimated total</span>
              <span data-numeric>{formatPKR(total)}</span>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[0.8125rem] text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <DialogClose className="h-11 rounded-md border border-border px-4 text-[0.875rem] hover:bg-paper-sunk">
              Cancel
            </DialogClose>
            <button
              type="submit"
              disabled={pending}
              className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase disabled:opacity-60"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Create order
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
