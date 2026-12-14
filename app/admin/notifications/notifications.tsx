import { View, Text, StyleSheet, Switch, ScrollView } from "react-native";
import { useEffect, useState } from "react";
import { db } from "@/src/services/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import AdminHeader from "@/src/components/admin/AdminHeader";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
const CATEGORIES = [
  { key: "order_created", label: "New Orders" },
  { key: "refund_requested", label: "Refund Requests" },
  { key: "review_added", label: "Product Reviews" },
  { key: "user_signup", label: "New Users" },
  { key: "order_status_changed", label: "Order Status Updates" },
];

export default function NotificationSettings() {
  const [settings, setSettings] = useState<any>({});

  useEffect(() => {
    getDoc(doc(db, "adminSettings", "notifications")).then((snap) => {
      if (snap.exists()) setSettings(snap.data());
    });
  }, []);

  async function toggle(category: string, field: string, value: boolean) {
    const ref = doc(db, "adminSettings", "notifications");

    await updateDoc(ref, {
      [`${category}.${field}`]: value,
    });

    setSettings((prev: any) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [field]: value,
      },
    }));
  }

  return (
    <View style={{ flex: 1, backgroundColor: tc.background }}>
      <AdminHeader title={tr("Notification Settings")} />

      <ScrollView style={styles.page}>
        {CATEGORIES.map((cat) => {
          const cfg = settings[cat.key] || {};

          return (
            <View key={cat.key} style={styles.card}>
              <Text style={styles.title}>{tr(cat.label)}</Text>

              <Row
                label={tr("Enable")}
                value={!!cfg.enabled}
                onChange={(v) => toggle(cat.key, "enabled", v)}
              />

              <Row
                label={tr("Dashboard")}
                value={!!cfg.ui}
                onChange={(v) => toggle(cat.key, "ui", v)}
              />

              <Row
                label="Push"
                value={!!cfg.push}
                onChange={(v) => toggle(cat.key, "push", v)}
              />

              <Row
                label="Email"
                value={!!cfg.email}
                onChange={(v) => toggle(cat.key, "email", v)}
              />

              <Row
                label="Slack"
                value={!!cfg.slack}
                onChange={(v) => toggle(cat.key, "slack", v)}
              />

              <Row
                label={tr("Sound")}
                value={!!cfg.sound}
                onChange={(v) => toggle(cat.key, "sound", v)}
              />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Row({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16 },

  card: {
    backgroundColor: tc.surface,
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 10,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },

  label: {
    fontSize: 15,
    color: tc.ink,
  },
});
