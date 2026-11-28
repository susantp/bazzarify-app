import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { BazarifyThemeProvider } from "@/components/design-system/theme";
import CheckoutScreen from "@/app/(private)/(tabs)/cart/checkout";
import useCheckoutScreenHook from "@/modules/checkout/hooks/useCheckoutScreenHook";
import { isDeliveryQuoteReady } from "@/modules/cart/utils/isDeliveryQuoteReady";

const mockUseCheckoutScreenHook = jest.mocked(useCheckoutScreenHook);
const mockRefreshDeliveryQuote = jest.fn();

jest.mock("@/components/common/SafeAreaWrapper", () => ({
  SafeAreaWrapper: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
jest.mock("@/components/common/ScreenHeader", () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => {
    const { Text } = jest.requireActual("react-native");

    return <Text>{title}</Text>;
  },
}));
jest.mock(
  "@/components/cart/checkout/CheckoutBottomActionView",
  () => () => null,
);
jest.mock("@/modules/core/components/BottomActionView", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("@/modules/checkout/hooks/useCheckoutScreenHook", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    btnLabel: "Continue",
    CARDS: [],
    handleCheckout: jest.fn(),
    cartState: { cart: { items: [] } },
    inventoryState: { hasBlockingIssue: false },
    deliveryQuote: null,
    quoteReady: false,
    quoteLoading: false,
    quoteError: null,
    refreshDeliveryQuote: jest.fn(),
  })),
}));

describe("CheckoutScreen", () => {
  beforeEach(() => {
    mockUseCheckoutScreenHook.mockReturnValue({
      btnLabel: "Continue",
      CARDS: [],
      handleCheckout: jest.fn(),
      cartState: { cart: { items: [], totals: { grand_total: 0 } } } as never,
      inventoryState: {
        blockedItems: [],
        maxedItems: [],
        lowStockItems: [],
        hasBlockingIssue: false,
      },
      deliveryQuote: null,
      quoteReady: false,
      quoteLoading: false,
      quoteError: null,
      refreshDeliveryQuote: mockRefreshDeliveryQuote,
    });
    mockRefreshDeliveryQuote.mockClear();
  });

  it("treats delivery quotes as ready only before their expiry time", () => {
    const quote = {
      status: "available",
      expires_at: "2026-11-28T12:15:00.000Z",
    } as never;

    expect(
      isDeliveryQuoteReady(quote, Date.parse("2026-11-28T12:14:59.999Z")),
    ).toBe(true);
    expect(
      isDeliveryQuoteReady(quote, Date.parse("2026-11-28T12:15:00.000Z")),
    ).toBe(false);
  });

  it("keeps the checkout surface mounted when the cart is empty", async () => {
    const screen = await render(
      <BazarifyThemeProvider>
        <CheckoutScreen />
      </BazarifyThemeProvider>,
    );

    expect(screen.getByText("Checkout")).toBeTruthy();
  });

  it("hides an expired delivery fee and exposes estimate refresh", async () => {
    mockUseCheckoutScreenHook.mockReturnValue({
      btnLabel: "Continue",
      CARDS: [],
      handleCheckout: jest.fn(),
      cartState: {
        cart: { items: [{}], totals: { grand_total: 10 } },
      } as never,
      inventoryState: {
        blockedItems: [],
        maxedItems: [],
        lowStockItems: [],
        hasBlockingIssue: false,
      },
      deliveryQuote: {
        status: "available",
        reason: null,
        currency: "NPR",
        amount_minor: 250,
        stores: [
          {
            store_uuid: "store-1",
            amount_minor: 250,
            currency: "NPR",
            estimate_from: "2026-11-30",
            estimate_to: "2026-12-01",
          },
        ],
        quote_token: "expired-token",
        expires_at: new Date(Date.now() - 1_000).toISOString(),
      } as never,
      quoteReady: false,
      quoteLoading: false,
      quoteError: null,
      refreshDeliveryQuote: mockRefreshDeliveryQuote,
    });

    const screen = await render(
      <BazarifyThemeProvider>
        <CheckoutScreen />
      </BazarifyThemeProvider>,
    );

    expect(
      screen.getByText(
        "Delivery estimate expired. Refresh it before continuing.",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText("Estimate is confirmed for this address and cart."),
    ).toBeNull();
    expect(screen.queryByText("Rs. 2.50")).toBeNull();
    fireEvent.press(screen.getByText("Refresh estimate"));
    expect(mockRefreshDeliveryQuote).toHaveBeenCalledTimes(1);
  });
});
