import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider, createStore } from "jotai";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { BazarifyThemeProvider } from "@/components/design-system/theme";
import { authSessionAtom } from "@/modules/auth/atoms/authSessionAtom";
import actionGetOrders from "@/modules/order/actions/actionGetOrders";
import type { TGetOrdersResponsePayload } from "@/modules/order/schemas/responsePayloads/GetOrdersResponsePayload";
import OrderDetailsPage from "@/app/(private)/(tabs)/account/order/[id]";

const mockRouteParams: { id: string } = { id: "missing" };

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockRouteParams,
  router: { push: jest.fn(), replace: jest.fn() },
}));
jest.mock("@/modules/order/actions/actionGetOrders", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/components/account/order/OrderedItem", () => ({
  __esModule: true,
  default: ({ item }: { item: { name: string } }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{item.name}</Text>;
  },
}));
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

const mockedGetOrders = jest.mocked(actionGetOrders);
const mockedRouter = jest.mocked(router);
const orderUuid = "01a22c39-63e8-726b-bbe7-4e60916d2461";
const order = {
  uuid: orderUuid,
  order_number: "ORD-20261203-TEST",
  status: "draft",
  placed_at: "2026-12-03T00:00:00+05:45",
  items: [
    {
      uuid: "9a29b9ae-9676-4c18-a91a-6e0f44d66b23",
      name: "QA Product",
      qty_ordered: 1,
      qty_refunded: 0,
      refund_cases: [],
    },
  ],
};

const renderOrderDetails = async (cachedOrders?: TGetOrdersResponsePayload) => {
  const store = createStore();
  store.set(authSessionAtom, {
    phase: "authenticated",
    token: "synthetic-buyer-token",
    user: null,
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  if (cachedOrders !== undefined) {
    queryClient.setQueryData(
      ["account", "orders", "synthetic-buyer-token"],
      cachedOrders,
    );
  }

  const result = await render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BazarifyThemeProvider>
          <OrderDetailsPage />
        </BazarifyThemeProvider>
      </QueryClientProvider>
    </Provider>,
  );

  return { ...result, queryClient };
};

describe("OrderDetailsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams.id = "missing";
  });

  it("waits for account orders before rendering a recent-order target", async () => {
    let resolveOrders!: (value: TGetOrdersResponsePayload) => void;
    mockedGetOrders.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOrders = resolve;
      }) as Promise<TGetOrdersResponsePayload>,
    );
    mockRouteParams.id = encodeURIComponent(orderUuid);

    const { queryClient, unmount } = await renderOrderDetails();

    expect(screen.getByText("Loading order details...")).toBeTruthy();
    expect(screen.queryByText("Order not found.")).toBeNull();

    await act(async () => {
      resolveOrders({
        orders: { data: [order] },
      } as unknown as TGetOrdersResponsePayload);
    });

    expect(await screen.findByText("QA Product")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Track Order" })).toBeTruthy();
    expect(screen.queryByText("Order not found.")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Track Order" }));
    expect(mockedRouter.push).toHaveBeenCalledWith({
      pathname: "/account/order/[id]/tracking",
      params: { id: orderUuid },
    });

    unmount();
    queryClient.clear();
  });

  it("shows not found only after a successful orders response confirms the miss", async () => {
    mockedGetOrders.mockResolvedValueOnce({
      orders: { data: [] },
    } as unknown as TGetOrdersResponsePayload);
    const { queryClient, unmount } = await renderOrderDetails();

    expect(await screen.findByText("Order not found.")).toBeTruthy();

    unmount();
    queryClient.clear();
  });

  it.each([
    ["a null payload", null],
    ["a null order list", { orders: null }],
    ["a null page row list", { orders: { data: null } }],
  ])("shows an unavailable state for %s", async (_description, response) => {
    mockedGetOrders.mockResolvedValueOnce(
      response as unknown as TGetOrdersResponsePayload,
    );
    const { queryClient, unmount } = await renderOrderDetails();

    expect(await screen.findByText("Order list is unavailable.")).toBeTruthy();
    expect(screen.queryByText("Order not found.")).toBeNull();

    unmount();
    queryClient.clear();
  });

  it("shows a load error instead of treating a failed request as a missing order", async () => {
    mockedGetOrders.mockRejectedValueOnce(new Error("Network unavailable"));
    const { queryClient, unmount } = await renderOrderDetails();

    expect(
      await screen.findByText("Unable to load order details."),
    ).toBeTruthy();
    expect(screen.queryByText("Order not found.")).toBeNull();

    unmount();
    queryClient.clear();
  });

  it("keeps a matched cached order visible when background refresh fails", async () => {
    mockedGetOrders.mockRejectedValueOnce(new Error("Network unavailable"));
    const cachedOrders = {
      orders: { data: [order] },
    } as unknown as TGetOrdersResponsePayload;
    mockRouteParams.id = orderUuid;

    const { queryClient, unmount } = await renderOrderDetails(cachedOrders);
    await act(async () => {
      await queryClient.refetchQueries({
        queryKey: ["account", "orders", "synthetic-buyer-token"],
        type: "active",
      });
    });
    expect(mockedGetOrders).toHaveBeenCalledTimes(1);

    expect(screen.getByText("QA Product")).toBeTruthy();
    expect(screen.queryByText("Unable to load order details.")).toBeNull();
    expect(screen.queryByText("Order not found.")).toBeNull();

    unmount();
    queryClient.clear();
  });

  it("shows refresh failure rather than a confirmed miss when the cached page lacks the row", async () => {
    mockedGetOrders.mockRejectedValueOnce(new Error("Network unavailable"));
    const cachedOrders = {
      orders: { data: [] },
    } as unknown as TGetOrdersResponsePayload;

    const { queryClient, unmount } = await renderOrderDetails(cachedOrders);
    await act(async () => {
      await queryClient.refetchQueries({
        queryKey: ["account", "orders", "synthetic-buyer-token"],
        type: "active",
      });
    });
    expect(mockedGetOrders).toHaveBeenCalledTimes(1);

    expect(
      await screen.findByText("Unable to load order details."),
    ).toBeTruthy();
    expect(screen.queryByText("Order not found.")).toBeNull();

    unmount();
    queryClient.clear();
  });
});
