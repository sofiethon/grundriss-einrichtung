// Die vier Bereiche des Kundenportals (INN-69). Der offene Bereich steht in der Adresse,
// z. B. /kundenportal?bereich=unterlagen – so öffnet ein Link genau diesen Reiter.
// Ohne (oder mit unbekannter) Angabe ist „Beratungstermin“ offen.
export const BEREICHE = [
  { id: "termin", text: "Beratungstermin" },
  { id: "projektstand", text: "Projektstand" },
  { id: "unterlagen", text: "Unterlagen" },
  { id: "grundriss", text: "Grundriss" },
] as const;

export type Bereich = (typeof BEREICHE)[number]["id"];

export function bereichAusAdresse(wert: string | string[] | undefined): Bereich {
  const gesucht = Array.isArray(wert) ? wert[0] : wert;
  return BEREICHE.find((b) => b.id === gesucht)?.id ?? "termin";
}

export function bereichHref(bereich: Bereich): string {
  return bereich === "termin" ? "/kundenportal" : `/kundenportal?bereich=${bereich}`;
}
