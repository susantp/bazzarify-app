import React from "react";
import { act, render, waitFor } from "@testing-library/react-native";
import { Provider, createStore } from "jotai";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { authSessionAtom } from "@/modules/auth/atoms/authSessionAtom";
import { ordersState } from "@/modules/order/atoms/ordersState";
import type { TGetOrdersResponsePayload } from "@/modules/order/schemas/responsePayloads/GetOrdersResponsePayload";
import actionGetOrders from "@/modules/order/actions/actionGetOrders";
import AccountLayout from "@/app/(private)/(tabs)/account/_layout";

jest.mock("expo-router", () => {
  const MockStack = Object.assign(
    ({ children }: { children: React.ReactNode }) => <>{children}</>,
    {
      Screen: () => null,
    },
  );
  return { Stack: MockStack };
});
jest.mock("@/modules/order/actions/actionGetOrders", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/modules/order/actions/actionGetOrderStatuses", () => ({
  __esModule: true,
  default: jest.fn(async () => []),
}));

const mockedGetOrders = jest.mocked(actionGetOrders);

describe("AccountLayout order-query mirror", () => {
  it("preserves confirmed rows during same-session pending and failed refresh, then clears on account switch", async () => {
    const store = createStore();
    const firstToken = "buyer-one-token";
    const existingOrders = {
      orders: { data: [] },
    } as unknown as TGetOrdersResponsePayload;
    store.set(authSessionAtom, {
      phase: "authenticated",
      token: firstToken,
      user: null,
    });
    store.set(ordersState, existingOrders);
    mockedGetOrders.mockRejectedValue(new Error("Network unavailable"));

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const screen = await render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <AccountLayout />
        </QueryClientProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(
        queryClient.getQueryState(["account", "orders", firstToken])?.status,
      ).toBe("error");
    });
    expect(store.get(ordersState)).toBe(existingOrders);

    await act(async () => {
      store.set(authSessionAtom, {
        phase: "authenticated",
        token: "buyer-two-token",
        user: null,
      });
    });
    await waitFor(() => expect(store.get(ordersState)).toBeNull());

    screen.unmount();
    queryClient.clear();
  });
});
