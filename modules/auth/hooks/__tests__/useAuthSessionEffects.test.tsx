import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { Provider } from "jotai";
import { appStore } from "@/modules/core/utils/appStore";
import { authSessionAtom } from "@/modules/auth/atoms/authSessionAtom";
import { ordersState } from "@/modules/order/atoms/ordersState";
import { orderStatusesState } from "@/modules/order/atoms/orderStatusesState";
import type { TGetOrdersResponsePayload } from "@/modules/order/schemas/responsePayloads/GetOrdersResponsePayload";
import type { TCustomerOrderStatusGroup } from "@/modules/order/schemas/CustomerOrderStatusGroupSchema";
import type { Setter } from "@/modules/core/types";
import hydrateOrderSummary from "@/modules/order/utils/hydrateOrderSummary";
import useAuthSessionEffects from "@/modules/auth/hooks/useAuthSessionEffects";

jest.mock("@sentry/react-native", () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  init: jest.fn(),
}));

jest.mock("@/modules/cart/utils/hydrateCart", () => ({
  __esModule: true,
  default: jest.fn(async () => undefined),
}));
jest.mock("@/modules/auth/utils/hydrateAddresses", () => ({
  __esModule: true,
  default: jest.fn(async () => undefined),
}));
jest.mock("@/modules/order/utils/hydrateOrderSummary", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/modules/core/utils", () => ({
  ...jest.requireActual("@/modules/core/utils"),
  subscribeOnResume: jest.fn(() => () => undefined),
}));

type PendingOrderHydration = {
  token: string;
  setOrders: Setter<TGetOrdersResponsePayload | null>;
  setOrderStatuses: Setter<TCustomerOrderStatusGroup[]>;
  resolve: () => void;
};

const mockPendingHydrations: PendingOrderHydration[] = [];
const mockedHydrateOrderSummary = jest.mocked(hydrateOrderSummary);

const makeOrders = (uuid: string) =>
  ({
    orders: { data: [{ uuid, order_number: uuid }] },
  }) as unknown as TGetOrdersResponsePayload;

const completeHydration = (
  hydration: PendingOrderHydration,
  orders: TGetOrdersResponsePayload,
) => {
  hydration.setOrders(orders);
  hydration.setOrderStatuses([]);
  hydration.resolve();
};

const session = (token: string) => ({
  phase: "authenticated" as const,
  token,
  user: null,
});

describe("useAuthSessionEffects order hydration", () => {
  beforeEach(() => {
    mockPendingHydrations.length = 0;
    mockedHydrateOrderSummary.mockImplementation(
      ({ token, setOrders, setOrderStatuses }) =>
        new Promise<void>((resolve) => {
          mockPendingHydrations.push({
            token,
            setOrders,
            setOrderStatuses,
            resolve,
          });
        }),
    );
    appStore.set(authSessionAtom, {
      phase: "bootstrapping",
      token: null,
      user: null,
    });
    appStore.set(ordersState, null);
    appStore.set(orderStatusesState, []);
  });

  it("ignores late order results from a previous or signed-out session", async () => {
    appStore.set(authSessionAtom, session("buyer-one-token"));
    const { unmount } = await renderHook(() => useAuthSessionEffects(), {
      wrapper: ({ children }) => (
        <Provider store={appStore}>{children}</Provider>
      ),
    });

    await waitFor(() => expect(mockPendingHydrations).toHaveLength(1));
    expect(mockPendingHydrations[0].token).toBe("buyer-one-token");

    await act(async () => {
      appStore.set(authSessionAtom, session("buyer-two-token"));
    });
    await waitFor(() => expect(mockPendingHydrations).toHaveLength(2));

    const buyerTwoOrders = makeOrders("buyer-two-order");
    await act(async () => {
      completeHydration(mockPendingHydrations[1], buyerTwoOrders);
    });
    expect(appStore.get(ordersState)).toBe(buyerTwoOrders);

    await act(async () => {
      completeHydration(
        mockPendingHydrations[0],
        makeOrders("buyer-one-order"),
      );
    });
    expect(appStore.get(ordersState)).toBe(buyerTwoOrders);

    await act(async () => {
      appStore.set(authSessionAtom, session("buyer-three-token"));
    });
    await waitFor(() => expect(mockPendingHydrations).toHaveLength(3));

    await act(async () => {
      appStore.set(authSessionAtom, {
        phase: "guest",
        token: null,
        user: null,
      });
      appStore.set(ordersState, null);
      completeHydration(
        mockPendingHydrations[2],
        makeOrders("buyer-three-order"),
      );
    });
    expect(appStore.get(ordersState)).toBeNull();

    unmount();
  });
});
