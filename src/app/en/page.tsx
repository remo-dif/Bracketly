import { CatalogPage } from "@/app/catalog-page";
import { parseCatalogFilters } from "@/catalog/filters.mts";
import { messages } from "@/i18n/messages.mts";

export const metadata = { description: messages.en.description };

export default async function Page({ searchParams }: PageProps<"/en">) {
  return <CatalogPage locale="en" filters={parseCatalogFilters(await searchParams)} />;
}
