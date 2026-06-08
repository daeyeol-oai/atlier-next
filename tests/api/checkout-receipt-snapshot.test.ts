import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const catalog = vi.hoisted(() => ({
  getStorefrontProducts: vi.fn(() => []),
}));

vi.mock("@/lib/store/repository", () => catalog);

import { POST as checkout } from "@/app/api/checkout/mock/route";
import { createDatabase } from "@/lib/db/client";

describe("mock checkout receipt snapshot", () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    db.prepare("UPDATE products SET stock = 1 WHERE id = ?").run("prd_hida_chair");
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("keeps the last unit's order line without rebuilding it from the live catalog", async () => {
    const response = await checkout(
      new Request("https://atlier.test/api/checkout/mock", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://atlier.test",
          "idempotency-key": "last-unit-receipt-0001",
        },
        body: JSON.stringify({
          items: [{ productId: "prd_hida_chair", quantity: 1 }],
          customer: {
            email: "last-unit@example.com",
            firstName: "Last",
            lastName: "Collector",
            address: "14 Gallery Lane",
            city: "New York",
            region: "NY",
            postalCode: "10013",
            country: "US",
          },
          locale: "en",
        }),
      }),
    );
    const payload = await response.json();
    const stock = db
      .prepare("SELECT stock FROM products WHERE id = ?")
      .get("prd_hida_chair") as { stock: number };

    expect(response.status).toBe(200);
    expect(stock.stock).toBe(0);
    expect(payload.storedOrder.items).toHaveLength(1);
    expect(payload.order.quote.lines).toHaveLength(1);
    expect(payload.order.quote.lines[0]).toMatchObject({
      quantity: 1,
      lineTotalCents: payload.storedOrder.items[0].totalCents,
      product: {
        id: "prd_hida_chair",
        sku: payload.storedOrder.items[0].sku,
        name: payload.storedOrder.items[0].name,
        priceCents: payload.storedOrder.items[0].unitPriceCents,
      },
    });
    expect(catalog.getStorefrontProducts).not.toHaveBeenCalled();
  });
});
