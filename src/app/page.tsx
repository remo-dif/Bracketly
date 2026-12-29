import { redirect } from "next/navigation";
import { preferredLocale } from "@/i18n/request";
import { CatalogPage } from "@/app/catalog-page";
import { parseCatalogFilters } from "@/catalog/filters.mts";

export default async function Page({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  if (!Object.keys(query).length && await preferredLocale() === "en") redirect("/en");
  return <CatalogPage locale="it" filters={parseCatalogFilters(query)} />;
}
