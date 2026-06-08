"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { adminProducts, formatCurrency, type AdminProduct, type ProductStatus } from "./admin-data";
import { StatusPill } from "./admin-ui";
import { AdminIcon } from "./icons";

const statuses: Array<"All" | ProductStatus> = ["All", "Published", "Review", "Draft", "Archived"];

export function ProductList({ initialProducts = adminProducts }: { initialProducts?: AdminProduct[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("All");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return initialProducts.filter((product) => {
      const matchesStatus = status === "All" || product.status === status;
      const matchesQuery =
        !normalized ||
        [product.name, product.id, product.category, product.material]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [initialProducts, query, status]);

  return (
    <div>
      <div className="mt-8 grid gap-4 border-b border-[#bdb9af] pb-5 md:grid-cols-[minmax(260px,1fr)_auto] md:items-end">
        <label className="relative block max-w-xl">
          <span className="sr-only">Search products</span>
          <AdminIcon className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76736b]" name="search" />
          <input
            className="h-12 w-full border-b border-[#aaa69c] bg-transparent pl-7 pr-4 text-sm outline-none placeholder:text-[#8a867d] focus:border-[#777342]"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by piece, material, or SKU"
            type="search"
            value={query}
          />
        </label>

        <div aria-label="Filter by status" className="flex flex-wrap gap-x-5 gap-y-2" role="group">
          {statuses.map((item) => (
            <button
              aria-pressed={status === item}
              className={`border-b py-2 text-[9px] font-semibold uppercase tracking-[0.17em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342] ${
                status === item
                  ? "border-[#777342] text-[#20211d]"
                  : "border-transparent text-[#7b786f] hover:text-[#20211d]"
              }`}
              key={item}
              onClick={() => setStatus(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-[9px] uppercase tracking-[0.18em] text-[#7c7971]">
        <p>{filtered.length} pieces</p>
        <p>Updated Jun 08, 2026</p>
      </div>

      {filtered.length ? (
        <div className="mt-4 overflow-x-auto border-t border-[#cbc7be]">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#cbc7be] text-[8px] uppercase tracking-[0.2em] text-[#7b786f]">
                <th className="py-4 pr-5 font-medium">Piece</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium">Category</th>
                <th className="px-4 py-4 font-medium">Inventory</th>
                <th className="px-4 py-4 font-medium">Updated</th>
                <th className="py-4 pl-4 text-right font-medium">Price</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => (
                <tr className="group border-b border-[#d2cec5]" key={product.id}>
                  <td className="py-4 pr-5">
                    <Link
                      className="flex items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#777342]"
                      href={`/admin/products/${product.recordId}`}
                    >
                      <div className="relative h-[72px] w-[92px] shrink-0 overflow-hidden bg-[#ddd8ce]">
                        <Image
                          alt=""
                          className="object-cover transition duration-500 group-hover:scale-[1.03]"
                          fill
                          sizes="92px"
                          src={product.image}
                        />
                      </div>
                      <span>
                        <span className="block font-serif text-lg leading-tight">{product.name}</span>
                        <span className="mt-1.5 block text-[9px] uppercase tracking-[0.16em] text-[#77746d]">
                          {product.id} / {product.material}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-4"><StatusPill status={product.status} /></td>
                  <td className="px-4 py-4 text-xs text-[#625f58]">{product.category}</td>
                  <td className="px-4 py-4 text-xs tabular-nums">
                    {product.stock ? `${product.stock} available` : "Out of stock"}
                  </td>
                  <td className="px-4 py-4 text-xs text-[#77736b]">{product.updatedAt}</td>
                  <td className="py-4 pl-4 text-right font-serif text-base tabular-nums">
                    {formatCurrency(product.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-8 grid min-h-[320px] place-items-center border-y border-[#cbc7be] text-center">
          <div>
            <p className="font-serif text-3xl">No pieces found.</p>
            <p className="mt-3 text-sm text-[#6b6861]">Adjust the search or return to the complete catalog.</p>
            <button
              className="mt-6 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#5d5d34] underline underline-offset-4"
              onClick={() => { setQuery(""); setStatus("All"); }}
              type="button"
            >
              Clear filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
