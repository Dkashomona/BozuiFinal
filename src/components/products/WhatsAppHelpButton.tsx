import { colors as tc } from "@/src/theme";
import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { useAdminWhatsApp } from "@/src/hooks/useAdminWhatsApp";
import { openWhatsApp } from "@/src/utils/openWhatsApp";
import { useTranslation } from "react-i18next";
import { formatPrice } from "@/src/utils/format";

type Props = {
  product: {
    id: string;
    name: string;
    price: number;
  };
  color: string | null;
  size: string | null;
};

export default function WhatsAppHelpButton({ product, color, size }: Props) {
  const { t } = useTranslation();
  const { number, loading } = useAdminWhatsApp();
  const [visible, setVisible] = useState(false);
  const [customerNumber, setCustomerNumber] = useState("");
  const [address, setAddress] = useState("");

  // ⛔ HARD GUARD
  if (loading || !number) return null;

  const adminNumber = number; // guaranteed string

  function startChat() {
    if (!color || !size) {
      Alert.alert(t("whatsapp.missingInfo"), t("product.selectOptions"));
      return;
    }

    if (!/^\d{8,15}$/.test(customerNumber)) {
      Alert.alert(t("whatsapp.invalidNumber"), t("whatsapp.numberHint"));
      return;
    }

    if (!address.trim()) {
      Alert.alert(t("whatsapp.missingAddress"), t("whatsapp.addressHint"));
      return;
    }

    const message = t("whatsapp.message", {
      name: product.name,
      color,
      size,
      price: formatPrice(product.price),
      number: customerNumber,
      address: address.trim().slice(0, 200),
    });

    setVisible(false);
    setCustomerNumber("");
    setAddress("");

    openWhatsApp(adminNumber, message);
  }

  return (
    <>
      <TouchableOpacity style={styles.button} onPress={() => setVisible(true)}>
        <Text style={styles.text}>{t("whatsapp.chat")}</Text>
      </TouchableOpacity>

      <Modal transparent visible={visible} animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.title}>{t("whatsapp.yourNumber")}</Text>

            <TextInput
              placeholder="243812345678"
              keyboardType="phone-pad"
              value={customerNumber}
              onChangeText={setCustomerNumber}
              style={styles.input}
            />

            <TextInput
              placeholder={t("whatsapp.addressPlaceholder")}
              value={address}
              onChangeText={setAddress}
              style={[styles.input, { marginTop: 10 }]}
            />

            <Text style={styles.helper}>
              {t("whatsapp.numberHelper")}
            </Text>

            <View style={styles.actions}>
              <TouchableOpacity onPress={() => setVisible(false)}>
                <Text style={styles.cancel}>{t("common.cancel")}</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={startChat}>
                <Text style={styles.confirm}>{t("common.continue")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: "#25D366",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
  },
  text: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  modal: {
    backgroundColor: "white",
    padding: 20,
    borderRadius: 14,
    width: "85%",
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: tc.border,
    borderRadius: 8,
    padding: 12,
  },
  helper: {
    fontSize: 12,
    color: tc.inkSoft,
    marginTop: 6,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  cancel: {
    color: tc.muted,
    fontWeight: "600",
  },
  confirm: {
    color: "#25D366",
    fontWeight: "700",
  },
});
