import { Stack } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { ordersState } from "@/modules/order/atoms/ordersState";
import { orderStatusesState } from "@/modules/order/atoms/orderStatusesState";
import actionGetOrderStatuses from "@/modules/order/actions/actionGetOrderStatuses";
import { tokenAtom } from "@/modules/auth/atoms/tokenAtom";
import { authStatusAtom } from "@/modules/auth/atoms/authStatusAtom";
import { accountOrdersQueryOptions } from "@/modules/order/hooks/accountOrdersQuery";

const Layout = () => {
  const authStatus = useAtomValue(authStatusAtom);
  const token = useAtomValue(tokenAtom);
  const isAuthenticated = authStatus === "authenticated";
  const setOrders = useSetAtom(ordersState);
  const setOrderStatuses = useSetAtom(orderStatusesState);
  const previousToken = useRef(token);
  const { data } = useQuery({
    ...accountOrdersQueryOptions(token),
    enabled: isAuthenticated && Boolean(token),
  });
  const { data: statuses } = useQuery({
    queryKey: ["account", "order-statuses", token],
    queryFn: async () => {
      if (!token) {
        return [];
      }
      return actionGetOrderStatuses(token);
    },
    enabled: isAuthenticated,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (previousToken.current !== token) {
      previousToken.current = token;
      setOrders(null);
      setOrderStatuses([]);
    }
    if (data !== undefined) {
      setOrders(data);
    }
  }, [data, setOrderStatuses, setOrders, token]);
  useEffect(() => {
    if (statuses !== undefined) {
      setOrderStatuses(statuses);
    }
  }, [setOrderStatuses, statuses]);

  return (
    <Stack>
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="editProfile" options={{ headerShown: false }} />
      <Stack.Screen name="setting" options={{ headerShown: false }} />
      <Stack.Screen name="order/index" options={{ headerShown: false }} />
      <Stack.Screen name="order/[status]" options={{ headerShown: false }} />
      <Stack.Screen name="order/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen
        name="order/[id]/tracking"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="order/[id]/return" options={{ headerShown: false }} />
      <Stack.Screen name="voucherCenter" options={{ headerShown: false }} />
      <Stack.Screen name="message/index" options={{ headerShown: false }} />
      <Stack.Screen name="message/inbox" options={{ headerShown: false }} />
      <Stack.Screen
        name="message/activities"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="message/promotions"
        options={{ headerShown: false }}
      />
    </Stack>
  );
};

export default Layout;
