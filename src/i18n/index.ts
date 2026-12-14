/* ==========================================================
   I18N — the app follows the phone's language by default.

   - On start we read the device locales (expo-localization)
     and use the first one we support.
   - Unsupported languages fall back to English.
   - The user can override the language in Profile → Language.
     The choice is saved on the device (AsyncStorage).
   - "system" means "follow the phone" again.

   To add a language: create ./locales/<code>.ts with the same
   keys as en.ts, then register it in SUPPORTED_LANGUAGES and
   in `resources` below.
========================================================== */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

import en from "./locales/en";
import fr from "./locales/fr";

export const SUPPORTED_LANGUAGES = {
  en: { nativeLabel: "English" },
  fr: { nativeLabel: "Français" },
} as const;

export type AppLanguage = keyof typeof SUPPORTED_LANGUAGES;
export type LanguagePreference = AppLanguage | "system";

export const FALLBACK_LANGUAGE: AppLanguage = "en";
const STORAGE_KEY = "bozuishop.language";

function isSupported(code?: string | null): code is AppLanguage {
  return !!code && Object.prototype.hasOwnProperty.call(SUPPORTED_LANGUAGES, code);
}

/** First phone language we support, or the fallback. */
export function getDeviceLanguage(): AppLanguage {
  try {
    for (const locale of Localization.getLocales()) {
      const code = locale.languageCode?.toLowerCase();
      if (isSupported(code)) return code;
    }
  } catch {
    // getLocales can throw in some web environments — ignore.
  }
  return FALLBACK_LANGUAGE;
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
  },
  lng: getDeviceLanguage(),
  fallbackLng: FALLBACK_LANGUAGE,
  interpolation: { escapeValue: false }, // React already escapes output
});

async function readSaved(): Promise<AppLanguage | null> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    return isSupported(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** Apply the saved override (if any). Call once at startup. */
export async function loadLanguagePreference(): Promise<LanguagePreference> {
  const saved = await readSaved();
  if (saved) {
    await i18n.changeLanguage(saved);
    return saved;
  }
  return "system";
}

export async function getLanguagePreference(): Promise<LanguagePreference> {
  return (await readSaved()) ?? "system";
}

/** Change the language. "system" goes back to following the phone. */
export async function setLanguagePreference(pref: LanguagePreference) {
  try {
    if (pref === "system") {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Not fatal: the language still changes for this session.
  }
  await i18n.changeLanguage(pref === "system" ? getDeviceLanguage() : pref);
}

export default i18n;
