// Kept for old links: the address form now lives in /profile/address.
import { Redirect } from "expo-router";

export default function CheckoutAddressRedirect() {
  return <Redirect href={{ pathname: "/profile/address", params: { next: "checkout" } }} />;
}
