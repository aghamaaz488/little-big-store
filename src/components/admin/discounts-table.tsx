"use client";

import { useState, useTransition } from "react";
import { Check, Pencil, Power, Ticket, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AdminCard, EmptyState } from "@/components/admin/shell";
import { DiscountDialog } from "@/components/admin/discount-dialog";
import { deleteDiscount, toggleDiscount } from "@/app/admin/discounts/actions";
import { formatAmount, formatDate, formatPKR } from "@/lib/format";
import type { Discount } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const TYPE_LABEL: Record<Discount["type"], string> = {
  percent: "Percent off",
  fixed: "Fixed amount off",
  free_delivery: "Free delivery",
};

function amountLabel(d: Discount): string {
  if (d.type === "percent") return `${d.value}%`;
  if (d.type === "fixed") return formatPKR(d.value);
  return "No delivery charge";
}

const hasEnded = (d: Discount) =>
  d.expiresAt ? new Date(d.expiresAt).getTime() < Date.now() : false;

function endsLabel(d: Discount): string {
  if (!d.expiresAt) return "No end date";
  return `${hasEnded(d) ? "Ended" : "Ends"} ${formatDate(d.expiresAt)}`;
}

function stateOf(d: Discount): { label: string; working: boolean } {
  if (!d.active) return { label: "Turned off", working: false };
  if (hasEnded(d)) return { label: "Finished", working: false };
  return { label: "Working now", working: true };
}

export function DiscountsTable({ discounts }: { discounts: Discount[] }) {
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Discount | null>(null);
  const [pending, startTransition] = useTransition();

  const working = discounts.filter((d) => stateOf(d).working).length;

  function onToggle(d: Discount) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await toggleDiscount(d.id, !d.active);
      if (res.ok) setNotice(res.message);
      else setError(res.message);
    });
  }

  function onDelete() {
    if (!deleting) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deleteDiscount(deleting.id);
      if (res.ok) {
        setDeleting(null);
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    });
  }

  if (discounts.length === 0) {
    return (
      <EmptyState
        icon={Ticket}
        title="No discount codes yet"
        body="A code is a short word a customer types at checkout — like CARRY10 for 10% off. Create one when you want to run an offer."
        action={<DiscountDialog onSaved={(m) => setNotice(m)} />}
      />
    );
  }

  return (
    <>
      {notice && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-[0.875rem]"
        >
          <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-[0.875rem] text-destructive"
        >
          {error}
        </div>
      )}

      <AdminCard
        title={`${discounts.length} ${discounts.length === 1 ? "code" : "codes"}`}
        description={`${working} working right now at checkout.`}
      >
        {/* desktop */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[54rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <Heading label="Code" />
                <Heading label="What it does" />
                <Heading label="How much" />
                <Heading label="Smallest order" />
                <Heading label="Used" align="right" />
                <Heading label="Ends" />
                <Heading label="Status" />
                <Heading label="Actions" align="right" />
              </tr>
            </thead>
            <tbody>
              {discounts.map((d) => {
                const state = stateOf(d);
                return (
                  <tr key={d.id} className="border-b border-border last:border-b-0">
                    <td className="py-3.5 pr-4">
                      <span className="font-mono text-[0.9375rem] font-medium tracking-[0.08em]">
                        {d.code}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-[0.875rem]">{TYPE_LABEL[d.type]}</td>
                    <td data-numeric className="py-3.5 pr-4 text-[0.875rem] font-medium whitespace-nowrap">
                      {amountLabel(d)}
                    </td>
                    <td data-numeric className="py-3.5 pr-4 text-[0.875rem]">
                      {d.minSubtotal ? formatPKR(d.minSubtotal) : "Any order"}
                    </td>
                    <td data-numeric className="py-3.5 pr-4 text-right text-[0.875rem]">
                      {formatAmount(d.usageCount)}
                    </td>
                    <td className="py-3.5 pr-4 text-[0.875rem] text-muted-foreground whitespace-nowrap">
                      {endsLabel(d)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[0.75rem] font-medium whitespace-nowrap",
                          state.working
                            ? "border-success/30 bg-success/10 text-success"
                            : "border-border bg-paper-sunk text-muted-foreground"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            state.working ? "bg-success" : "bg-muted-foreground"
                          )}
                        />
                        {state.label}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => onToggle(d)}
                          title={d.active ? "Turn off code" : "Turn on code"}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-white px-2.5 text-[0.8125rem] font-medium hover:bg-paper-sunk disabled:opacity-50"
                        >
                          <Power className="size-3.5" aria-hidden="true" />
                          {d.active ? "Pause" : "Enable"}
                        </button>
                        <DiscountDialog
                          initial={d}
                          onSaved={(m) => setNotice(m)}
                          trigger={
                            <button
                              type="button"
                              aria-label={`Edit ${d.code}`}
                              className="grid size-9 place-items-center rounded-md border border-border bg-white hover:bg-paper-sunk"
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                            </button>
                          }
                        />
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => setDeleting(d)}
                          aria-label={`Delete ${d.code}`}
                          className="grid size-9 place-items-center rounded-md border border-border bg-white text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* mobile */}
        <ul className="divide-y divide-border md:hidden">
          {discounts.map((d) => {
            const state = stateOf(d);
            return (
              <li key={d.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[1rem] font-medium tracking-[0.08em]">
                      {d.code}
                    </p>
                    <p className="mt-1 text-[0.875rem] text-muted-foreground">
                      {TYPE_LABEL[d.type]} ·{" "}
                      <span data-numeric className="font-medium text-foreground">
                        {amountLabel(d)}
                      </span>
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-md border px-2 py-0.5 text-[0.75rem]",
                      state.working
                        ? "border-success/30 bg-success/10 text-success"
                        : "border-border bg-paper-sunk text-muted-foreground"
                    )}
                  >
                    {state.label}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-[0.8125rem]">
                  <div>
                    <dt className="text-muted-foreground">Smallest order</dt>
                    <dd data-numeric>{d.minSubtotal ? formatPKR(d.minSubtotal) : "Any order"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Times used</dt>
                    <dd data-numeric>{formatAmount(d.usageCount)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Ends</dt>
                    <dd>{endsLabel(d)}</dd>
                  </div>
                </dl>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onToggle(d)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-white text-[0.8125rem] font-medium hover:bg-paper-sunk"
                  >
                    <Power className="size-3.5" aria-hidden="true" />
                    {d.active ? "Turn off" : "Turn on"}
                  </button>
                  <DiscountDialog
                    initial={d}
                    onSaved={(m) => setNotice(m)}
                    trigger={
                      <button
                        type="button"
                        className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-white px-3 text-[0.8125rem] font-medium hover:bg-paper-sunk"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setDeleting(d)}
                    aria-label={`Delete ${d.code}`}
                    className="grid size-10 place-items-center rounded-md border border-border text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </AdminCard>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="normal-case tracking-normal">
              Delete code “{deleting?.code}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Customers will no longer be able to use this code at checkout. Past orders that
              used it keep their recorded discount.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending} className="h-11 normal-case">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                onDelete();
              }}
              className="h-11 bg-destructive text-white normal-case hover:bg-destructive/90"
            >
              {pending ? "Deleting…" : "Delete code"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Heading({ label, align = "left" }: { label: string; align?: "left" | "right" }) {
  return (
    <th
      scope="col"
      className={cn(
        "py-2.5 text-[0.75rem] font-semibold tracking-[0.08em] text-muted-foreground uppercase",
        align === "right" ? "text-right" : "pr-4"
      )}
    >
      {label}
    </th>
  );
}
