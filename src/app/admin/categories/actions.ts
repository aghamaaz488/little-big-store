"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";
import { slugify } from "@/lib/format";
import type { Category, World } from "@/lib/domain/types";

export type CategoryActionResult =
  | { ok: true; message: string; category?: Category }
  | { ok: false; message: string };

export async function saveCategory(input: {
  id?: string;
  name: string;
  slug?: string;
  world: World;
  blurb?: string;
}): Promise<CategoryActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const name = String(input.name ?? "").trim();
  if (name.length < 2) {
    return { ok: false, message: "Enter a category name (at least 2 characters)." };
  }

  const world: World = input.world === "little" ? "little" : "big";
  const slug = slugify(input.slug?.trim() || name);
  if (!slug) {
    return { ok: false, message: "Enter a valid name or URL slug." };
  }

  const existing = await repo.categories.list();
  const duplicate = existing.find((c) => c.slug === slug && c.id !== input.id);
  if (duplicate) {
    return {
      ok: false,
      message: `Another category already uses the link "${slug}". Choose a different name or link.`,
    };
  }

  const category: Category = {
    id: input.id?.trim() || `cat-${slug}-${crypto.randomBytes(2).toString("hex")}`,
    name,
    slug,
    world,
    blurb: input.blurb?.trim() || undefined,
  };

  await repo.categories.save(category);

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/admin/products/new");
  revalidatePath("/shop");
  revalidatePath("/");

  return {
    ok: true,
    category,
    message: input.id ? `Updated “${name}”.` : `Added category “${name}”.`,
  };
}

export async function deleteCategory(id: string): Promise<CategoryActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  if (!id) return { ok: false, message: "Missing category ID." };

  const [published, drafts] = await Promise.all([
    repo.products.list({ status: "published" }),
    repo.products.list({ status: "draft" }),
  ]);
  const inUse = [...published, ...drafts].filter((p) => p.categoryId === id).length;
  if (inUse > 0) {
    return {
      ok: false,
      message: `This category still has ${inUse} ${inUse === 1 ? "product" : "products"} in it. Move those products to another category first.`,
    };
  }

  await repo.categories.delete(id);

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/");

  return { ok: true, message: "Category removed." };
}
