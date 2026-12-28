import Link from "next/link";
import { catalogCopy } from "@/i18n/catalog";
import { ArcadeHeader } from "../../arcade-brand";
import styles from "./event.module.css";

export default function EventNotFound() {
  return (
    <>
      <ArcadeHeader area="catalog" />
      <main className={styles.page}>
        <Link className={styles.back} href="/">{catalogCopy.backToCatalog}</Link>
        <h1>{catalogCopy.eventNotFound}</h1>
      </main>
    </>
  );
}
