import { SafeAreaWrapper } from "@/components/common/SafeAreaWrapper";
import ScreenHeader from "@/components/common/ScreenHeader";
import { FlatList } from "react-native";
import { Box, Button, PageContent, Text } from "@/components/design-system";
import { useBazarifyTheme } from "@/components/design-system/theme";
import CheckoutBottomActionView from "@/components/cart/checkout/CheckoutBottomActionView";
import BottomActionView from "@/modules/core/components/BottomActionView";
import useCheckoutScreenHook from "@/modules/checkout/hooks/useCheckoutScreenHook";

export default function CheckoutScreen() {
  const theme = useBazarifyTheme();
  const {
    btnLabel,
    CARDS,
    handleCheckout,
    cartState,
    inventoryState,
    deliveryQuote,
    quoteReady,
    quoteLoading,
    quoteError,
    refreshDeliveryQuote,
  } = useCheckoutScreenHook();
  return (
    <SafeAreaWrapper>
      <ScreenHeader title="Checkout" />
      <PageContent backgroundColor="surface">
        <FlatList
          contentContainerStyle={{
            rowGap: 15,
          }}
          showsVerticalScrollIndicator={false}
          style={{ padding: theme.spacing.sm }}
          data={CARDS}
          renderItem={({ item }) => item.component}
        />
        <Box gap="sm" paddingX="lg" paddingY="md">
          <Text variant="title">Delivery estimate</Text>
          {quoteLoading ? (
            <Text variant="bodyCompact">
              Refreshing delivery fees and dates…
            </Text>
          ) : quoteReady && deliveryQuote?.status === "available" ? (
            <>
              {deliveryQuote.stores.map((store) => (
                <Box
                  key={store.store_uuid}
                  direction="row"
                  justify="space-between"
                >
                  <Text variant="bodyCompact">
                    {`Expected ${store.estimate_from} – ${store.estimate_to}`}
                  </Text>
                  <Text variant="bodyCompact" color="primary">
                    {`Rs. ${(store.amount_minor / 100).toFixed(2)}`}
                  </Text>
                </Box>
              ))}
              <Text variant="caption">
                Estimate is confirmed for this address and cart.
              </Text>
            </>
          ) : (
            <>
              <Text variant="bodyCompact" color="danger">
                {quoteError ||
                  (deliveryQuote?.status === "available"
                    ? "Delivery estimate expired. Refresh it before continuing."
                    : deliveryQuote?.reason) ||
                  "Choose an address to calculate delivery."}
              </Text>
              {quoteError || deliveryQuote ? (
                <Button
                  variant="secondary"
                  size="sm"
                  label="Refresh estimate"
                  onPress={refreshDeliveryQuote}
                />
              ) : null}
            </>
          )}
        </Box>
      </PageContent>
      {cartState?.cart?.items.length! > 0 ? (
        <BottomActionView>
          <CheckoutBottomActionView
            totalPrice={
              (cartState?.cart?.totals.grand_total || 0) +
              (quoteReady && deliveryQuote?.status === "available"
                ? deliveryQuote.amount_minor / 100
                : 0)
            }
            btnLabel={btnLabel}
            deliveryPrice={
              quoteReady && deliveryQuote?.status === "available"
                ? deliveryQuote.amount_minor / 100
                : undefined
            }
            handlePress={handleCheckout}
            disabled={
              inventoryState.hasBlockingIssue ||
              quoteLoading ||
              !quoteReady ||
              deliveryQuote?.status !== "available"
            }
            helperText={
              inventoryState.hasBlockingIssue
                ? "Remove unavailable items before continuing to payment."
                : quoteLoading
                  ? "Delivery costs are being refreshed."
                  : !quoteReady || deliveryQuote?.status !== "available"
                    ? (deliveryQuote?.status === "available"
                        ? "Delivery estimate expired. Refresh it before continuing."
                        : deliveryQuote?.reason) ||
                      quoteError ||
                      "A valid delivery estimate is required."
                    : null
            }
          />
        </BottomActionView>
      ) : null}
    </SafeAreaWrapper>
  );
}
