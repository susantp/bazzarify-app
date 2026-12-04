import { Href, router } from "expo-router";
import React, { useState, useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import BottomActionView from "@/modules/core/components/BottomActionView";
import CODPaymentComponent from "@/components/cart/payment/CODPaymentComponent";
import CODPaymentBottomActionView from "@/components/cart/payment/CODPaymentBottomActionView";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { orderTotalsAfterOrderCreation } from "@/modules/order/atoms/orderTotalsAfterOrderCreation";
import {
  cartAtom,
  cartDeliveryQuoteAtom,
  cartDeliveryQuoteRefreshAtom,
  cartDeliveryQuoteRequestAtom,
  selectedDeliveryAddress,
} from "@/modules/cart/atoms";
import { userAtom } from "@/modules/auth/atoms/userAtom";
import { tokenAtom } from "@/modules/auth/atoms/tokenAtom";
import { getDefaultAddressAtom } from "@/modules/user/atoms/addresessAtom";
import actionPlaceOrder from "@/modules/order/actions/actionPlaceOrder";
import { Box, Button, Text } from "@/components/design-system";
import Toast from "react-native-toast-message";
import { getCartInventoryState } from "@/modules/cart/utils/getCartInventoryState";
import { buildDeliveryDestinationPayload } from "@/modules/cart/utils/buildDeliveryDestinationPayload";
import { isDeliveryQuoteReady } from "@/modules/cart/utils/isDeliveryQuoteReady";
import useDeliveryQuoteReadiness from "@/modules/cart/hooks/useDeliveryQuoteReadiness";
import { getActionFeedback } from "@/modules/core/utils/actionFeedback";
import { OrderPlacementOutcomeUnknownError } from "@/modules/order/utils/withPlacementDeadline";

export type PaymentMethodSection = {
  sectionTitle: string;
  methods: PaymentMethodType[];
};
export type PaymentMethodType = {
  name: string;
  icon: string;
  pathname: Href;
  id: "cod";
  voucherMsg?: string;
};
export default function usePaymentScreenHook(id?: string) {
  const [cartState, setCartState] = useAtom(cartAtom);
  const clearDeliveryQuote = useSetAtom(cartDeliveryQuoteAtom);
  const refreshDeliveryQuote = useSetAtom(cartDeliveryQuoteRefreshAtom);
  const setQuoteRequest = useSetAtom(cartDeliveryQuoteRequestAtom);
  const setOrderTotals = useSetAtom(orderTotalsAfterOrderCreation);
  const user = useAtomValue(userAtom);
  const token = useAtomValue(tokenAtom);
  const queryClient = useQueryClient();
  const selectedAddress = useAtomValue(selectedDeliveryAddress);
  const defaultDeliveryAddress = useAtomValue(getDefaultAddressAtom);
  const deliveryAddress = selectedAddress || defaultDeliveryAddress;
  const deliveryQuote = useAtomValue(cartDeliveryQuoteAtom);
  const quoteReady = useDeliveryQuoteReadiness(deliveryQuote);
  const [isPending, startTransition] = useTransition();
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const inventoryState = getCartInventoryState(cartState?.cart ?? null);
  const codPaymentFee = cartState?.cart?.totals.payment_fee || 0;

  const handleCODPayment = () => {
    if (inventoryState.hasBlockingIssue) {
      Toast.show({
        type: "error",
        text1: "Unavailable items in cart",
        text2: "Remove out-of-stock items before placing the order.",
        position: "bottom",
      });
      router.replace("/cart/checkout");
      return;
    }

    if (!deliveryAddress) {
      Toast.show({
        type: "error",
        text1: "Delivery address missing !",
        text2: "Please add a delivery address before placing the order.",
        position: "bottom",
      });
      router.replace("/cart/checkout");
      return;
    }
    if (
      deliveryQuote?.status !== "available" ||
      !isDeliveryQuoteReady(deliveryQuote)
    ) {
      Toast.show({
        type: "error",
        text1: "Delivery estimate expired",
        text2: "Refresh the delivery estimate before confirming this order.",
        position: "bottom",
      });
      router.replace("/cart/checkout");
      return;
    }
    const confirmedQuote = deliveryQuote;
    startTransition(async () => {
      try {
        const response = await actionPlaceOrder({
          shippingInformation: buildDeliveryDestinationPayload(
            deliveryAddress,
            user?.name || "No Name",
            user?.phone || deliveryAddress.phone || "0000000000",
          ),
          deliveryQuoteToken: confirmedQuote.quote_token,
        });
        if (response?.cart === null) {
          setCartState(response?.cart);
          clearDeliveryQuote(null);
        }
        setOrderTotals(response?.orderTotals || null);
        Toast.show({
          type: "success",
          text1: "Your order is processing.",
          position: "bottom",
        });
        router.replace("/");
      } catch (error) {
        if (error instanceof OrderPlacementOutcomeUnknownError) {
          if (token) {
            void queryClient.invalidateQueries({
              queryKey: ["account", "orders", token],
              exact: true,
            });
          }
          setOutcomeUnknown(true);
          Toast.show({
            type: "error",
            text1: "Order status could not be confirmed",
            text2: "Check Orders before trying again.",
            position: "bottom",
          });
          return;
        }

        if (getActionFeedback(error).errorCode === 409) {
          clearDeliveryQuote(null);
          setQuoteRequest({ status: "error", message: null });
          refreshDeliveryQuote((current) => current + 1);
          Toast.show({
            type: "error",
            text1: "Delivery estimate changed",
            text2:
              "Review the refreshed delivery amount before placing your order.",
            position: "bottom",
          });
          router.replace("/cart/checkout");
          return;
        }

        const message =
          error instanceof Error ? error.message : "Unable to place order.";
        Toast.show({
          type: "error",
          text1: "Order could not be placed",
          text2: message,
          position: "bottom",
        });
      }
    });
  };

  const componentMap: Record<PaymentMethodType["id"], React.ReactNode> = {
    cod: (
      <>
        <CODPaymentComponent />
        <BottomActionView>
          {!isPending && !outcomeUnknown ? (
            <CODPaymentBottomActionView
              action={handleCODPayment}
              actionBtn="Confirm Order"
              cashPaymentFee={codPaymentFee}
              totalPrice={
                (cartState?.cart?.totals.grand_total || 0) +
                (quoteReady && deliveryQuote?.status === "available"
                  ? deliveryQuote.amount_minor / 100
                  : 0) +
                codPaymentFee
              }
              subTotalPrice={
                (cartState?.cart?.totals.grand_total || 0) +
                (quoteReady && deliveryQuote?.status === "available"
                  ? deliveryQuote.amount_minor / 100
                  : 0)
              }
            />
          ) : isPending ? (
            <Text>Placing Order...</Text>
          ) : (
            <Box gap="md" paddingX="lg" paddingY="huge">
              <Text variant="bodyCompact" color="textMuted">
                Order status could not be confirmed. Check Orders before trying
                again.
              </Text>
              <Button
                label="Check Orders"
                onPress={() => router.replace("/account/order")}
              />
            </Box>
          )}
        </BottomActionView>
      </>
    ),
  };
  const CODPayPaymentMethod: PaymentMethodType = {
    id: "cod",
    name: "Cash On Delivery",
    icon: "cash_on_delivery_icon",
    pathname: "/cart/paymentScreen/cod",
    voucherMsg: "Pay the cash-on-delivery amount when your order arrives.",
  };
  const paymentMethodSections: PaymentMethodSection[] = [
    {
      sectionTitle: "Available payment method",
      methods: [CODPayPaymentMethod],
    },
  ];
  const paymentMethodById: PaymentMethodType | undefined = paymentMethodSections
    .flatMap((section) => section.methods)
    .find((method) => method.id === id);

  return {
    paymentMethodSections,
    paymentMethodById,
    componentMap,
    cartState,
    inventoryState,
    deliveryQuote,
    quoteReady,
  };
}
