/* Theme preference storage (iOS / Android): synchronous, so the right
   palette is known before any screen's styles are created. */
import Storage from "expo-sqlite/kv-store";

const KEY = "bozuishop.theme";

export function readThemePref(): string | null {
  try {
    return Storage.getItemSync(KEY);
  } catch {
    return null;
  }
}

export function writeThemePref(value: string) {
  try {
    Storage.setItemSync(KEY, value);
  } catch {
    /* ignore */
  }
}
