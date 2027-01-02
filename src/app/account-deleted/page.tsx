import { requestLocale } from "@/i18n/request";
import { DeletedView } from "./deleted-view";

export default async function AccountDeleted() {
  const locale = await requestLocale();
  return <DeletedView locale={locale} />;
}
