import type {
  Category,
  Collection,
  Customer,
  Discount,
  MediaAsset,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductQuery,
  StoreSettings,
} from "@/lib/domain/types";
import { mutateStoreDb, readStoreDb } from "@/lib/store-db";
import type {
  CategoryRepository,
  CollectionRepository,
  CustomerRepository,
  DiscountRepository,
  MediaRepository,
  OrderRepository,
  ProductRepository,
  Repositories,
  SettingsRepository,
} from "./types";

/**
 * Persistent local JSON repositories backed by `.data/store.json`.
 *
 * Every create, update, toggle, and delete persists immediately to disk so the
 * owner can manage products, stock, categories, collections, orders, discounts,
 * media, and store settings durably without requiring external services.
 */

const totalStock = (p: Product) => p.variants.reduce((n, v) => n + v.stock, 0);

function sortProducts(list: Product[], sort: ProductQuery["sort"]): Product[] {
  const out = [...list];
  switch (sort) {
    case "price-asc":
      return out.sort((a, b) => a.price - b.price);
    case "price-desc":
      return out.sort((a, b) => b.price - a.price);
    case "name-asc":
      return out.sort((a, b) => a.name.localeCompare(b.name));
    case "newest":
      return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "featured":
    default:
      return out.sort((a, b) => {
        const rank = (p: Product) =>
          (p.badge === "bestseller" ? 0 : p.badge ? 1 : 2) +
          (totalStock(p) > 0 ? 0 : 5);
        const d = rank(a) - rank(b);
        return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
      });
  }
}

class LocalProductRepository implements ProductRepository {
  async list(query: ProductQuery = {}): Promise<Product[]> {
    const db = readStoreDb();
    const catById = new Map(db.categories.map((c) => [c.id, c]));
    const status = query.status ?? "published";
    let out = db.products.filter((p) => p.status === status);

    if (query.world) out = out.filter((p) => p.world === query.world);
    if (query.audience) out = out.filter((p) => p.audiences.includes(query.audience!));
    if (query.kinds?.length) out = out.filter((p) => query.kinds!.includes(p.kind));
    if (query.collectionSlug) {
      const col = db.collections.find((c) => c.slug === query.collectionSlug);
      if (col) out = out.filter((p) => p.collectionIds.includes(col.id));
    }
    if (query.categorySlugs?.length) {
      const ids = new Set(
        db.categories.filter((c) => query.categorySlugs!.includes(c.slug)).map((c) => c.id)
      );
      out = out.filter((p) => ids.has(p.categoryId));
    }
    if (typeof query.minPrice === "number") out = out.filter((p) => p.price >= query.minPrice!);
    if (typeof query.maxPrice === "number") out = out.filter((p) => p.price <= query.maxPrice!);
    if (query.inStockOnly) out = out.filter((p) => totalStock(p) > 0);
    if (query.search) {
      const t = query.search.toLowerCase().trim();
      out = out.filter((p) =>
        [p.name, p.shortDescription, p.sku, catById.get(p.categoryId)?.name ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(t)
      );
    }

    out = sortProducts(out, query.sort);
    return query.limit ? out.slice(0, query.limit) : out;
  }

  async getBySlug(slug: string) {
    return readStoreDb().products.find((p) => p.slug === slug) ?? null;
  }

  async getById(id: string) {
    return readStoreDb().products.find((p) => p.id === id) ?? null;
  }

  async getMany(ids: string[]) {
    const db = readStoreDb();
    const byId = new Map(db.products.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
  }

  async related(product: Product, limit = 4) {
    const scored = readStoreDb()
      .products.filter((p) => p.id !== product.id && p.status === "published")
      .map((p) => {
        let score = 0;
        if (p.categoryId === product.categoryId) score += 5;
        if (p.world === product.world) score += 2;
        score += p.collectionIds.filter((c) => product.collectionIds.includes(c)).length * 2;
        score -= Math.min(3, Math.abs(p.price - product.price) / 4000);
        return { p, score };
      })
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.p);
  }

  async search(term: string, limit = 12) {
    return this.list({ search: term, limit });
  }

  async save(product: Product) {
    return mutateStoreDb((db) => {
      const i = db.products.findIndex((p) => p.id === product.id);
      const now = new Date().toISOString();
      const next: Product = {
        ...product,
        createdAt: product.createdAt || now,
        updatedAt: now,
      };
      if (i >= 0) db.products[i] = next;
      else db.products.unshift(next);
      return next;
    });
  }

  async updateStock(productId: string, variantId: string, stock: number) {
    mutateStoreDb((db) => {
      const p = db.products.find((x) => x.id === productId);
      const v = p?.variants.find((x) => x.id === variantId);
      if (v && p) {
        v.stock = Math.max(0, Math.round(stock));
        p.updatedAt = new Date().toISOString();
      }
    });
  }

  async setStatus(productId: string, status: Product["status"]) {
    mutateStoreDb((db) => {
      const p = db.products.find((x) => x.id === productId);
      if (p) {
        p.status = status;
        p.updatedAt = new Date().toISOString();
      }
    });
  }

  async delete(productId: string) {
    mutateStoreDb((db) => {
      db.products = db.products.filter((p) => p.id !== productId);
    });
  }
}

class LocalCategoryRepository implements CategoryRepository {
  async list(): Promise<Category[]> {
    return readStoreDb().categories;
  }

  async getBySlug(slug: string) {
    return readStoreDb().categories.find((c) => c.slug === slug) ?? null;
  }

  async save(category: Category): Promise<Category> {
    return mutateStoreDb((db) => {
      const i = db.categories.findIndex((c) => c.id === category.id);
      if (i >= 0) db.categories[i] = category;
      else db.categories.push(category);
      return category;
    });
  }

  async delete(id: string): Promise<void> {
    mutateStoreDb((db) => {
      db.categories = db.categories.filter((c) => c.id !== id);
    });
  }
}

class LocalCollectionRepository implements CollectionRepository {
  async list(): Promise<Collection[]> {
    return readStoreDb().collections;
  }

  async getBySlug(slug: string) {
    return readStoreDb().collections.find((c) => c.slug === slug) ?? null;
  }

  async featured() {
    return readStoreDb().collections.filter((c) => c.featured);
  }

  async save(collection: Collection): Promise<Collection> {
    return mutateStoreDb((db) => {
      const i = db.collections.findIndex((c) => c.id === collection.id);
      if (i >= 0) db.collections[i] = collection;
      else db.collections.push(collection);
      return collection;
    });
  }

  async delete(id: string): Promise<void> {
    mutateStoreDb((db) => {
      db.collections = db.collections.filter((c) => c.id !== id);
      for (const p of db.products) {
        p.collectionIds = p.collectionIds.filter((cid) => cid !== id);
      }
    });
  }
}

class LocalOrderRepository implements OrderRepository {
  async list(filter: Parameters<OrderRepository["list"]>[0] = {}) {
    let out = [...readStoreDb().orders];
    if (filter.status) out = out.filter((o) => o.status === filter.status);
    if (filter.paymentMethod) out = out.filter((o) => o.paymentMethod === filter.paymentMethod);
    if (filter.from) out = out.filter((o) => o.createdAt >= filter.from!);
    if (filter.to) out = out.filter((o) => o.createdAt <= filter.to!);
    if (filter.search) {
      const t = filter.search.toLowerCase().trim();
      out = out.filter((o) =>
        [o.orderNumber, o.customer.fullName, o.customer.phone, o.customer.city]
          .join(" ")
          .toLowerCase()
          .includes(t)
      );
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getByNumber(orderNumber: string) {
    return readStoreDb().orders.find((o) => o.orderNumber === orderNumber) ?? null;
  }

  async create(order: Order) {
    return mutateStoreDb((db) => {
      db.orderCounter += 1;
      const assignedNumber =
        order.orderNumber && !db.orders.some((o) => o.orderNumber === order.orderNumber)
          ? order.orderNumber
          : `LB-${db.orderCounter}`;

      const next: Order = {
        ...order,
        id: order.id || `o-${Date.now()}`,
        orderNumber: assignedNumber,
        isDemo: false,
      };

      // Decrement variant stock when placing an order.
      for (const item of next.items) {
        const product = db.products.find((p) => p.id === item.productId);
        const variant = product?.variants.find(
          (v) => v.sku === item.sku || v.colorName === item.variantLabel
        );
        if (variant) {
          variant.stock = Math.max(0, variant.stock - item.quantity);
        }
      }

      // Increment discount usage count when a code was applied.
      if (next.discountCode) {
        const rule = db.discounts.find(
          (d) => d.code.toUpperCase() === next.discountCode!.toUpperCase()
        );
        if (rule) rule.usageCount += 1;
      }

      db.orders.unshift(next);
      return next;
    });
  }

  async updateStatus(orderNumber: string, status: OrderStatus) {
    mutateStoreDb((db) => {
      const o = db.orders.find((x) => x.orderNumber === orderNumber);
      if (o) o.status = status;
    });
  }

  async updatePaymentStatus(orderNumber: string, paymentStatus: PaymentStatus) {
    mutateStoreDb((db) => {
      const o = db.orders.find((x) => x.orderNumber === orderNumber);
      if (o) o.paymentStatus = paymentStatus;
    });
  }

  async updateInternalNotes(orderNumber: string, notes: string) {
    mutateStoreDb((db) => {
      const o = db.orders.find((x) => x.orderNumber === orderNumber);
      if (o) o.internalNotes = notes;
    });
  }

  async delete(orderNumber: string) {
    mutateStoreDb((db) => {
      db.orders = db.orders.filter((x) => x.orderNumber !== orderNumber);
    });
  }
}

class LocalCustomerRepository implements CustomerRepository {
  /**
   * Derived live from the orders table, grouped by normalised phone number so
   * every new order immediately updates customer counts and totals.
   */
  async list(): Promise<Customer[]> {
    const orders = readStoreDb().orders;
    const byPhone = new Map<string, Customer>();

    // Sort newest first so latest name / city / email wins.
    const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    for (const o of sorted) {
      const phoneKey = o.customer.phone.replace(/\D/g, "") || o.customer.phone;
      const countsAsSale = o.status !== "cancelled" && o.status !== "returned";
      const existing = byPhone.get(phoneKey);
      if (!existing) {
        byPhone.set(phoneKey, {
          id: `cust-${phoneKey}`,
          fullName: o.customer.fullName,
          phone: o.customer.phone,
          email: o.customer.email,
          city: o.customer.city,
          orderCount: 1,
          totalSpent: countsAsSale ? o.total : 0,
          lastOrderAt: o.createdAt,
        });
      } else {
        existing.orderCount += 1;
        if (countsAsSale) existing.totalSpent += o.total;
        if (o.createdAt > existing.lastOrderAt) existing.lastOrderAt = o.createdAt;
        if (!existing.email && o.customer.email) existing.email = o.customer.email;
      }
    }

    return [...byPhone.values()].sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt));
  }
}

class LocalDiscountRepository implements DiscountRepository {
  async list(): Promise<Discount[]> {
    return readStoreDb().discounts;
  }

  async getByCode(code: string) {
    const c = code.trim().toUpperCase();
    const now = Date.now();
    return (
      readStoreDb().discounts.find((d) => {
        if (d.code.toUpperCase() !== c || !d.active) return false;
        if (d.expiresAt && new Date(d.expiresAt).getTime() < now) return false;
        return true;
      }) ?? null
    );
  }

  async save(discount: Discount): Promise<Discount> {
    return mutateStoreDb((db) => {
      const normalized: Discount = {
        ...discount,
        code: discount.code.trim().toUpperCase(),
      };
      const i = db.discounts.findIndex((d) => d.id === normalized.id);
      if (i >= 0) db.discounts[i] = normalized;
      else db.discounts.unshift(normalized);
      return normalized;
    });
  }

  async toggle(id: string, active: boolean): Promise<void> {
    mutateStoreDb((db) => {
      const d = db.discounts.find((x) => x.id === id);
      if (d) d.active = active;
    });
  }

  async delete(id: string): Promise<void> {
    mutateStoreDb((db) => {
      db.discounts = db.discounts.filter((x) => x.id !== id);
    });
  }
}

class LocalSettingsRepository implements SettingsRepository {
  async get(): Promise<StoreSettings> {
    return readStoreDb().settings;
  }

  async save(settings: StoreSettings): Promise<StoreSettings> {
    return mutateStoreDb((db) => {
      db.settings = settings;
      return db.settings;
    });
  }
}

class LocalMediaRepository implements MediaRepository {
  async list(): Promise<MediaAsset[]> {
    return readStoreDb().media;
  }

  async add(asset: MediaAsset): Promise<MediaAsset> {
    return mutateStoreDb((db) => {
      db.media.unshift(asset);
      return asset;
    });
  }

  async delete(id: string): Promise<MediaAsset | null> {
    return mutateStoreDb((db) => {
      const found = db.media.find((m) => m.id === id) ?? null;
      db.media = db.media.filter((m) => m.id !== id);
      return found;
    });
  }
}

export const mockRepositories: Repositories = {
  products: new LocalProductRepository(),
  categories: new LocalCategoryRepository(),
  collections: new LocalCollectionRepository(),
  orders: new LocalOrderRepository(),
  customers: new LocalCustomerRepository(),
  discounts: new LocalDiscountRepository(),
  settings: new LocalSettingsRepository(),
  media: new LocalMediaRepository(),
};
