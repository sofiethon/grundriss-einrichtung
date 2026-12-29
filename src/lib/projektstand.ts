// Projektstand im Kundenportal (INN-66): die fünf Schritte in ihrer Reihenfolge – gilt im Browser und am Server.
// Dieselben fünf Werte erlaubt die Spalte kundinnen.projektstand in Supabase; neu eingeladen steht „anfrage“.

export const PROJEKTSTAENDE = [
  { wert: "anfrage", text: "Anfrage" },
  { wert: "beratung", text: "Beratung" },
  { wert: "entwurf", text: "Entwurf" },
  { wert: "einkauf", text: "Einkauf" },
  { wert: "fertig", text: "Fertig" },
] as const;

export type Projektstand = (typeof PROJEKTSTAENDE)[number]["wert"];

export const PROJEKTSTAND_WERTE = PROJEKTSTAENDE.map((s) => s.wert) as [Projektstand, ...Projektstand[]];

/** Position des Schritts (0 = Anfrage); Unbekanntes zählt als Anfrage. */
export function schrittIndex(stand: string | null | undefined) {
  return Math.max(0, PROJEKTSTAENDE.findIndex((s) => s.wert === stand));
}
