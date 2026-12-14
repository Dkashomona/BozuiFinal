// Kept for old links: review and payment now happen on /checkout.
import { Redirect } from "expo-router";

export default function CheckoutConfirmRedirect() {
  return <Redirect href="/checkout" />;
}
