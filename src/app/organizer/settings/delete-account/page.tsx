import { deletionConfigured, deletionProof } from "@/auth/account-deletion";
import { requireOrganizerSession } from "@/auth/organizer";
import { getDeletionCopy } from "@/i18n/account-deletion";
import { localizedCatalogPath, settingsPath } from "@/i18n/routing";
import { deleteAccount, reauthenticateForDeletion } from "./actions";
import { AccountSubmit } from "./account-submit";
import styles from "./account.module.css";

export default async function Account({ searchParams }: PageProps<"/organizer/settings/delete-account">) {
  const { auth, locale, userId } = await requireOrganizerSession();
  const copy = getDeletionCopy(locale);
  const [{ status }, proof, organizer, reports] = await Promise.all([
    searchParams,
    deletionProof("confirmed"),
    auth.from("organizers").select("id").eq("user_id", userId).maybeSingle(),
    auth.from("registration_reports").select("id", { count: "exact", head: true }).eq("reported_by", userId),
  ]);
  const events = organizer.data
    ? await auth.from("events").select("id", { count: "exact", head: true }).eq("organizer_id", organizer.data.id)
    : { count: 0, error: null };
  const enabled = deletionConfigured() && !organizer.error && !events.error && !reports.error &&
    events.count !== null && reports.count !== null;
  const error = status === "reauth-failed" ? copy.reauthFailed
    : status === "confirmation-required" ? copy.confirmationRequired
      : status === "delete-failed" ? copy.failed : null;

  return (
    <main className={styles.account}>
      <a className={styles.account__back} href={localizedCatalogPath(locale, settingsPath)}>{copy.back}</a>
      <section className={styles.account__panel} aria-labelledby="account-title">
        <h1 id="account-title" className={styles.account__title}>{copy.title}</h1>
        {enabled ? <p className={styles.account__impact}>{copy.impact(events.count!, reports.count!)}</p> : <p role="alert">{copy.unavailable}</p>}
        <p>{copy.external}</p>
        <p>{copy.analytics}</p>
        {error && <p className={styles.account__error} role="alert">{error}</p>}
        {enabled && (proof === userId ? (
          <form className={styles.account__form} action={deleteAccount}>
            <p role="status">{copy.review}</p>
            <label className={styles.account__confirm}>
              <input name="confirm" type="checkbox" value="yes" required /> {copy.confirm}
            </label>
            <AccountSubmit label={copy.submit} pendingLabel={copy.pending} destructive />
          </form>
        ) : (
          <form className={styles.account__form} action={reauthenticateForDeletion}>
            <AccountSubmit label={copy.reauth} pendingLabel={copy.verifying} />
          </form>
        ))}
      </section>
    </main>
  );
}
