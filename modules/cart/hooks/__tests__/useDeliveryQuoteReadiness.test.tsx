import { act, renderHook } from "@testing-library/react-native";
import useDeliveryQuoteReadiness from "@/modules/cart/hooks/useDeliveryQuoteReadiness";
import { TCartDeliveryQuote } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

describe("useDeliveryQuoteReadiness", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("marks an active quote expired while the screen remains mounted", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
    const quote = {
      status: "available",
      reason: null,
      currency: "NPR",
      amount_minor: 250,
      stores: [],
      quote_token: "confirmed-token",
      expires_at: "2026-11-28T12:00:01.000Z",
    } as TCartDeliveryQuote;
    const { result, unmount } = await renderHook(() =>
      useDeliveryQuoteReadiness(quote),
    );

    expect(result.current).toBe(true);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1_000);
    });
    expect(result.current).toBe(false);
    unmount();
  });
});
