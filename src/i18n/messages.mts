export const defaultLocale = "it";
export type Locale = "it" | "en" | "fr";

export const messages = {
  it: { description: "Il catalogo dei tornei è in preparazione." },
  en: { description: "The tournament catalog is in development." },
  fr: { description: "Le catalogue des tournois est en préparation." },
} satisfies Record<Locale, { description: string }>;
