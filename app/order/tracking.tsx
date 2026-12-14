import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { doc, onSnapshot, collection, query, where } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";

import { db } from "../../src/services/firebase";
import { useAuth } from "@/src/store/authStore";
import AdminHeader from "../../src/components/admin/AdminHeader";
import { requestRefund } from "@/src/services/refundService";
import { useTranslation } from "react-i18next";
import { colors as tc } from "@/src/theme";

/* ----------------------------------
   TRACKING STEPS
---------------------------------- */
const STEPS = [
  { key: "pending", label: "tracking.placed", icon: "clipboard-outline" },
  { key: "paid", label: "tracking.paid", icon: "card-outline" },
  { key: "processing", label: "tracking.processing", icon: "hammer-outline" },
  { key: "shipped", label: "tracking.shipped", icon: "cube-outline" },
  { key: "delivered", label: "tracking.delivered", icon: "checkmark-circle-outline" },

  {
    key: "refund_requested",
    label: "tracking.refundRequested",
    icon: "return-up-back-outline",
    refund: true,
  },
  {
    key: "refund_processing",
    label: "tracking.refundProcessing",
    icon: "time-outline",
    refund: true,
  },
  { key: "refunded", label: "tracking.refunded", icon: "cash-outline", refund: true },
];

export default function TrackingScreen() {
  const { t } = useTranslation();
  const { orderId } = useLocalSearchParams();
  const id = Array.isArray(orderId) ? orderId[0] : orderId;

  const { currentUser } = useAuth();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<"admin" | "customer">("customer");

  /* REFUND STATE */
  const [refund, setRefund] = useState<any | null>(null);
  const [refundLoading, setRefundLoading] = useState(true);
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  /* ----------------------------------
     LOAD ROLE
  ---------------------------------- */
  useEffect(() => {
    if (!currentUser) return;

    const unsub = onSnapshot(doc(db, "users", currentUser.uid), (snap) => {
      if (snap.exists() && snap.data().role === "admin") {
        setRole("admin");
      }
    });

    return unsub;
  }, [currentUser]);

  /* ----------------------------------
     LOAD ORDER (REAL-TIME)
  ---------------------------------- */
  useEffect(() => {
    if (!id) return;

    const unsub = onSnapshot(doc(db, "orders", id), (snap) => {
      if (snap.exists()) {
        setOrder({ id: snap.id, ...snap.data() });
      }
      setLoading(false);
    });

    return unsub;
  }, [id]);

  /* ----------------------------------
     LOAD REFUND (REAL-TIME)
  ---------------------------------- */
  useEffect(() => {
    if (!currentUser || !id) return;

    const q = query(
      collection(db, "refundRequests"),
      where("orderId", "==", id),
      where("userId", "==", currentUser.uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      setRefund(
        !snap.empty ? { id: snap.docs[0].id, ...snap.docs[0].data() } : null
      );
      setRefundLoading(false);
    });

    return unsub;
  }, [currentUser, id]);

  /* ----------------------------------
     LOADING
  ---------------------------------- */
  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={tc.primary} />
        <Text style={{ marginTop: 10 }}>{t("common.loading")}</Text>
      </View>
    );
  }

  /* ----------------------------------
     PROGRESS
  ---------------------------------- */
  const fulfillmentIndex = STEPS.findIndex((s) => s.key === order.status);
  const deliveryIndex = STEPS.findIndex((s) => s.key === "delivered");

  const progressIndex = refund
    ? deliveryIndex
    : fulfillmentIndex === -1
      ? 0
      : fulfillmentIndex;

  const progress = (progressIndex + 1) / STEPS.length;

  /* ----------------------------------
     REFUND RULES
  ---------------------------------- */
  const canRequestRefund =
    !refundLoading &&
    !refund &&
    !!order.paymentIntentId &&
    ["paid", "shipped", "delivered"].includes(order.status);

  async function submitRefundRequest() {
    if (!id || !currentUser) return;

    setSubmittingRefund(true);
    try {
      await requestRefund({ orderId: id, reason: refundReason });
      setShowRefundForm(false);
    } finally {
      setSubmittingRefund(false);
    }
  }

  const refundLabel = refund?.status
    ? t(`refundStatus.${refund.status}`, { defaultValue: refund.status })
    : t("order.refundButton");

  /* ----------------------------------
     RENDER
  ---------------------------------- */
  return (
    <View style={{ flex: 1, backgroundColor: tc.surface }}>
      {/* ================= HEADER ================= */}
      {role === "admin" ? (
        <AdminHeader title={t("tracking.title")} />
      ) : (
        <View style={styles.customerHeader}>
          <TouchableOpacity
            onPress={() => router.replace("/profile/orders")} // 🔁 CHANGE IF NEEDED
            style={styles.homePill}
            activeOpacity={0.85}
          >
            <Text style={styles.homeIcon}>🏠</Text>
            <Text style={styles.homeText}>{t("tabs.home")}</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>{t("tracking.title")}</Text>

          <View style={{ width: 70 }} />
        </View>
      )}

      {/* ================= CONTENT ================= */}
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.orderId}>{t("order.number")}: {order.id}</Text>

        <View style={styles.progressBarBackground}>
          <View
            style={[styles.progressBarFill, { width: `${progress * 100}%` }]}
          />
        </View>

        {STEPS.map((step) => {
          const completed = step.refund
            ? refund?.status && step.key.includes(refund.status)
            : STEPS.findIndex((s) => s.key === step.key) <= fulfillmentIndex;

          return (
            <View key={step.key} style={styles.stepContainer}>
              <Ionicons
                name={step.icon as any}
                size={30}
                color={completed ? "#16a34a" : "#aaa"}
                style={styles.icon}
              />
              <Text style={[styles.stepLabel, completed && styles.completed]}>
                {t(step.label)}
              </Text>
            </View>
          );
        })}

        {!order.paymentIntentId && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              {t("tracking.notPaid")}
            </Text>
          </View>
        )}

        <View style={{ marginTop: 30 }}>
          {canRequestRefund ? (
            !showRefundForm ? (
              <TouchableOpacity
                onPress={() => setShowRefundForm(true)}
                style={styles.requestRefundButton}
              >
                <Text style={styles.requestRefundText}>{t("order.refundButton")}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={styles.refundLabel}>{t("order.refundPlaceholder")}</Text>
                <TextInput
                  value={refundReason}
                  onChangeText={setRefundReason}
                  multiline
                  style={styles.refundInput}
                />
                <TouchableOpacity
                  disabled={submittingRefund}
                  onPress={submitRefundRequest}
                  style={[
                    styles.confirmRefundButton,
                    submittingRefund && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.confirmRefundText}>
                    {submittingRefund ? t("common.saving") : t("order.refundConfirm")}
                  </Text>
                </TouchableOpacity>
              </>
            )
          ) : (
            <TouchableOpacity disabled style={styles.disabledRefundButton}>
              <Text style={styles.disabledRefundText}>{refundLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/* =========================== STYLES =========================== */
const styles = StyleSheet.create({
  container: { padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  customerHeader: {
    backgroundColor: tc.primary,
    paddingTop: 50,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
  },

  homePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#000",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },

  homeIcon: { fontSize: 16, marginRight: 8 },
  homeText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  orderId: { fontSize: 16, color: tc.inkSoft, marginBottom: 20 },

  progressBarBackground: {
    height: 10,
    backgroundColor: tc.border,
    borderRadius: 5,
    marginBottom: 30,
  },
  progressBarFill: {
    height: 10,
    backgroundColor: "#4CAF50",
    borderRadius: 5,
  },

  stepContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 25,
  },
  icon: { marginRight: 15 },
  stepLabel: { fontSize: 20, color: tc.inkSoft },
  completed: { fontWeight: "700", color: "#16a34a" },

  warningBox: {
    backgroundColor: tc.dangerSoft,
    padding: 14,
    borderRadius: 10,
    marginTop: 20,
  },
  warningText: { color: "#c0392b", fontWeight: "700" },

  requestRefundButton: {
    borderWidth: 1,
    borderColor: tc.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  requestRefundText: {
    color: "#c0392b",
    fontWeight: "700",
    fontSize: 16,
  },

  disabledRefundButton: {
    backgroundColor: tc.background,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  disabledRefundText: {
    color: tc.inkSoft,
    fontWeight: "700",
  },

  refundLabel: { marginBottom: 6, fontWeight: "600" },
  refundInput: {
    borderWidth: 1,
    borderColor: tc.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    marginBottom: 12,
  },

  confirmRefundButton: {
    backgroundColor: "#c0392b",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  confirmRefundText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
  },
});
