import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/shell";
import {
  CategoriesManager,
  type CategoryWithCounts,
} from "@/components/admin/categories-manager";
import { adminRepo as repo } from "@/lib/repositories";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function AdminCategoriesPage() {
  const [categories, live, notLive] = await Promise.all([
    repo.categories.list(),
    repo.products.list(),
    repo.products.list({ status: "draft" }),
  ]);

  const liveCount = new Map<string, number>();
  for (const p of live) liveCount.set(p.categoryId, (liveCount.get(p.categoryId) ?? 0) + 1);

  const draftCount = new Map<string, number>();
  for (const p of notLive) draftCount.set(p.categoryId, (draftCount.get(p.categoryId) ?? 0) + 1);

  const rows: CategoryWithCounts[] = categories.map((c) => ({
    ...c,
    liveCount: liveCount.get(c.id) ?? 0,
    draftCount: draftCount.get(c.id) ?? 0,
  }));

  return (
    <AdminPage
      title="Categories"
      description="Categories are the shelves of your shop. Add, rename, or organise them across the Little and Big sides."
    >
      <CategoriesManager categories={rows} />
    </AdminPage>
  );
}
