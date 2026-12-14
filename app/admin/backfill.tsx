import { View, Text, Button, Alert } from "react-native";
import { httpsCallable } from "firebase/functions";
import { functions, auth } from "@/src/services/firebase";

import { tr } from "@/src/i18n/phrases";
export default function BackfillScreen() {
  async function runBackfill() {
    try {
      if (!auth.currentUser) {
        Alert.alert(tr("Not logged in"));
        return;
      }

      const fn = httpsCallable(functions, "backfillOrders");
      const res: any = await fn();

      Alert.alert(tr("Backfill complete"), `Orders updated: ${res.data.updated}`);

      console.log("Orders updated:", res.data.updated);
    } catch (err: any) {
      console.error("Backfill error:", err);
      Alert.alert(tr("Error"), err?.message || "Backfill failed");
    }
  }

  return (
    <View style={{ padding: 24 }}>
      <Text style={{ fontSize: 18, marginBottom: 12 }}>
        {tr("Backfill Orders (Admin)")}
      </Text>
      <Button title={tr("Run Backfill")} onPress={runBackfill} />
    </View>
  );
}
