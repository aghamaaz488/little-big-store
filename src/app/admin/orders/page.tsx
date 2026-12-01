import type { Metadata } from "next";
import type { Order, OrderStatus } from "@/lib/domain/types";
import { ORDER_STATUS_LABEL } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/site";
import { adminRepo as repo } from "@/lib/repositories";
import { AdminPage } from "@/components/admin/shell";
import { OrdersTable } from "@/components/admin/orders-table";
import { ManualOrderDialog, type OrderableProduct } from "@/components/admin/manual-order-dialog";
import { OrdersExportButton } from "@/components/admin/orders-export-button";

export const metadata: Metadata = {
  title: "Orders",
};

const KNOWN_STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[];

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

const countPieces = (order: Order) =>
  order.items.reduce((n, item) => n + item.quantity, 0);

export default async function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  const params = await props.searchParams;

  const search = firstValue(params.q);
  const statusParam = firstValue(params.status);
  const paymentParam = firstValue(params.payment);

  const status = KNOWN_STATUSES.includes(statusParam as OrderStatus)
    ? (statusParam as OrderStatus)
    : null;
  const payment = PAYMENT_METHODS.some((m) => m.id === paymentParam)
    ? paymentParam
    : "";

  const [everyOrder, shortlist, publishedProducts, settings] = await Promise.all([
    repo.orders.list(),
    repo.orders.list({
      search: search || undefined,
      paymentMethod: payment || undefined,
    }),
    repo.products.list({ status: "published", sort: "name-asc" }),
    repo.settings.get(),
  ]);

  const counts = Object.fromEntries(
    KNOWN_STATUSES.map((s) => [s, 0])
  ) as Record<OrderStatus, number>;
  for (const order of shortlist) counts[order.status] += 1;

  const orders = status
    ? shortlist.filter((order) => order.status === status)
    : shortlist;

  const paymentOptions = PAYMENT_METHODS.filter((method) =>
    everyOrder.some((order) => order.paymentMethod === method.id)
  ).map((method) => ({ id: method.id as string, label: method.label as string }));

  const waiting = everyOrder.filter(
    (order) => order.status === "new" || order.status === "contacted"
  ).length;

  const piecesShown = orders.reduce((n, order) => n + countPieces(order), 0);

  const orderableProducts: OrderableProduct[] = publishedProducts.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    variants: p.variants.map((v) => ({
      id: v.id,
      colorName: v.colorName,
      stock: v.stock,
      priceOverride: v.priceOverride,
    })),
  }));

  return (
    <AdminPage
      title="Orders"
      description={
        waiting > 0
          ? `${waiting} ${waiting === 1 ? "order needs" : "orders need"} your attention. Open any order to update status, mark payment, edit notes, or call the customer.`
          : "Every order you have taken, newest first. Open any order to update status, payment, or notes."
      }
      actions={
        <>
          <OrdersExportButton orders={orders} />
          <ManualOrderDialog
            products={orderableProducts}
            freeDeliveryThreshold={settings.freeDeliveryThreshold}
            standardDeliveryFee={settings.standardDeliveryFee}
          />
        </>
      }
    >
      <OrdersTable
        orders={orders}
        counts={counts}
        shortlistCount={shortlist.length}
        libraryCount={everyOrder.length}
        piecesShown={piecesShown}
        paymentOptions={paymentOptions}
        filters={{ status, q: search, payment }}
      />
    </AdminPage>
  );
}
