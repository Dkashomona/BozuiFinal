// The real notification centre is the "Alerts" tab — this old page showed sample data.
import { Redirect } from "expo-router";

export default function ProfileNotificationsRedirect() {
  return <Redirect href="/notifications" />;
}
