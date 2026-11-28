import { TCartDeliveryQuote } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

export const isDeliveryQuoteReady = (
  quote: TCartDeliveryQuote | null,
  now = Date.now(),
): boolean => {
  if (quote?.status !== "available") {
    return false;
  }

  const expiresAt = Date.parse(quote.expires_at);
  return Number.isFinite(expiresAt) && expiresAt > now;
};
