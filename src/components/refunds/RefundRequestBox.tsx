import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from "react-native";
import { requestRefund } from "@/src/services/refundService";
import { useTranslation } from "react-i18next";
import { colors as tc } from "@/src/theme";

type Props = {
  orderId: string;
  orderStatus: string;
  refundStatus?: string;
};

export default function RefundRequestBox({
  orderId,
  orderStatus,
  refundStatus,
}: Props) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const canRequest =
    ["paid", "delivered"].includes(orderStatus) && refundStatus !== "requested";

  if (!canRequest) return null;

  async function handleRequest() {
    setLoading(true);
    try {
      await requestRefund({
        orderId,
        reason,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t("order.refundTitle")}</Text>

      <Text style={styles.label}>{t("order.refundReason")}</Text>

      <TextInput
        value={reason}
        onChangeText={setReason}
        placeholder={t("order.refundPlaceholder")}
        multiline
        style={styles.input}
      />

      <TouchableOpacity
        onPress={handleRequest}
        disabled={loading}
        style={[styles.button, loading && { opacity: 0.6 }]}
      >
        <Text style={styles.buttonText}>
          {loading ? "REQUESTING…" : "REQUEST REFUND"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 30,
    backgroundColor: tc.surface,
    padding: 16,
    borderRadius: 14,
  },

  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 10,
  },

  label: {
    color: tc.inkSoft,
    marginBottom: 6,
  },

  input: {
    borderWidth: 1,
    borderColor: tc.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    marginBottom: 12,
  },

  button: {
    backgroundColor: "#c0392b",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
  },
});
