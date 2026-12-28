export const defaultLocale = "it";
export type Locale = "it" | "en" | "fr";

export const messages = {
  it: { description: "Scopri i prossimi tornei di videogiochi." },
  en: { description: "Discover upcoming video game tournaments." },
  fr: { description: "Découvrez les prochains tournois de jeux vidéo." },
} satisfies Record<Locale, { description: string }>;
