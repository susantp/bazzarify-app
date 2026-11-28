import { describe, expect, it } from "bun:test";
import { CartDeliveryQuoteSchema } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

describe("CartDeliveryQuoteSchema", () => {
  it("parses the quote token and each per-store amount/window", () => {
    const result = CartDeliveryQuoteSchema.safeParse({
      status: "available",
      reason: null,
      currency: "NPR",
      amount_minor: 425,
      stores: [
        {
          store_uuid: "11111111-1111-4111-8111-111111111111",
          amount_minor: 425,
          currency: "NPR",
          estimate_from: "2026-10-12",
          estimate_to: "2026-10-14",
          timezone: "Asia/Kathmandu",
        },
      ],
      quote_token: "opaque-server-token",
      expires_at: "2026-10-09T08:15:00+00:00",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed token and unknown state", () => {
    const result = CartDeliveryQuoteSchema.safeParse({
      status: "available",
      reason: null,
      currency: "NPR",
      amount_minor: -1,
      stores: [],
      quote_token: "",
      expires_at: "not-a-date",
    });
    expect(result.success).toBe(false);
  });
});
