"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { adminRepo as repo } from "@/lib/repositories";
import { requireAdmin } from "@/lib/services/require-admin";
import { slugify } from "@/lib/format";
import type {
  Product,
  ProductFeature,
  ProductImage,
  ProductKind,
  ProductSpecs,
  ProductStatus,
  ProductVariant,
  World,
} from "@/lib/domain/types";
import type { AudienceId } from "@/lib/domain/audience";

const ALLOWED_STATUSES: ProductStatus[] = ["published", "draft", "archived"];

export type ProductActionResult =
  | { ok: true }
  | { ok: false; message: string };

export interface CreateProductInput {
  kind: ProductKind;
  world: World;
  name: string;
  categoryId: string;
  collectionIds: string[];
  audiences: AudienceId[];
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  sku: string;
  specs: ProductSpecs;
  features: ProductFeature[];
  variants: ProductVariant[];
  images: ProductImage[];
  lowStockThreshold: number;
  backordersAllowed: boolean;
  status: "draft" | "published";
}

export type CreateProductResult =
  | { ok: true; product: { id: string; slug: string; name: string; status: ProductStatus } }
  | { ok: false; message: string };

export async function createProduct(
  input: CreateProductInput
): Promise<CreateProductResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  const name = String(input.name ?? "").trim();
  if (name.length < 2) {
    return { ok: false, message: "Give the product a name before saving." };
  }

  const price = Math.max(0, Math.round(Number(input.price) || 0));
  const status: ProductStatus = input.status === "published" ? "published" : "draft";

  if (status === "published" && price <= 0) {
    return { ok: false, message: "Enter a selling price before publishing." };
  }
  if (status === "published" && (!input.images || input.images.length === 0)) {
    return { ok: false, message: "Upload at least one photo before publishing." };
  }

  // Generate a unique slug
  const baseSlug = slugify(name) || `product-${Date.now()}`;
  let slug = baseSlug;
  let suffix = 2;
  while (await repo.products.getBySlug(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const id = `p-${crypto.randomBytes(5).toString("hex")}`;
  const now = new Date().toISOString();

  const variants: ProductVariant[] = (input.variants ?? [])
    .filter((v) => v.colorName?.trim())
    .map((v, i) => ({
      id: v.id || `v-${crypto.randomBytes(4).toString("hex")}`,
      colorName: v.colorName.trim(),
      colorHex: v.colorHex || "#17120b",
      size: v.size?.trim() || undefined,
      sku: v.sku?.trim() || `${(input.sku || slug.slice(0, 6)).toUpperCase()}-${i + 1}`,
      stock: Math.max(0, Math.round(Number(v.stock) || 0)),
      priceOverride:
        typeof v.priceOverride === "number" && v.priceOverride > 0
          ? Math.round(v.priceOverride)
          : undefined,
    }));

  if (variants.length === 0) {
    variants.push({
      id: `v-${crypto.randomBytes(4).toString("hex")}`,
      colorName: "Standard",
      colorHex: "#17120b",
      sku: `${(input.sku || slug.slice(0, 6)).toUpperCase()}-STD`,
      stock: 0,
    });
  }

  const images: ProductImage[] = (input.images ?? [])
    .filter((img) => img.src?.trim())
    .map((img, i) => ({
      id: img.id || `img-${crypto.randomBytes(4).toString("hex")}`,
      src: img.src.trim(),
      alt: img.alt?.trim() || name,
      role: img.role || (i === 0 ? "front" : "angled"),
      width: img.width || 1000,
      height: img.height || 1250,
      tone: img.tone,
      colorName: img.colorName || variants[0]?.colorName,
    }));

  const descriptionParagraphs = String(input.description ?? "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const product: Product = {
    id,
    slug,
    name,
    kind: input.kind || "adult-backpack",
    world: input.world === "little" ? "little" : "big",
    audiences: Array.isArray(input.audiences) ? input.audiences : [],
    categoryId: input.categoryId || "cat-everyday-backpacks",
    collectionIds: Array.isArray(input.collectionIds) ? [...new Set(input.collectionIds)] : [],
    status,
    shortDescription: String(input.shortDescription ?? "").trim(),
    description:
      descriptionParagraphs.length > 0
        ? descriptionParagraphs
        : [String(input.shortDescription ?? "").trim() || name],
    price,
    compareAtPrice:
      typeof input.compareAtPrice === "number" && input.compareAtPrice > price
        ? Math.round(input.compareAtPrice)
        : undefined,
    costPrice:
      typeof input.costPrice === "number" && input.costPrice > 0
        ? Math.round(input.costPrice)
        : undefined,
    sku: String(input.sku ?? "").trim() || `LB-${slug.slice(0, 6).toUpperCase()}`,
    images,
    variants,
    features: (input.features ?? []).filter((f) => f.title?.trim()),
    specs: input.specs ?? {},
    lowStockThreshold: Math.max(0, Math.round(Number(input.lowStockThreshold) || 5)),
    backordersAllowed: input.backordersAllowed === true,
    badge: status === "published" ? "new" : undefined,
    createdAt: now,
    updatedAt: now,
  };

  const saved = await repo.products.save(product);

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/media");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath(`/products/${saved.slug}`);

  return {
    ok: true,
    product: { id: saved.id, slug: saved.slug, name: saved.name, status: saved.status },
  };
}

export async function setProductStatus(
  productId: string,
  status: ProductStatus
): Promise<ProductActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  if (!productId || !ALLOWED_STATUSES.includes(status)) {
    return { ok: false, message: "That change could not be made. Please try again." };
  }

  const product = await repo.products.getById(productId);
  if (!product) {
    return {
      ok: false,
      message: "This product could not be found. Refresh the page and try again.",
    };
  }

  await repo.products.setStatus(productId, status);

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/shop");
  revalidatePath("/");

  return { ok: true };
}

export async function deleteProduct(productId: string): Promise<ProductActionResult> {
  const refusal = await requireAdmin();
  if (refusal) return refusal;

  if (!productId) {
    return { ok: false, message: "Missing product ID." };
  }

  const product = await repo.products.getById(productId);
  if (!product) {
    return { ok: false, message: "That product was already removed." };
  }

  await repo.products.delete(productId);

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/media");
  revalidatePath("/shop");
  revalidatePath("/");

  return { ok: true };
}
