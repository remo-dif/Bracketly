import { requireOrganizerSession } from "@/auth/organizer";
import { SettingsView } from "./settings-view";

export default async function Settings() {
  const { locale } = await requireOrganizerSession();
  return <SettingsView locale={locale} />;
}
