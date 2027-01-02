import { requestLocale } from "@/i18n/request";
import { MissingView } from "./missing-view";

export default async function NotFound() {
  const locale = await requestLocale();
  return <MissingView locale={locale} />;
}
