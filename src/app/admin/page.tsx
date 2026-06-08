import Image from "next/image";
import Link from "next/link";
import { formatCurrency } from "@/components/admin/admin-data";
import { toAdminOrder, toAdminProduct } from "@/components/admin/admin-adapters";
import {
  Metric,
  PageHeader,
  PrimaryLink,
  SectionHeading,
  StatusPill,
  TextLink,
} from "@/components/admin/admin-ui";
import { AdminIcon } from "@/components/admin/icons";
import { getNetSalesSummary, listOrders } from "@/lib/db/admin";
import { listProducts } from "@/lib/db/products";
import { listUsers } from "@/lib/db/users";

export default function AdminOverviewPage() {
  const products = listProducts({ limit: 200 });
  const activeProducts = products.map(toAdminProduct).filter((product) => product.status !== "Archived");
  const orders = listOrders({ limit: 200 }).map(toAdminOrder);
  const netSales = getNetSalesSummary({ days: 30 });
  const users = listUsers({ limit: 200 });
  const publishedCount = products.filter((product) => product.status === "PUBLISHED").length;
  const reviewCount = products.filter((product) => product.status === "IN_REVIEW" || product.status === "DRAFT").length;

  return (
    <div>
      <PageHeader
        action={<PrimaryLink href="/admin/products/new">Develop a product</PrimaryLink>}
        description="A considered view of catalog readiness, customer activity, and the work moving through the studio today."
        eyebrow="Studio / Overview"
        title="The day in view."
      />

      <section aria-label="Key studio metrics" className="mt-8 grid border-y border-[#bdb9af] sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          detail="Across the active collection"
          index="01"
          label="Published pieces"
          trend={`${activeProducts.length} active`}
          value={String(publishedCount).padStart(2, "0")}
        />
        <Metric
          detail="Paid mock orders, rolling 30 days"
          index="02"
          label="Net sales"
          trend={`${netSales.orderCount} orders`}
          value={formatCurrency(netSales.totalCents / 100)}
        />
        <Metric
          detail="Catalog and localization checks"
          index="03"
          label="Awaiting review"
          value={String(reviewCount).padStart(2, "0")}
        />
        <Metric
          detail="Registered customer and administrator accounts"
          index="04"
          label="Registered clients"
          trend="Live SQLite"
          value={String(users.length).padStart(2, "0")}
        />
      </section>

      <section className="mt-14 grid gap-10 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,.6fr)]">
        <div>
          <SectionHeading
            action={<TextLink href="/admin/products">View all products</TextLink>}
            label="Catalog workflow"
            title="Pieces in progress"
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#cbc7be] text-[8px] uppercase tracking-[0.2em] text-[#7b786f]">
                  <th className="py-4 pr-5 font-medium">Piece</th>
                  <th className="px-4 py-4 font-medium">Status</th>
                  <th className="px-4 py-4 font-medium">Stock</th>
                  <th className="py-4 pl-4 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {activeProducts.slice(0, 4).map((product) => (
                  <tr className="group border-b border-[#d2cec5]" key={product.id}>
                    <td className="py-4 pr-5">
                      <div className="flex items-center gap-4">
                        <div className="relative h-16 w-20 shrink-0 overflow-hidden bg-[#ddd8ce]">
                          <Image
                            alt=""
                            className="object-cover transition duration-500 group-hover:scale-[1.03]"
                            fill
                            sizes="80px"
                            src={product.image}
                          />
                        </div>
                        <div>
                          <p className="font-serif text-lg leading-tight">{product.name}</p>
                          <p className="mt-1.5 text-[9px] uppercase tracking-[0.16em] text-[#77746d]">
                            {product.id} / {product.material}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><StatusPill status={product.status} /></td>
                    <td className="px-4 py-4 text-xs tabular-nums">{product.stock}</td>
                    <td className="py-4 pl-4 text-right font-serif text-base tabular-nums">
                      {formatCurrency(product.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="relative overflow-hidden bg-[#24251f] px-7 pb-8 pt-9 text-[#f2eee5] sm:px-9">
          <span className="absolute right-5 top-5 text-[9px] tracking-[0.2em] text-[#a9a688]">06 / 08</span>
          <AdminIcon className="h-7 w-7 text-[#b8b580]" name="spark" />
          <p className="mt-16 text-[9px] uppercase tracking-[0.25em] text-[#b8b580]">AI Product Studio</p>
          <h2 className="mt-4 max-w-[10ch] text-balance font-serif text-[2.25rem] leading-[1.02] tracking-[-0.025em]">
            Begin with an idea. Refine every detail.
          </h2>
          <p className="mt-5 max-w-sm text-xs leading-5 text-[#c8c4ba]">
            Generate a complete multilingual product draft, verify its claims, and publish only when the editorial review is complete.
          </p>
          <div className="mt-9 border-t border-[#53544a] pt-6">
            <Link
              className="inline-flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.19em] text-[#e5e1d6] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b8b580]"
              href="/admin/products/new"
            >
              Open product studio
              <AdminIcon className="h-4 w-4" name="arrow" />
            </Link>
          </div>
        </aside>
      </section>

      <section className="mt-16">
        <SectionHeading
          action={<TextLink href="/admin/orders">Review all orders</TextLink>}
          label="Commerce"
          title="Recent orders"
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#cbc7be] text-[8px] uppercase tracking-[0.2em] text-[#7b786f]">
                <th className="py-4 pr-4 font-medium">Order</th>
                <th className="px-4 py-4 font-medium">Client</th>
                <th className="px-4 py-4 font-medium">Payment</th>
                <th className="px-4 py-4 font-medium">Fulfillment</th>
                <th className="px-4 py-4 font-medium">Date</th>
                <th className="py-4 pl-4 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 4).map((order) => (
                <tr className="border-b border-[#d2cec5] text-xs" key={order.id}>
                  <td className="py-5 pr-4 font-semibold tracking-[0.08em]">{order.id}</td>
                  <td className="px-4 py-5 font-serif text-base">{order.customer}</td>
                  <td className="px-4 py-5"><StatusPill status={order.status} /></td>
                  <td className="px-4 py-5 text-[#625f58]">{order.fulfillment}</td>
                  <td className="px-4 py-5 text-[#77736b]">{order.date}</td>
                  <td className="py-5 pl-4 text-right font-serif text-base tabular-nums">{formatCurrency(order.total)}</td>
                </tr>
              ))}
              {!orders.length ? (
                <tr><td className="py-8 text-sm text-[#716e67]" colSpan={6}>No orders yet. Completed mock checkouts will appear here.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
