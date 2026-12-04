import React from "react";
import {
  act,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react-native";
import { Provider, createStore } from "jotai";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { router } from "expo-router";
import { ConsumerProxyRequestError } from "@/modules/core/utils/handleError";
import {
  cartDeliveryQuoteAtom,
  cartDeliveryQuoteRefreshAtom,
  selectedDeliveryAddress,
} from "@/modules/cart/atoms";
import actionPlaceOrder from "@/modules/order/actions/actionPlaceOrder";
import usePaymentScreenHook from "@/hooks/usePaymentScreenHook";
import { BazarifyThemeProvider } from "@/components/design-system/theme";
import { OrderPlacementOutcomeUnknownError } from "@/modules/order/utils/withPlacementDeadline";
import { authSessionAtom } from "@/modules/auth/atoms/authSessionAtom";

jest.mock("@sentry/react-native", () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  init: jest.fn(),
}));

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));
jest.mock("@/modules/order/actions/actionPlaceOrder", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockedPlaceOrder = jest.mocked(actionPlaceOrder);
const mockedRouter = jest.mocked(router);
const mockedToast = jest.mocked(Toast);

const makeStore = () => {
  const store = createStore();
  store.set(cartDeliveryQuoteAtom, {
    status: "available",
    reason: null,
    currency: "NPR",
    amount_minor: 250,
    stores: [],
    quote_token: "confirmed-token",
    expires_at: new Date(Date.now() + 60_000).toISOString(),
  } as never);
  store.set(selectedDeliveryAddress, {
    uuid: "7565f6d8-f6ce-4a68-a9a3-4547add51fd4",
    street: "Test Street",
    city: "Kathmandu",
    state: "Bagmati",
    zip: "44600",
    country: "Nepal",
    phone: "9800000001",
    user_uuid: "2753e352-59cb-4ff5-9781-ac35a4f1ae55",
    is_default: true,
  });
  return store;
};

const makeQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

const getConfirmOrderAction = (component: React.ReactNode): (() => void) => {
  const fragment = React.Children.only(component) as React.ReactElement<{
    children: React.ReactNode;
  }>;
  const [, bottomAction] = React.Children.toArray(fragment.props.children);
  const bottomActionChildren = (
    bottomAction as React.ReactElement<{
      children: React.ReactNode;
    }>
  ).props.children;
  const actionView = bottomActionChildren as React.ReactElement<{
    action: () => void;
  }>;
  return actionView.props.action;
};

describe("usePaymentScreenHook", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("clears a rejected quote and returns to checkout on a 409", async () => {
    mockedPlaceOrder.mockRejectedValueOnce(
      new ConsumerProxyRequestError({
        error: "Delivery costs changed",
        errorCode: 409,
      }),
    );
    const store = makeStore();
    const queryClient = makeQueryClient();
    const { result, unmount } = await renderHook(
      () => usePaymentScreenHook("cod"),
      {
        wrapper: ({ children }) => (
          <Provider store={store}>
            <QueryClientProvider client={queryClient}>
              {children}
            </QueryClientProvider>
          </Provider>
        ),
      },
    );
    const confirmOrder = getConfirmOrderAction(result.current.componentMap.cod);

    await act(async () => {
      confirmOrder();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedPlaceOrder).toHaveBeenCalledTimes(1);
    expect(store.get(cartDeliveryQuoteAtom)).toBeNull();
    expect(store.get(cartDeliveryQuoteRefreshAtom)).toBe(1);
    expect(mockedRouter.replace).toHaveBeenCalledWith("/cart/checkout");
    expect(mockedToast.show).toHaveBeenCalledWith(
      expect.objectContaining({ text1: "Delivery estimate changed" }),
    );
    unmount();
    queryClient.clear();
  });

  it("keeps the existing error path for non-conflict placement failures", async () => {
    mockedPlaceOrder.mockRejectedValueOnce(new Error("Network unavailable"));
    const store = makeStore();
    const queryClient = makeQueryClient();
    const { result, unmount } = await renderHook(
      () => usePaymentScreenHook("cod"),
      {
        wrapper: ({ children }) => (
          <Provider store={store}>
            <QueryClientProvider client={queryClient}>
              {children}
            </QueryClientProvider>
          </Provider>
        ),
      },
    );
    const confirmOrder = getConfirmOrderAction(result.current.componentMap.cod);

    await act(async () => {
      confirmOrder();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(store.get(cartDeliveryQuoteAtom)).not.toBeNull();
    expect(mockedRouter.replace).not.toHaveBeenCalledWith("/cart/checkout");
    expect(mockedToast.show).toHaveBeenCalledWith(
      expect.objectContaining({ text1: "Order could not be placed" }),
    );
    unmount();
    queryClient.clear();
  });

  it("blocks another submit when the placement outcome is unknown", async () => {
    mockedPlaceOrder.mockRejectedValueOnce(
      new OrderPlacementOutcomeUnknownError(),
    );

    const PaymentScreen = () => {
      const { componentMap } = usePaymentScreenHook("cod");
      return componentMap.cod;
    };
    const store = makeStore();
    store.set(authSessionAtom, {
      phase: "authenticated",
      token: "buyer-one-token",
      user: null,
    });
    const queryClient = makeQueryClient();
    const currentBuyerOrdersKey = [
      "account",
      "orders",
      "buyer-one-token",
    ] as const;
    const anotherBuyerOrdersKey = [
      "account",
      "orders",
      "buyer-two-token",
    ] as const;
    queryClient.setQueryData(currentBuyerOrdersKey, { orders: { data: [] } });
    queryClient.setQueryData(anotherBuyerOrdersKey, { orders: { data: [] } });
    const invalidateOrders = jest.spyOn(queryClient, "invalidateQueries");
    const screenView = await render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <BazarifyThemeProvider>
            <PaymentScreen />
          </BazarifyThemeProvider>
        </QueryClientProvider>
      </Provider>,
    );

    await fireEvent.press(
      screenView.getByRole("button", { name: "Confirm Order" }),
    );

    expect(
      await screenView.findByText(
        "Order status could not be confirmed. Check Orders before trying again.",
      ),
    ).toBeTruthy();
    expect(
      screenView.queryByRole("button", { name: "Confirm Order" }),
    ).toBeNull();
    expect(
      screenView.getByRole("button", { name: "Check Orders" }),
    ).toBeTruthy();
    expect(mockedPlaceOrder).toHaveBeenCalledTimes(1);
    expect(invalidateOrders).toHaveBeenCalledTimes(1);
    expect(invalidateOrders).toHaveBeenCalledWith({
      queryKey: currentBuyerOrdersKey,
      exact: true,
    });
    expect(invalidateOrders).not.toHaveBeenCalledWith({
      queryKey: anotherBuyerOrdersKey,
      exact: true,
    });

    await fireEvent.press(
      screenView.getByRole("button", { name: "Check Orders" }),
    );
    expect(mockedRouter.replace).toHaveBeenCalledWith("/account/order");

    screenView.unmount();
    queryClient.clear();
  });
});
