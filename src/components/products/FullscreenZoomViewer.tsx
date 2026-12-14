import React from "react";
import {
  Modal,
  ScrollView,
  Image,
  Pressable,
  Text,
  View,
  StyleSheet,
  useWindowDimensions,
  StatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  uri: string;
  onClose: () => void;
};

/**
 * Full-screen photo viewer.
 * Shown in a real Modal so it always covers the whole screen and can always
 * be closed: a ✕ button that is always visible, the Android back button, and
 * a single tap when the photo is not zoomed in.
 * Pinch-to-zoom uses the native iOS ScrollView zoom (no gesture library),
 * which cannot freeze the screen.
 */
export default function FullscreenZoomViewer({ uri, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="overFullScreen"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.root}>
        <ScrollView
          style={StyleSheet.absoluteFill}
          contentContainerStyle={{ width, height }}
          maximumZoomScale={4}
          minimumZoomScale={1}
          bouncesZoom
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          <Image
            source={{ uri }}
            style={{ width, height }}
            resizeMode="contain"
          />
        </ScrollView>

        <Pressable
          onPress={onClose}
          hitSlop={16}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[styles.closeBtn, { top: insets.top + 12 }]}
        >
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "black",
  },
  closeBtn: {
    position: "absolute",
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: "white",
    fontSize: 22,
    fontWeight: "700",
  },
});
