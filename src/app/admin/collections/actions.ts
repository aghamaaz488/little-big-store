"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";
import { slugify } from "@/lib/format";
import type { Collection } from "@/lib/domain/types";

export type CollectionActionResult =
  | { ok: true; message: string; collection?: Collection }
  | { ok: false; message: string };

export async function saveCollection(input: {
  id?: string;
  name: string;
  slug?: string;
  headline: string;
  description: string;
  world: Collection["world"];
  featured: boolean;
}): Promise<CollectionActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const name = String(input.name ?? "").trim();
  if (name.length < 2) {
    return { ok: false, message: "Enter a collection name (at least 2 characters)." };
  }

  const slug = slugify(input.slug?.trim() || name);
  if (!slug) {
    return { ok: false, message: "Enter a valid name or URL slug." };
  }

  const existing = await repo.collections.list();
  const duplicate = existing.find((c) => c.slug === slug && c.id !== input.id);
  if (duplicate) {
    return {
      ok: false,
      message: `Another collection already uses the link "/shop/${slug}". Choose a different slug.`,
    };
  }

  const world: Collection["world"] =
    input.world === "little" || input.world === "big" ? input.world : "both";

  const collection: Collection = {
    id: input.id?.trim() || `col-${slug}-${crypto.randomBytes(2).toString("hex")}`,
    name,
    slug,
    headline: String(input.headline ?? "").trim() || name,
    description: String(input.description ?? "").trim(),
    world,
    featured: Boolean(input.featured),
  };

  await repo.collections.save(collection);

  revalidatePath("/admin/collections");
  revalidatePath("/admin/products");
  revalidatePath("/admin/products/new");
  revalidatePath(`/shop/${slug}`);
  revalidatePath("/shop");
  revalidatePath("/");

  return {
    ok: true,
    collection,
    message: input.id ? `Updated “${name}”.` : `Created collection “${name}”.`,
  };
}

export async function toggleCollectionFeatured(
  id: string,
  featured: boolean
): Promise<CollectionActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const list = await repo.collections.list();
  const target = list.find((c) => c.id === id);
  if (!target) return { ok: false, message: "Collection not found." };

  await repo.collections.save({ ...target, featured });

  revalidatePath("/admin/collections");
  revalidatePath("/shop");
  revalidatePath("/");

  return {
    ok: true,
    message: featured
      ? `“${target.name}” is now marked to be shown first.`
      : `“${target.name}” is no longer shown first.`,
  };
}

export async function deleteCollection(id: string): Promise<CollectionActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  if (!id) return { ok: false, message: "Missing collection ID." };

  await repo.collections.delete(id);

  revalidatePath("/admin/collections");
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/");

  return { ok: true, message: "Collection removed." };
}
