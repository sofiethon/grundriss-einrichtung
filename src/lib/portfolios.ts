// Die zwei Portfolios unter „Referenzen“: Adresse /referenzen/[slug].
// Welche Wohnung wohin gehört, steht in der Datenbank (wohnungen.inseriert).
export const PORTFOLIOS = [
  {
    slug: "aktuell",
    titel: "Aktuell inseriert",
    satz: "Wohnungen am Markt – richten Sie die Räume mit KI nach Ihrem Geschmack ein.",
    leer: "Gerade ist keine Wohnung inseriert.",
    inseriert: true,
  },
  {
    slug: "projekte",
    titel: "Bisherige Projekte",
    satz: "Ein Einblick in Wohnungen, die ich bereits gestaltet habe.",
    leer: "Hier stehen bald meine abgeschlossenen Projekte.",
    inseriert: false,
  },
];
