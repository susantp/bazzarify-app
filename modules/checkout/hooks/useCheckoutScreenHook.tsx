import OrderDetailsComponent from "@/components/cart/checkout/OrderDetailsComponent";
import CheckoutAddressComponent from "@/components/cart/checkout/CheckoutAddressComponent";
import { useEffect, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import {
  cartAtom,
  cartDeliveryQuoteAtom,
  cartDeliveryQuoteRefreshAtom,
  cartDeliveryQuoteRequestAtom,
  selectedDeliveryAddress,
} from "@/modules/cart/atoms";
import { router } from "expo-router";
import Toast from "react-native-toast-message";
import { getDefaultAddressAtom } from "@/modules/user/atoms/addresessAtom";
import { getCartInventoryState } from "@/modules/cart/utils/getCartInventoryState";
import { userAtom } from "@/modules/auth/atoms/userAtom";
import { getCartDeliveryQuote } from "@/modules/cart/actions/cartService";
import { buildDeliveryDestinationPayload } from "@/modules/cart/utils/buildDeliveryDestinationPayload";
import { isDeliveryQuoteReady } from "@/modules/cart/utils/isDeliveryQuoteReady";
import useDeliveryQuoteReadiness from "@/modules/cart/hooks/useDeliveryQuoteReadiness";

export default function useCheckoutScreenHook() {
  const cartState = useAtomValue(cartAtom);
  const [btnLabel] = useState("Place Order");
  const selectedAddress = useAtomValue(selectedDeliveryAddress);
  const defaultAddress = useAtomValue(getDefaultAddressAtom);
  const user = useAtomValue(userAtom);
  const deliveryQuote = useAtomValue(cartDeliveryQuoteAtom);
  const setDeliveryQuote = useSetAtom(cartDeliveryQuoteAtom);
  const quoteRequest = useAtomValue(cartDeliveryQuoteRequestAtom);
  const setQuoteRequest = useSetAtom(cartDeliveryQuoteRequestAtom);
  const quoteRefreshEvent = useAtomValue(cartDeliveryQuoteRefreshAtom);
  const [quoteRefreshSequence, setQuoteRefreshSequence] = useState(0);
  const quoteReady = useDeliveryQuoteReadiness(deliveryQuote);
  const displayAddress = selectedAddress || defaultAddress;
  const cartSignature = useMemo(
    () =>
      JSON.stringify(
        (cartState?.cart?.items ?? []).map((item) => [
          item.line_id,
          item.qty_ordered,
        ]),
      ),
    [cartState?.cart?.items],
  );
  const destinationPayload = useMemo(
    () =>
      displayAddress
        ? buildDeliveryDestinationPayload(
            displayAddress,
            user?.name || "No Name",
            user?.phone || displayAddress.phone || "0000000000",
          )
        : null,
    [displayAddress, user?.name, user?.phone],
  );
  const inventoryState = getCartInventoryState(cartState?.cart ?? null);

  useEffect(() => {
    if (!cartState?.cart?.items.length || !destinationPayload) {
      setDeliveryQuote(null);
      setQuoteRequest({ status: "idle", message: null });
      return;
    }

    const controller = new AbortController();
    setDeliveryQuote(null);
    setQuoteRequest({ status: "loading", message: null });
    getCartDeliveryQuote(
      { shipping_information: destinationPayload },
      controller.signal,
    )
      .then((quote) => {
        if (controller.signal.aborted) {
          return;
        }
        setDeliveryQuote(quote);
        setQuoteRequest({ status: "idle", message: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteRequest({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Unable to refresh the delivery estimate.",
          });
        }
      });
    return () => controller.abort();
  }, [
    cartSignature,
    destinationPayload,
    cartState?.cart?.items.length,
    quoteRefreshSequence,
    quoteRefreshEvent,
    setDeliveryQuote,
    setQuoteRequest,
  ]);
  const CARDS = [
    {
      title: "address",
      id: "checkout-address",
      component: (
        <CheckoutAddressComponent defaultDeliveryAddress={displayAddress} />
      ),
    },
    // {
    //   title: "checkoutItems",
    //   id: randomUUID(),
    //   component: <OrderItem items={cart?.items} />,
    // },

    {
      title: "orderDetails",
      id: "checkout-order-details",
      component: cartState?.cart?.totals.items_count! ? (
        <OrderDetailsComponent cart={cartState?.cart} />
      ) : null,
    },
  ];
  const handleCheckout = () => {
    if (inventoryState.hasBlockingIssue) {
      Toast.show({
        position: "bottom",
        text1: "Unavailable items in cart",
        text2: "Remove out-of-stock items before continuing to payment.",
        type: "error",
      });
      return;
    }

    if (!displayAddress) {
      Toast.show({
        position: "bottom",
        text1: "Select a delivery address",
        text2: "Please choose a delivery address before checkout.",
        type: "error",
      });
      return;
    }
    if (!isDeliveryQuoteReady(deliveryQuote)) {
      Toast.show({
        position: "bottom",
        text1: "Delivery estimate needs refreshing",
        text2:
          quoteRequest.status === "loading"
            ? "Wait for the current delivery estimate."
            : "Refresh the estimate before continuing.",
        type: "error",
      });
      return;
    }
    router.push("/cart/payment");
  };
  return {
    btnLabel,
    CARDS,
    cartState,
    handleCheckout,
    inventoryState,
    deliveryQuote,
    quoteReady,
    quoteLoading: quoteRequest.status === "loading",
    quoteError: quoteRequest.message,
    refreshDeliveryQuote: () =>
      setQuoteRefreshSequence((sequence) => sequence + 1),
  };
}
