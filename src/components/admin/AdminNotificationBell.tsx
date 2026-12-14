import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  doc,
} from "firebase/firestore";
import { db } from "@/src/services/firebase";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
export default function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const q = query(
      collection(db, "adminNotifications"),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setNotifications(list);
    });

    return unsub;
  }, []);

  async function markAllRead() {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((n) =>
        updateDoc(doc(db, "adminNotifications", n.id), { read: true })
      )
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => setOpen(!open)}>
        <Ionicons name="notifications-outline" size={22} color="#fff" />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      {open && (
        <View style={styles.dropdown}>
          <View style={styles.header}>
            <Text style={styles.title}>{tr("Notifications")}</Text>
            <TouchableOpacity onPress={markAllRead}>
              <Text style={styles.markRead}>{tr("Mark all read")}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView>
            {notifications.length === 0 && (
              <Text style={styles.empty}>{tr("No notifications")}</Text>
            )}

            {notifications.map((n) => (
              <View key={n.id} style={[styles.item, !n.read && styles.unread]}>
                <Text style={styles.itemTitle}>{n.title}</Text>
                <Text style={styles.itemText}>{n.message}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: "relative" },

  badge: {
    position: "absolute",
    right: -6,
    top: -6,
    backgroundColor: "#c0392b",
    borderRadius: 10,
    paddingHorizontal: 5,
  },
  badgeText: { color: "white", fontSize: 11, fontWeight: "700" },

  dropdown: {
    position: "absolute",
    top: 36,
    right: 0,
    width: 320,
    maxHeight: 420,
    backgroundColor: "white",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 999,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    borderBottomWidth: 1,
    borderColor: tc.border,
  },

  title: { fontWeight: "700", fontSize: 16 },
  markRead: { color: "#3498db", fontWeight: "600" },

  item: {
    padding: 12,
    borderBottomWidth: 1,
    borderColor: tc.border,
  },

  unread: { backgroundColor: tc.background },

  itemTitle: { fontWeight: "700" },
  itemText: { color: tc.inkSoft, marginTop: 2 },

  empty: {
    textAlign: "center",
    padding: 20,
    color: tc.inkSoft,
  },
});
