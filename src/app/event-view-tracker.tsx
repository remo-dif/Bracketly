import { CatalogViewTracker } from "./catalog-view-tracker";

export function EventViewTracker() {
  const isDevPreview = process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_GIT_COMMIT_REF === "dev";

  return <CatalogViewTracker credentials={isDevPreview ? "same-origin" : "omit"} />;
}
