import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "@/src/components/icons/Icon";
import { useCartStore } from "@/src/store/cartStore";
import { colors } from "@/src/theme";

const ICON_SIZE = Platform.OS === "web" ? 22 : 22;

export default function TabLayout() {
  const { t } = useTranslation();
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.qty, 0));

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.home"),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? "home" : "home-outline"} size={ICON_SIZE} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: t("tabs.cart"),
          tabBarBadge: cartCount > 0 ? (cartCount > 99 ? "99+" : cartCount) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary },
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? "cart" : "cart-outline"} size={ICON_SIZE} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="wishlist"
        options={{
          title: t("tabs.wishlist"),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? "heart" : "heart-outline"} size={ICON_SIZE} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: t("tabs.notifications"),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? "notifications" : "notifications-outline"} size={ICON_SIZE} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? "person" : "person-outline"} size={ICON_SIZE} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
