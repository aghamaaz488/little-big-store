import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  Category,
  Collection,
  Discount,
  MediaAsset,
  Order,
  Product,
  StoreSettings,
} from "@/lib/domain/types";
import { PRODUCTS } from "@/data/products";
import { CATEGORIES, COLLECTIONS } from "@/data/taxonomy";
import { DEMO_DISCOUNTS, DEMO_ORDERS } from "@/data/orders";
import { COMMERCE, CONTACT, PAYMENT_METHODS, SITE } from "@/lib/site";

/**
 * Durable JSON-backed local database for the store & admin panel.
 *
 * Persists every change (products, stock, categories, collections, orders,
 * discounts, store settings, uploaded media, and admin account credentials)
 * to `.data/store.json` using atomic writes so nothing is lost on refresh or
 * server restart.
 */

export interface AdminAccountRecord {
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  usingDefaultPassword: boolean;
  updatedAt: string;
}

export interface StoreDatabase {
  version: number;
  sessionSecret: string;
  orderCounter: number;
  admin: AdminAccountRecord;
  settings: StoreSettings;
  products: Product[];
  categories: Category[];
  collections: Collection[];
  orders: Order[];
  discounts: Discount[];
  media: MediaAsset[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "store.json");

export const DEFAULT_ADMIN_EMAIL =
  process.env.ADMIN_EMAIL?.trim().toLowerCase() || "admin@littlebig.pk";
export const DEFAULT_ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD?.trim() || "admin123";

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 64).toString("hex");
  return { salt: s, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function defaultStoreSettings(): StoreSettings {
  return {
    siteName: SITE.name,
    siteNameCompact: SITE.nameCompact,
    descriptor: SITE.descriptor,
    tagline: SITE.tagline,
    description: SITE.description,
    url: SITE.url,
    email: CONTACT.email,
    supportHours: CONTACT.supportHours,
    addressLines: [...CONTACT.addressLines],
    whatsappPhone: CONTACT.whatsapp.phone,
    whatsappDisplayPhone: CONTACT.whatsapp.displayPhone,
    whatsappDefaultMessage: CONTACT.whatsapp.defaultMessage,
    freeDeliveryThreshold: COMMERCE.freeDeliveryThreshold,
    standardDeliveryFee: COMMERCE.standardDeliveryFee,
    deliveryEstimate: COMMERCE.deliveryEstimate,
    deliveryEstimateRemote: COMMERCE.deliveryEstimateRemote,
    returnWindowDays: COMMERCE.returnWindowDays,
    lowStockThreshold: COMMERCE.lowStockThreshold,
    paymentMethods: PAYMENT_METHODS.map((m) => ({
      id: m.id,
      label: m.label,
      blurb: m.blurb,
      status: m.status,
    })),
  };
}

function createInitialDb(): StoreDatabase {
  const { salt, hash } = hashPassword(DEFAULT_ADMIN_PASSWORD);

  // Derive starting order counter above any seeded order number.
  let maxOrderNum = 1041;
  for (const o of DEMO_ORDERS) {
    const match = o.orderNumber.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxOrderNum) maxOrderNum = n;
    }
  }

  return {
    version: 1,
    sessionSecret:
      process.env.ADMIN_SESSION_SECRET?.trim() ||
      crypto.randomBytes(32).toString("hex"),
    orderCounter: maxOrderNum,
    admin: {
      email: DEFAULT_ADMIN_EMAIL,
      displayName: "Store Owner",
      passwordSalt: salt,
      passwordHash: hash,
      usingDefaultPassword: !process.env.ADMIN_PASSWORD,
      updatedAt: new Date().toISOString(),
    },
    settings: defaultStoreSettings(),
    products: PRODUCTS.map((p) => structuredClone(p)),
    categories: CATEGORIES.map((c) => structuredClone(c)),
    collections: COLLECTIONS.map((c) => structuredClone(c)),
    orders: DEMO_ORDERS.map((o) => structuredClone(o)),
    discounts: DEMO_DISCOUNTS.map((d) => structuredClone(d)),
    media: [],
  };
}

function writeDbToDisk(db: StoreDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error("[store-db] Failed to persist store.json:", err);
  }
}

/**
 * Always reads fresh from disk when available (falling back to seeding on
 * first boot) so Next.js worker routes and Server Actions never see stale
 * cross-module state.
 */
export function readStoreDb(): StoreDatabase {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      if (parsed && Array.isArray(parsed.products) && parsed.admin) {
        // Backfill any newly added fields cleanly.
        return {
          version: parsed.version ?? 1,
          sessionSecret:
            parsed.sessionSecret ||
            process.env.ADMIN_SESSION_SECRET?.trim() ||
            crypto.randomBytes(32).toString("hex"),
          orderCounter: parsed.orderCounter ?? 1041,
          admin: parsed.admin,
          settings: { ...defaultStoreSettings(), ...(parsed.settings ?? {}) },
          products: parsed.products,
          categories: Array.isArray(parsed.categories)
            ? parsed.categories
            : CATEGORIES.map((c) => structuredClone(c)),
          collections: Array.isArray(parsed.collections)
            ? parsed.collections
            : COLLECTIONS.map((c) => structuredClone(c)),
          orders: Array.isArray(parsed.orders)
            ? parsed.orders
            : DEMO_ORDERS.map((o) => structuredClone(o)),
          discounts: Array.isArray(parsed.discounts)
            ? parsed.discounts
            : DEMO_DISCOUNTS.map((d) => structuredClone(d)),
          media: Array.isArray(parsed.media) ? parsed.media : [],
        };
      }
    }
  } catch (err) {
    console.error("[store-db] Failed to read store.json, re-seeding:", err);
  }

  const seeded = createInitialDb();
  writeDbToDisk(seeded);
  return seeded;
}

export function mutateStoreDb<T>(fn: (db: StoreDatabase) => T): T {
  const db = readStoreDb();
  const result = fn(db);
  writeDbToDisk(db);
  return result;
}
