import type { Address } from "@/src/store/authStore";

export const ADDRESS_LIMITS = {
  fullname: 80,
  phone: 20,
  street: 120,
  city: 60,
  state: 60,
  zip: 12,
  country: 56,
} as const;

export const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

/** True when the address has every field checkout needs (old free-text addresses don't count). */
export function isCompleteAddress(a: any): a is Address {
  return (
    !!a &&
    typeof a === "object" &&
    ["fullname", "phone", "street", "city", "country"].every(
      (k) => typeof a[k] === "string" && a[k].trim().length > 0
    )
  );
}

export function formatAddressLines(a: Address): string[] {
  return [
    a.fullname,
    a.street,
    [a.zip, a.city, a.state].filter(Boolean).join(" "),
    a.country,
    a.phone,
  ].filter((l) => !!l && l.trim().length > 0);
}
