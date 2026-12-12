import beratung from "@/data/beratung.json";

// Termine und Bestätigungstext aus den Beispieldaten (beispieldaten/produkt-1/wohnung.json, Abschnitt „beratung“).
// Dieselben 4 Termine stehen als erlaubte Werte auch in der Datenbank (Tabelle beratungsanfragen).
export const termine: readonly string[] = beratung.termine;

export function bestaetigung(termin: string) {
  return beratung.bestaetigung.replace("{termin}", termin);
}

// Grenzen wie in der Datenbank – die Datenbank prüft sie zusätzlich selbst.
export const NAME_MAX = 80;
export const TELEFON_MAX = 30;
const TELEFON_ZEICHEN = /^[0-9 +/-]+$/;

export type Anfrage = { termin: string; name: string; telefon: string };
export type Fehler = Partial<Record<keyof Anfrage, string>>;

// Prüft die Angaben im Browser (vor dem Abschicken) und noch einmal auf dem Server.
export function pruefen(anfrage: Anfrage): Fehler {
  const fehler: Fehler = {};
  if (!termine.includes(anfrage.termin)) fehler.termin = "Bitte wählen Sie einen Termin.";

  if (anfrage.name.length === 0) fehler.name = "Bitte tragen Sie Ihren Namen ein.";
  else if (anfrage.name.length > NAME_MAX) fehler.name = `Bitte kürzen Sie Ihren Namen auf ${NAME_MAX} Zeichen.`;

  if (anfrage.telefon.length === 0) fehler.telefon = "Bitte tragen Sie Ihre Telefonnummer ein.";
  else if (anfrage.telefon.length > TELEFON_MAX)
    fehler.telefon = `Bitte kürzen Sie Ihre Telefonnummer auf ${TELEFON_MAX} Zeichen.`;
  else if (!TELEFON_ZEICHEN.test(anfrage.telefon))
    fehler.telefon = "Bitte verwenden Sie für die Telefonnummer nur Ziffern, Leerzeichen und + / -.";

  return fehler;
}

// Liest die Felder aus dem Formular und entfernt Leerzeichen am Anfang und Ende.
export function ausFormular(formData: FormData): Anfrage {
  const text = (feld: string) => String(formData.get(feld) ?? "").trim();
  return { termin: text("termin"), name: text("name"), telefon: text("telefon") };
}
