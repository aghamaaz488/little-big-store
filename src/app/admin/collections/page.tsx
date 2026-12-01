import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/shell";
import {
  CollectionsManager,
  type CollectionWithCount,
} from "@/components/admin/collections-manager";
import { adminRepo as repo } from "@/lib/repositories";

export const metadata: Metadata = {
  title: "Collections",
};

export default async function AdminCollectionsPage() {
  const [collections, live] = await Promise.all([
    repo.collections.list(),
    repo.products.list(),
  ]);

  const liveCount = new Map<string, number>();
  for (const p of live) {
    for (const id of p.collectionIds) {
      liveCount.set(id, (liveCount.get(id) ?? 0) + 1);
    }
  }

  const rows: CollectionWithCount[] = collections.map((c) => ({
    ...c,
    liveCount: liveCount.get(c.id) ?? 0,
  }));

  return (
    <AdminPage
      title="Collections"
      description="Create and manage curated groups like Back to School, Bundles, or Seasonal Gifts. Every collection gets its own live page."
    >
      <CollectionsManager collections={rows} />
    </AdminPage>
  );
}
