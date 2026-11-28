import { useEffect, useState } from "react";
import { TCartDeliveryQuote } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";
import { isDeliveryQuoteReady } from "@/modules/cart/utils/isDeliveryQuoteReady";

export default function useDeliveryQuoteReadiness(
  quote: TCartDeliveryQuote | null,
): boolean {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (quote?.status !== "available") {
      return;
    }

    const expiresAt = Date.parse(quote.expires_at);
    const remaining = expiresAt - Date.now();
    if (!Number.isFinite(expiresAt) || remaining <= 0) {
      setNow(Date.now());
      return;
    }

    const timeout = setTimeout(() => setNow(Date.now()), remaining);
    return () => clearTimeout(timeout);
  }, [quote?.expires_at, quote?.status]);

  return isDeliveryQuoteReady(quote, now);
}
