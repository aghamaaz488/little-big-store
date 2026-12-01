"use client";

import { Download } from "lucide-react";
import type { Order } from "@/lib/domain/types";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/format";

function csvCell(value: string | number | undefined): string {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function OrdersExportButton({ orders }: { orders: Order[] }) {
  function download() {
    const headers = [
      "Order Number",
      "Date",
      "Customer",
      "Phone",
      "City",
      "Province",
      "Address",
      "Items",
      "Subtotal (PKR)",
      "Delivery (PKR)",
      "Discount (PKR)",
      "Total (PKR)",
      "Payment Method",
      "Payment Status",
      "Order Status",
      "Internal Notes",
    ];

    const rows = orders.map((o) => [
      o.orderNumber,
      o.createdAt,
      o.customer.fullName,
      o.customer.phone,
      o.customer.city,
      o.customer.province,
      o.customer.address,
      o.items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(" | "),
      o.subtotal,
      o.deliveryFee,
      o.discount,
      o.total,
      PAYMENT_METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod,
      PAYMENT_STATUS_LABEL[o.paymentStatus] ?? o.paymentStatus,
      ORDER_STATUS_LABEL[o.status] ?? o.status,
      o.internalNotes ?? "",
    ]);

    const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={orders.length === 0}
      className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-white px-4 text-[0.875rem] font-medium transition-colors hover:bg-paper-sunk disabled:opacity-45"
    >
      <Download className="size-4" aria-hidden="true" />
      Export CSV
    </button>
  );
}
