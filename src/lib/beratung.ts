import { z } from "zod";
import beratung from "@/data/beratung.json";

// Bestätigungstext aus den Beispieldaten (beispieldaten/produkt-1/wohnung.json, Abschnitt „beratung“).
// Die freien Termine kommen aus dem Apple-Kalender (src/lib/freie-termine.ts).

/** Design, zu dem die Anfrage gehört (INN-24) – für Karte und Bestätigung */
export type DesignKarte = {
  id: string;
  bild: string;
  /** „Wohnzimmer“ */
  raum: string;
  /** „Japandi“ */
  stilName: string;
  /** „Top 7“ */
  wohnungName: string;
  /** „top-7“ – für den Link zurück zur Wohnung */
  wohnungId: string;
};

/** „Danke! Ihre Anfrage für Mi 13.01., 11:00 zum Stil ‚Japandi‘ im Wohnzimmer ist angekommen. …“ */
export function bestaetigung(termin: string, design?: Pick<DesignKarte, "raum" | "stilName"> | null, mailFehlt = false) {
  const wofuer = design ? `${termin} zum Stil ‚${design.stilName}‘ im ${design.raum}` : termin;
  const text = beratung.bestaetigung.replace("{termin}", wofuer);
  return mailFehlt ? text.replace("Sie bekommen eine Bestätigungs-E-Mail von uns.", "Wir melden uns bei Ihnen.") : text;
}

// Grenzen wie in der Datenbank – die Datenbank prüft sie zusätzlich selbst.
export const NAME_MAX = 80;
export const TELEFON_MAX = 30;
export const EMAIL_MAX = 254;
const TELEFON_ZEICHEN = /^[0-9 +/-]+$/;

// Die Felder des Formulars, geprüft mit zod (Version 4). Leerzeichen am Anfang und Ende werden entfernt.
// Die Reihenfolge der Prüfungen zählt: Pro Feld wird nur die erste Meldung gezeigt.
const anfrageSchema = z.object({
  // Ob die Zeit wirklich frei ist, prüft zusätzlich der Server gegen den Kalender
  termin: z
    .string()
    .min(1, { error: "Bitte wählen Sie einen Termin." })
    .max(40, { error: "Bitte wählen Sie einen Termin." }),
  name: z
    .string()
    .trim()
    .min(1, { error: "Bitte tragen Sie Ihren Namen ein." })
    .max(NAME_MAX, { error: `Bitte kürzen Sie Ihren Namen auf ${NAME_MAX} Zeichen.` }),
  email: z
    .string()
    .trim()
    .min(1, { error: "Bitte tragen Sie Ihre E-Mail ein." })
    .max(EMAIL_MAX, { error: "Die E-Mail ist zu lang." })
    .pipe(z.email("Bitte prüfen Sie die E-Mail.")),
  telefon: z
    .string()
    .trim()
    .min(1, { error: "Bitte tragen Sie Ihre Telefonnummer ein." })
    .max(TELEFON_MAX, { error: `Bitte kürzen Sie Ihre Telefonnummer auf ${TELEFON_MAX} Zeichen.` })
    .regex(TELEFON_ZEICHEN, { error: "Bitte verwenden Sie für die Telefonnummer nur Ziffern, Leerzeichen und + / -." })
    .refine((t) => t.replace(/[^0-9]/g, "").length >= 6, { error: "Bitte tragen Sie Ihre vollständige Telefonnummer ein." }),
});

export type Anfrage = z.infer<typeof anfrageSchema>;
export type Fehler = Partial<Record<keyof Anfrage, string>>;

/** Kennung einer Anfrage oder eines Designs (UUID) */
export const kennungSchema = z.uuid();

// Prüft die Angaben im Browser (vor dem Abschicken) und noch einmal auf dem Server.
export function pruefen(formData: FormData): { anfrage: Anfrage; fehler: null } | { anfrage: null; fehler: Fehler } {
  const text = (feld: string) => String(formData.get(feld) ?? "");
  const ergebnis = anfrageSchema.safeParse({ termin: text("termin"), name: text("name"), email: text("email"), telefon: text("telefon") });
  if (ergebnis.success) return { anfrage: ergebnis.data, fehler: null };

  const jeFeld = z.flattenError(ergebnis.error).fieldErrors;
  const fehler: Fehler = {};
  for (const feld of ["termin", "name", "email", "telefon"] as const) {
    const meldung = jeFeld[feld]?.[0];
    if (meldung) fehler[feld] = meldung;
  }
  return { anfrage: null, fehler };
}
