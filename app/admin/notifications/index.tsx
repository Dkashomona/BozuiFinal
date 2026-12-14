import { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Pressable,
} from "react-native";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { db } from "@/src/services/firebase";
import AdminHeader from "@/src/components/admin/AdminHeader";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
/* ============================
   TYPES
============================ */
type AdminNotification = {
  id: string;
  title: string;
  message: string;
  category: string;
  read: boolean;
  createdAt?: any;
  orderId?: string;
  requestId?: string;
  userId?: string;
};

/* ============================
   DATE HELPERS
============================ */
function formatDate(ts: any) {
  if (!ts?.toDate) return "";
  return ts.toDate().toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function groupByDay(ts: any) {
  if (!ts?.toDate) return "Earlier";

  const d = ts.toDate();
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return "Earlier";
}

/* ============================
   NAVIGATION (TYPED SAFE)
============================ */
function goToNotificationTarget(n: AdminNotification) {
  let href: Href;

  switch (n.category) {
    case "refund_requested":
      if (n.requestId) {
        href = `/admin/refunds/${n.requestId}` as Href;
        break;
      }
      if (n.orderId) {
        href = `/admin/orders/${n.orderId}` as Href;
        break;
      }
      return;

    case "order_created":
    case "order_status_changed":
      if (n.orderId) {
        href = `/admin/orders/${n.orderId}` as Href;
        break;
      }
      return;

    case "review_added":
      href = "/admin/reviews";
      break;

    case "user_signup":
      href = "/admin/customers";
      break;

    default:
      href = "/admin/notifications";
  }

  router.push(href);
}

/* ============================
   COMPONENT
============================ */
export default function AdminNotificationIndex() {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);

  /* ----------------------------
     LOAD NOTIFICATIONS
  ---------------------------- */
  useEffect(() => {
    const q = query(
      collection(db, "adminNotifications"),
      orderBy("createdAt", "desc"),
    );

    return onSnapshot(q, (snap) => {
      setNotifications(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminNotification, "id">),
        })),
      );
      setLoading(false);
    });
  }, []);

  /* ----------------------------
     MARK READ / UNREAD
  ---------------------------- */
  async function markRead(id: string, read = true) {
    await updateDoc(doc(db, "adminNotifications", id), { read });
  }

  async function markAllRead() {
    const batch = writeBatch(db);
    notifications.forEach((n) => {
      if (!n.read) {
        batch.update(doc(db, "adminNotifications", n.id), { read: true });
      }
    });
    await batch.commit();
  }

  /* ----------------------------
     GROUP BY DAY
  ---------------------------- */
  const grouped = notifications.reduce<Record<string, AdminNotification[]>>(
    (acc, n) => {
      const key = groupByDay(n.createdAt);
      acc[key] ??= [];
      acc[key].push(n);
      return acc;
    },
    {},
  );

  /* ----------------------------
     LOADING
  ---------------------------- */
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={tc.primary} />
        <Text style={{ marginTop: 10 }}>{tr("Loading notifications…")}</Text>
      </View>
    );
  }

  /* ----------------------------
     RENDER
  ---------------------------- */
  return (
    <View style={{ flex: 1, backgroundColor: tc.background }}>
      <AdminHeader
        title={tr("Notifications")}
        right={
          notifications.some((n) => !n.read) ? (
            <TouchableOpacity onPress={markAllRead}>
              <Text style={styles.markAll}>{tr("Mark all read")}</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView style={styles.page}>
        {Object.entries(grouped).map(([group, items]) => (
          <View key={group}>
            <Text style={styles.group}>{group}</Text>

            {items.map((n) => (
              <NotificationCard
                key={n.id}
                n={n}
                onPress={() => {
                  markRead(n.id);
                  goToNotificationTarget(n);
                }}
                onLongPress={() => markRead(n.id, false)}
              />
            ))}
          </View>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

/* ============================
   CARD (ANIMATED)
============================ */
function NotificationCard({
  n,
  onPress,
  onLongPress,
}: {
  n: AdminNotification;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const fade = useRef(new Animated.Value(n.read ? 1 : 0.85)).current;

  useEffect(() => {
    Animated.timing(fade, {
      toValue: n.read ? 1 : 0.85,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [n.read]);

  return (
    <Animated.View style={{ opacity: fade }}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessible
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          !n.read && styles.unreadCard,
          pressed && { opacity: 0.9 },
        ]}
      >
        <Ionicons
          name={iconForCategory(n.category)}
          size={24}
          color={n.read ? "#999" : "#e67e22"}
          style={{ marginRight: 14 }}
        />

        <View style={{ flex: 1 }}>
          <Text style={[styles.title, !n.read && styles.unreadTitle]}>
            {n.title}
          </Text>

          <Text style={styles.message}>{n.message}</Text>
          <Text style={styles.date}>{formatDate(n.createdAt)}</Text>
          <Text style={styles.meta}>{formatCategory(n.category)}</Text>
        </View>

        {!n.read && <View style={styles.dot} />}
      </Pressable>
    </Animated.View>
  );
}

/* ============================
   HELPERS
============================ */
function iconForCategory(category: string) {
  switch (category) {
    case "order_created":
      return "cart-outline";
    case "refund_requested":
      return "return-up-back-outline";
    case "review_added":
      return "chatbubble-ellipses-outline";
    case "user_signup":
      return "person-add-outline";
    case "order_status_changed":
      return "sync-outline";
    default:
      return "notifications-outline";
  }
}

function formatCategory(cat: string) {
  return cat.replace(/_/g, " ").toUpperCase();
}

/* ============================
   STYLES
============================ */
const styles = StyleSheet.create({
  page: { padding: 16 },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  markAll: {
    color: "#fff",
    fontWeight: "700",
    marginRight: 10,
  },

  group: {
    fontSize: 14,
    fontWeight: "800",
    color: tc.inkSoft,
    marginVertical: 10,
  },

  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: tc.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: tc.border,
  },

  unreadCard: {
    borderColor: tc.primary,
    backgroundColor: tc.background,
  },

  title: {
    fontSize: 16,
    fontWeight: "600",
    color: tc.ink,
  },

  unreadTitle: {
    fontWeight: "800",
  },

  message: {
    marginTop: 4,
    fontSize: 14,
    color: tc.inkSoft,
  },

  date: {
    marginTop: 4,
    fontSize: 12,
    color: tc.muted,
  },

  meta: {
    marginTop: 6,
    fontSize: 12,
    color: tc.muted,
    fontWeight: "600",
  },

  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: tc.primary,
    marginLeft: 10,
    marginTop: 6,
  },
});
