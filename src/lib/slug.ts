// Adresse einer Wohnung aus ihrem Titel (INN-27) – kleine eigene Funktion, kein Paket.
// „Top 12 · 3 Zimmer · 78 m²“ → „top-12-3-zimmer-78-m2“

const ERSETZEN: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss", "²": "2", "³": "3" };

export const SLUG_MAX = 60;

export function slugAusTitel(titel: string): string {
  return titel
    .toLowerCase()
    .replace(/[äöüß²³]/g, (z) => ERSETZEN[z])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}

/**
 * Beim Tippen ins Feld „Adresse der Wohnung“: wandelt sofort um (ß → ss, Großbuchstaben → klein,
 * Leerzeichen und andere Zeichen → Bindestrich), lässt aber einen Bindestrich am Ende stehen, damit man weitertippen kann.
 */
export function slugBeimTippen(eingabe: string): string {
  return eingabe
    .toLowerCase()
    .replace(/[äöüß²³]/g, (z) => ERSETZEN[z])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX);
}

/** Wie in der Datenbank: nur a–z, 0–9 und Bindestriche, 1 bis 60 Zeichen */
export const SLUG_MUSTER = /^[a-z0-9-]{1,60}$/;
