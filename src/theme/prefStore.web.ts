/* Theme preference storage (web): localStorage is synchronous. */
const KEY = "bozuishop.theme";

export function readThemePref(): string | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  } catch {
    return null;
  }
}

export function writeThemePref(value: string) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* ignore */
  }
}
