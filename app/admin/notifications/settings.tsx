import { useEffect, useState } from "react";
import {
  View,
  Text,
  Switch,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { db } from "../../../src/services/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
export default function NotificationSettings() {
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      const ref = doc(db, "admin_settings", "notifications");
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data: any = snap.data();
        setPushEnabled(data.push ?? true);
        setEmailEnabled(data.email ?? true);
        setSmsEnabled(data.sms ?? false);
      }

      setLoading(false);
    }

    loadSettings();
  }, []);

  async function saveSettings() {
    const ref = doc(db, "admin_settings", "notifications");
    await updateDoc(ref, {
      push: pushEnabled,
      email: emailEnabled,
      sms: smsEnabled,
      updatedAt: new Date(),
    });

    alert(tr("Settings saved successfully!"));
  }

  if (loading) {
    return (
      <View style={styles.loadingBox}>
        <Text>{tr("Loading...")}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.page}>
      {/* 🔙 Back Button */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => router.push("/admin/notifications/index")}
      >
        <Text style={styles.backText}>← Back to Notifications</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{tr("Notification Settings")}</Text>

      {/* SWITCH OPTIONS */}
      <View style={styles.row}>
        <Text style={styles.label}>{tr("Enable Push Notifications")}</Text>
        <Switch value={pushEnabled} onValueChange={setPushEnabled} />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>{tr("Enable Email Notifications")}</Text>
        <Switch value={emailEnabled} onValueChange={setEmailEnabled} />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>{tr("Enable SMS Alerts")}</Text>
        <Switch value={smsEnabled} onValueChange={setSmsEnabled} />
      </View>

      {/* SAVE BUTTON */}
      <TouchableOpacity style={styles.button} onPress={saveSettings}>
        <Text style={styles.buttonText}>{tr("Save Settings")}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, backgroundColor: tc.surface, flex: 1 },

  backBtn: { marginBottom: 10, paddingVertical: 4 },
  backText: { fontSize: 16, fontWeight: "600", color: tc.primary },

  title: { fontSize: 28, fontWeight: "700", marginBottom: 20 },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: tc.border,
  },

  label: { fontSize: 16, fontWeight: "500" },

  button: {
    marginTop: 30,
    padding: 16,
    backgroundColor: tc.primary,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: { color: "white", fontSize: 17, fontWeight: "700" },

  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
});
