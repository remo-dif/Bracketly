import { CatalogPage } from "@/app/catalog-page";
import { parseCatalogFilters } from "@/catalog/filters.mts";

export default async function Page({ searchParams }: PageProps<"/">) {
  return <CatalogPage locale="it" filters={parseCatalogFilters(await searchParams)} />;
}
