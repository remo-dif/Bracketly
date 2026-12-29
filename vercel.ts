const isDevPreview = process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "dev";

export const config = {
  framework: "nextjs",
  ...(isDevPreview ? { regions: ["dub1"] } : {}),
};
