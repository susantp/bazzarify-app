// atoms/index.ts
import { atom } from "jotai";
import { TAddCartPayload } from "@/modules/cart/schemas/responsePayloads/CartResponsePayload";
import { TUserAddress } from "@/modules/user/schemas/UserAddress";
import { TCartDeliveryQuote } from "@/modules/cart/schemas/CartDeliveryQuoteSchema";

export const cartAtom = atom<TAddCartPayload | null>(null);
export const selectedDeliveryAddress = atom<TUserAddress | null>(null);
export const cartDeliveryQuoteAtom = atom<TCartDeliveryQuote | null>(null);
export const cartDeliveryQuoteRefreshAtom = atom(0);
export const cartDeliveryQuoteRequestAtom = atom<{
  status: "idle" | "loading" | "error";
  message: string | null;
}>({ status: "idle", message: null });
