import { redirect } from "next/navigation";

// Keep old bookmarks working without a separate preferences page.
export default function NotificationSettingsRedirect() {
  redirect("/settings/profile");
}
