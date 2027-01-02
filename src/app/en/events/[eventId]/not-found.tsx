import Link from "next/link";
import { ArcadeHeader } from "@/app/arcade-brand";
import styles from "@/app/events/[eventId]/event.module.css";
import { getCatalogCopy } from "@/i18n/catalog";

export default function EventNotFound() {
  const copy = getCatalogCopy("en");
  return (
    <>
      <ArcadeHeader area="catalog" locale="en" />
      <main className={styles.page}>
        <Link className={styles.back} href="/en">{copy.backToCatalog}</Link>
        <h1>{copy.eventNotFound}</h1>
      </main>
    </>
  );
}
