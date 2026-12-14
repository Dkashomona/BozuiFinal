import i18n from "@/src/i18n";

const CURRENCY = "USD";

/** Price formatted for the current app language, e.g. "$12.50" or "12,50 $US". */
export function formatPrice(value: unknown): string {
  const n = Number(value);
  const amount = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat(i18n.language, {
      style: "currency",
      currency: CURRENCY,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

/** Date formatted for the current app language. Accepts Date, ms, ISO string or a Firestore Timestamp. */
export function formatDate(value: any, withTime = false): string {
  if (!value) return "";
  let date: Date;
  if (typeof value?.toDate === "function") date = value.toDate();
  else if (value instanceof Date) date = value;
  else if (typeof value?.seconds === "number") date = new Date(value.seconds * 1000);
  else date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "medium",
      ...(withTime ? { timeStyle: "short" } : {}),
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}
