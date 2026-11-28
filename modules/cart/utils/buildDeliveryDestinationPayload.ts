import { TUserAddress } from "@/modules/user/schemas/UserAddress";

export type DeliveryDestinationPayload = {
  recipient_name: string;
  name: string;
  phone: string;
  address_line: string;
  street: string;
  locality: string;
  city: string;
  region: string;
  state: string;
  country: string;
  postal_code: string;
  zip: string;
};

export function buildDeliveryDestinationPayload(
  address: TUserAddress,
  recipientName: string,
  phone: string,
): DeliveryDestinationPayload {
  return {
    recipient_name: recipientName,
    name: recipientName,
    phone,
    address_line: address.street,
    street: address.street,
    locality: address.city,
    city: address.city,
    region: address.state,
    state: address.state,
    country: address.country,
    postal_code: address.zip,
    zip: address.zip,
  };
}
