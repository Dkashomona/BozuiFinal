import { Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { router, type Href } from "expo-router";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
function Card({ title, route }: { title: string; route: Href }) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => router.push(route)}>
      <Text style={styles.cardTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

export default function AnalyticsDashboard() {
  return (
    <ScrollView style={styles.page}>
      {/* 🔙 BACK BUTTON */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => router.push("/admin")}
      >
        <Text style={styles.backBtnText}>← Back to Admin Panel</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{tr("Analytics Dashboard")}</Text>

      <Card title={tr("Sales Analytics")} route="/admin/analytics/sales" />
      <Card title={tr("Top Products")} route="/admin/analytics/products" />
      <Card title={tr("Customer Analytics")} route="/admin/analytics/customers" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 20, backgroundColor: tc.surface },

  // 🔙 Back Button
  backBtn: {
    paddingVertical: 10,
    marginBottom: 15,
  },
  backBtnText: {
    fontSize: 16,
    color: tc.primary,
    fontWeight: "600",
  },

  title: { fontSize: 28, fontWeight: "bold", marginBottom: 20 },

  card: {
    backgroundColor: tc.primary,
    padding: 18,
    borderRadius: 14,
    marginBottom: 15,
  },
  cardTitle: { color: "white", fontWeight: "700", fontSize: 18 },
});
