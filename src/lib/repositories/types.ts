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

/**
 * Repository contracts.
 *
 * Storage-agnostic interface satisfied by both the persistent local JSON store
 * and Supabase repositories. Nothing above this layer needs to know which
 * storage engine is running.
 */

export interface ProductRepository {
  list(query?: ProductQuery): Promise<Product[]>;
  getBySlug(slug: string): Promise<Product | null>;
  getById(id: string): Promise<Product | null>;
  getMany(ids: string[]): Promise<Product[]>;
  related(product: Product, limit?: number): Promise<Product[]>;
  search(term: string, limit?: number): Promise<Product[]>;
  save(product: Product): Promise<Product>;
  updateStock(productId: string, variantId: string, stock: number): Promise<void>;
  setStatus(productId: string, status: Product["status"]): Promise<void>;
  delete(productId: string): Promise<void>;
}

export interface CategoryRepository {
  list(): Promise<Category[]>;
  getBySlug(slug: string): Promise<Category | null>;
  save(category: Category): Promise<Category>;
  delete(id: string): Promise<void>;
}

export interface CollectionRepository {
  list(): Promise<Collection[]>;
  getBySlug(slug: string): Promise<Collection | null>;
  featured(): Promise<Collection[]>;
  save(collection: Collection): Promise<Collection>;
  delete(id: string): Promise<void>;
}

export interface OrderRepository {
  list(filter?: {
    status?: OrderStatus;
    search?: string;
    paymentMethod?: string;
    from?: string;
    to?: string;
  }): Promise<Order[]>;
  getByNumber(orderNumber: string): Promise<Order | null>;
  create(order: Order): Promise<Order>;
  updateStatus(orderNumber: string, status: OrderStatus): Promise<void>;
  updatePaymentStatus(orderNumber: string, paymentStatus: PaymentStatus): Promise<void>;
  updateInternalNotes(orderNumber: string, notes: string): Promise<void>;
  delete(orderNumber: string): Promise<void>;
}

export interface CustomerRepository {
  list(): Promise<Customer[]>;
}

export interface DiscountRepository {
  list(): Promise<Discount[]>;
  getByCode(code: string): Promise<Discount | null>;
  save(discount: Discount): Promise<Discount>;
  toggle(id: string, active: boolean): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<StoreSettings>;
  save(settings: StoreSettings): Promise<StoreSettings>;
}

export interface MediaRepository {
  list(): Promise<MediaAsset[]>;
  add(asset: MediaAsset): Promise<MediaAsset>;
  delete(id: string): Promise<MediaAsset | null>;
}

export interface Repositories {
  products: ProductRepository;
  categories: CategoryRepository;
  collections: CollectionRepository;
  orders: OrderRepository;
  customers: CustomerRepository;
  discounts: DiscountRepository;
  settings: SettingsRepository;
  media: MediaRepository;
}
