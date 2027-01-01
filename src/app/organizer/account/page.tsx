import { redirect } from "next/navigation";
import { requestLocale } from "@/i18n/request";
import { deleteAccountPath, localizedCatalogPath } from "@/i18n/routing";

export default async function AccountRedirect({ searchParams }: PageProps<"/organizer/account">) {
  const [locale, { status }] = await Promise.all([requestLocale(), searchParams]);
  const query = typeof status === "string" ? `?${new URLSearchParams({ status })}` : "";
  redirect(localizedCatalogPath(locale, deleteAccountPath + query));
}
