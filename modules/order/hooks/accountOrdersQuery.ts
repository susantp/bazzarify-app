import actionGetOrders from "@/modules/order/actions/actionGetOrders";

export const accountOrdersQueryOptions = (token: string | null) => ({
  queryKey: ["account", "orders", token] as const,
  queryFn: () => (token ? actionGetOrders(token) : Promise.resolve(null)),
  staleTime: 1000 * 60 * 5,
});
