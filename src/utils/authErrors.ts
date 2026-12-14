import type { TFunction } from "i18next";

/** Turn a Firebase Auth error into a friendly, translated message (never leaks raw codes). */
export function authErrorMessage(err: any, t: TFunction): string {
  const code: string = err?.code ?? "";
  switch (code) {
    case "auth/invalid-email":
      return t("auth.errors.emailInvalid");
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      return t("auth.errors.invalidCredentials");
    case "auth/email-already-in-use":
      return t("auth.errors.emailInUse");
    case "auth/weak-password":
      return t("auth.errors.passwordShort");
    case "auth/too-many-requests":
      return t("auth.errors.tooManyRequests");
    case "auth/network-request-failed":
      return t("auth.errors.network");
    default:
      return t("auth.errors.generic");
  }
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD = 8;
