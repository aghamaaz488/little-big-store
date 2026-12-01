import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminPage } from "@/components/admin/shell";
import { ProductWizard } from "@/components/admin/product-wizard";
import { adminRepo as repo } from "@/lib/repositories";

export const metadata: Metadata = {
  title: "Add a product",
};

export default async function NewProductPage() {
  const [categories, collections] = await Promise.all([
    repo.categories.list(),
    repo.collections.list(),
  ]);

  return (
    <AdminPage
      title="Add a product"
      description="Eight short steps. You can go back at any point, and nothing is published until you say so."
      actions={
        <Link
          href="/admin/products"
          className="inline-flex h-11 items-center gap-2 rounded-md border border-input px-4 text-[0.875rem] font-medium hover:bg-paper-sunk"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to products
        </Link>
      }
    >
      <ProductWizard categories={categories} collections={collections} />
    </AdminPage>
  );
}
