"use client";

import { useMemo, useState } from "react";
import {
  adminCustomers,
  adminFulfillmentOrderStatus,
  adminFulfillmentStatuses,
  adminOrders,
  auditEvents,
  formatCurrency,
  type AdminAuditEvent,
  type AdminCustomer,
  type AdminFulfillmentStatus,
  type AdminOrder,
} from "./admin-data";
import { StatusPill } from "./admin-ui";
import { AdminIcon } from "./icons";

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full max-w-lg">
      <span className="sr-only">{placeholder}</span>
      <AdminIcon className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76736b]" name="search" />
      <input
        className="h-12 w-full border-b border-[#aaa69c] bg-transparent pl-7 pr-4 text-sm outline-none placeholder:text-[#8a867d] focus:border-[#777342]"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={value}
      />
    </label>
  );
}

export function OrdersTable({ initialOrders = adminOrders }: { initialOrders?: AdminOrder[] }) {
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState(initialOrders);
  const [orderError, setOrderError] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => !needle || `${order.id} ${order.customer} ${order.status} ${order.fulfillment}`.toLowerCase().includes(needle));
  }, [orders, query]);

  async function updateFulfillment(orderId: string, fulfillment: AdminFulfillmentStatus) {
    const previous = orders;
    setOrderError(null);
    setOrders((current) => current.map((order) => order.recordId === orderId ? { ...order, fulfillment } : order));
    const status = adminFulfillmentOrderStatus[fulfillment];
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message ?? "Order status could not be updated.");
      }
    } catch (error) {
      setOrders(previous);
      setOrderError(error instanceof Error ? error.message : "Order status could not be updated.");
    }
  }

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#bdb9af] pb-5">
        <SearchField onChange={setQuery} placeholder="Search order or client" value={query} />
        <p className="text-[9px] uppercase tracking-[0.18em] text-[#7c7971]">{filtered.length} orders / Mock payment</p>
      </div>
      <div className="overflow-x-auto">
        {orderError ? <p aria-live="polite" className="border-l-2 border-[#9b6a46] bg-[#ead9c9] px-4 py-3 text-xs text-[#7b4429]">{orderError}</p> : null}
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#cbc7be] text-[8px] uppercase tracking-[0.2em] text-[#7b786f]">
              <th className="py-4 pr-4 font-medium">Order</th><th className="px-4 py-4 font-medium">Client</th><th className="px-4 py-4 font-medium">Payment</th><th className="px-4 py-4 font-medium">Fulfillment</th><th className="px-4 py-4 font-medium">Placed</th><th className="py-4 pl-4 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((order) => (
              <tr className="border-b border-[#d2cec5] text-xs" key={order.id}>
                <td className="py-5 pr-4 font-semibold tracking-[0.08em]">{order.id}</td>
                <td className="px-4 py-5 font-serif text-lg">{order.customer}</td>
                <td className="px-4 py-5"><StatusPill status={order.status} /></td>
                <td className="px-4 py-5">
                  <label className="relative inline-block">
                    <span className="sr-only">Fulfillment for {order.id}</span>
                    <select
                      className="min-w-36 appearance-none border-b border-[#aaa69c] bg-transparent py-2 pr-7 text-[10px] font-semibold uppercase tracking-[0.12em] outline-none focus:border-[#777342]"
                      disabled={order.fulfillment === "Cancelled"}
                      onChange={(event) => void updateFulfillment(order.recordId, event.target.value as AdminFulfillmentStatus)}
                      value={order.fulfillment}
                    >
                      {adminFulfillmentStatuses.map((status) => <option key={status}>{status}</option>)}
                    </select>
                    <AdminIcon className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2" name="chevron" />
                  </label>
                </td>
                <td className="px-4 py-5 text-[#77736b]">{order.date}</td>
                <td className="py-5 pl-4 text-right font-serif text-base tabular-nums">{formatCurrency(order.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CustomersTable({ initialCustomers = adminCustomers }: { initialCustomers?: AdminCustomer[] }) {
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState(initialCustomers);
  const [roleError, setRoleError] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return customers.filter((customer) => !needle || `${customer.name} ${customer.email} ${customer.id} ${customer.locale}`.toLowerCase().includes(needle));
  }, [customers, query]);

  async function updateRole(userId: string, role: AdminCustomer["role"]) {
    const previous = customers;
    setRoleError(null);
    setCustomers((current) => current.map((customer) => customer.id === userId ? { ...customer, role, status: role === "ADMIN" ? "Administrator" : "Active" } : customer));
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message ?? "The account role could not be updated.");
      }
    } catch (error) {
      setCustomers(previous);
      setRoleError(error instanceof Error ? error.message : "The account role could not be updated.");
    }
  }

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#bdb9af] pb-5">
        <SearchField onChange={setQuery} placeholder="Search client, email, or locale" value={query} />
        <p className="text-[9px] uppercase tracking-[0.18em] text-[#7c7971]">{filtered.length} clients shown</p>
      </div>
      <div className="overflow-x-auto">
        {roleError ? <p aria-live="polite" className="border-l-2 border-[#9b6a46] bg-[#ead9c9] px-4 py-3 text-xs text-[#7b4429]">{roleError}</p> : null}
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#cbc7be] text-[8px] uppercase tracking-[0.2em] text-[#7b786f]">
              <th className="py-4 pr-4 font-medium">Client</th><th className="px-4 py-4 font-medium">Status</th><th className="px-4 py-4 font-medium">Locale</th><th className="px-4 py-4 font-medium">Orders</th><th className="px-4 py-4 font-medium">Joined</th><th className="py-4 pl-4 text-right font-medium">Lifetime value</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((customer) => (
              <tr className="border-b border-[#d2cec5] text-xs" key={customer.id}>
                <td className="py-5 pr-4">
                  <p className="font-serif text-lg">{customer.name}</p>
                  <p className="mt-1 text-[10px] text-[#77736b]">{customer.email} / {customer.id}</p>
                </td>
                <td className="px-4 py-5">
                  <label className="relative inline-block">
                    <span className="sr-only">Role for {customer.name}</span>
                    <select className="min-w-32 appearance-none border-b border-[#aaa69c] bg-transparent py-2 pr-7 text-[9px] font-semibold uppercase tracking-[0.12em] outline-none focus:border-[#777342]" onChange={(event) => void updateRole(customer.id, event.target.value as AdminCustomer["role"])} value={customer.role}>
                      <option value="CUSTOMER">Customer</option><option value="ADMIN">Administrator</option>
                    </select>
                    <AdminIcon className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2" name="chevron" />
                  </label>
                </td>
                <td className="px-4 py-5 font-semibold tracking-[0.14em]">{customer.locale}</td>
                <td className="px-4 py-5 tabular-nums">{customer.orders}</td>
                <td className="px-4 py-5 text-[#77736b]">{customer.joined}</td>
                <td className="py-5 pl-4 text-right font-serif text-base tabular-nums">{formatCurrency(customer.spent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AuditTable({ initialEvents = auditEvents }: { initialEvents?: AdminAuditEvent[] }) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("All");
  const areas = ["All", ...Array.from(new Set(initialEvents.map((event) => event.area)))];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return initialEvents.filter((event) => {
      const matchesArea = area === "All" || event.area === area;
      const matchesQuery = !needle || `${event.actor} ${event.action} ${event.subject} ${event.area}`.toLowerCase().includes(needle);
      return matchesArea && matchesQuery;
    });
  }, [area, initialEvents, query]);

  return (
    <div className="mt-8">
      <div className="grid gap-4 border-b border-[#bdb9af] pb-5 md:grid-cols-[minmax(260px,1fr)_auto] md:items-end">
        <SearchField onChange={setQuery} placeholder="Search actor, action, or subject" value={query} />
        <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Filter audit area">
          {areas.map((item) => (
            <button
              aria-pressed={area === item}
              className={`border-b py-2 text-[8px] font-semibold uppercase tracking-[0.16em] ${area === item ? "border-[#777342] text-[#20211d]" : "border-transparent text-[#7c7971]"}`}
              key={item}
              onClick={() => setArea(item)}
              type="button"
            >{item}</button>
          ))}
        </div>
      </div>
      <ol className="border-t border-[#cbc7be]">
        {filtered.map((event, index) => (
          <li className="grid gap-4 border-b border-[#d2cec5] py-5 sm:grid-cols-[44px_minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:items-center" key={event.id}>
            <span className="font-serif text-sm text-[#858178]">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em]">{event.action}</p>
              <p className="mt-2 font-serif text-lg">{event.subject}</p>
            </div>
            <div className="text-[11px] leading-5 text-[#706d66]">
              <p>{event.actor}</p><p>{event.area} / {event.time}</p>
            </div>
            <StatusPill status={event.status} />
          </li>
        ))}
      </ol>
    </div>
  );
}
