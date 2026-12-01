import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/shell";
import { DiscountDialog } from "@/components/admin/discount-dialog";
import { DiscountsTable } from "@/components/admin/discounts-table";
import { adminRepo as repo } from "@/lib/repositories";

export const metadata: Metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const discounts = await repo.discounts.list();

  return (
    <AdminPage
      title="Discounts"
      description="Create, pause, edit or remove promo codes. Active codes work immediately in your customer checkout."
      actions={discounts.length > 0 ? <DiscountDialog /> : undefined}
    >
      <DiscountsTable discounts={discounts} />
    </AdminPage>
  );
}
