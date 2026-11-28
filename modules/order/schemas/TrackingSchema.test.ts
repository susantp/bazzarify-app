import { describe, expect, it } from "bun:test";
import { DeliveryPromiseSchema } from "./TrackingSchema";

describe("DeliveryPromiseSchema", () => {
  it("accepts the public historical date window", () => {
    expect(
      DeliveryPromiseSchema.safeParse({
        estimate_from: "2026-12-01",
        estimate_to: "2026-12-03",
        timezone: "Asia/Kathmandu",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid dates and private snapshot fields", () => {
    expect(
      DeliveryPromiseSchema.safeParse({
        estimate_from: "2026-02-30",
        estimate_to: "2026-03-03",
        timezone: "Asia/Kathmandu",
      }).success,
    ).toBe(false);
    expect(
      DeliveryPromiseSchema.safeParse({
        estimate_from: "2026-12-01",
        estimate_to: "2026-12-03",
        timezone: "Asia/Kathmandu",
        amount_minor: 320,
      }).success,
    ).toBe(false);
  });
});
