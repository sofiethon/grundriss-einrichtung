import { z } from "zod";
import { SLUG_MAX, SLUG_MUSTER } from "@/lib/slug";

// Wohnung anlegen und bearbeiten (INN-27): Prüfregeln und Meldungen.
// Browser und Server nutzen dieselben Regeln; der Server prüft immer selbst, die Datenbank zusätzlich.

export const MELDUNG = {
  titel: "Bitte geben Sie einen Titel ein.",
  titelLang: "Der Titel darf höchstens 80 Zeichen haben.",
  slug: "Die Adresse darf nur Kleinbuchstaben a–z, Ziffern und Bindestriche enthalten.",
  slugLeer: "Bitte geben Sie eine Adresse für die Wohnung ein.",
  slugVergeben: "Diese Adresse gibt es schon. Bitte ändern Sie sie.",
  adresse: "Die Adresse darf höchstens 120 Zeichen haben.",
  zimmer: "Bitte geben Sie die Zimmer als ganze Zahl von 1 bis 20 ein.",
  flaeche: "Bitte geben Sie die Fläche in m² ein, z. B. 78 oder 78,5.",
  raumName: "Bitte geben Sie jedem Raum einen Namen (höchstens 40 Zeichen).",
  raumDoppelt: "Jeder Raum braucht einen eigenen Namen.",
  raum: "Bitte wählen Sie einen Raum.",
  zustand: "Bitte wählen Sie: leer oder eingerichtet.",
  redesign: "Bitte wählen Sie einen Raumtyp und tragen Sie die festen Teile auf Englisch ein.",
  keepLang: "Die festen Teile dürfen höchstens 400 Zeichen haben.",
  freigabe: "Bitte bestätigen Sie zuerst, dass Sie die Fotos zeigen dürfen.",
  dateityp: "Wählen Sie ein Foto (JPG, PNG oder WebP).",
  hochladen: "Hochladen hat nicht geklappt.",
  gespeichert: "Gespeichert.",
  fehler: "Das hat gerade nicht geklappt. Bitte versuchen Sie es noch einmal.",
} as const;

/** Leeres Feld → null, sonst getrimmter Text */
const optionalerText = (max: number, meldung: string) =>
  z
    .string()
    .trim()
    .max(max, meldung)
    .transform((t) => (t === "" ? null : t));

export const eckdatenSchema = z.object({
  titel: z.string().trim().min(1, MELDUNG.titel).max(80, MELDUNG.titelLang),
  adresse: optionalerText(120, MELDUNG.adresse),
  zimmer: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, MELDUNG.zimmer)
    .transform(Number)
    .pipe(z.number().int().min(1, MELDUNG.zimmer).max(20, MELDUNG.zimmer)),
  flaeche_m2: z
    .string()
    .trim()
    .regex(/^\d{1,4}([.,]\d{1,2})?$/, MELDUNG.flaeche)
    .transform((t) => Number(t.replace(",", ".")))
    .pipe(z.number().positive(MELDUNG.flaeche)),
});

/** „neu“ ist für die Seite „Neue Wohnung“ reserviert */
export const slugSchema = z
  .string()
  .trim()
  .min(1, MELDUNG.slugLeer)
  .max(SLUG_MAX, MELDUNG.slug)
  .regex(SLUG_MUSTER, MELDUNG.slug)
  .refine((s) => s !== "neu", MELDUNG.slugVergeben);

export type FeldFehler = Partial<Record<string, string>>;

/** Erste Meldung je Feld aus einem zod-Fehler */
export function feldFehler(fehler: z.ZodError): FeldFehler {
  const ergebnis: FeldFehler = {};
  for (const f of fehler.issues) {
    const feld = String(f.path[0] ?? "");
    ergebnis[feld] ??= f.message;
  }
  return ergebnis;
}

export const RAUMTYPEN = [
  { wert: "living-room", name: "Wohnzimmer" },
  { wert: "dining-area", name: "Essplatz" },
  { wert: "bedroom", name: "Schlafzimmer" },
] as const;

export type Raumtyp = (typeof RAUMTYPEN)[number]["wert"];

/** Bei Küche, Bad, WC und Flur schlägt die App „kein Redesign“ vor – dort stehen feste Einbauten. */
export function redesignVorschlag(raum: string) {
  return !/küche|kueche|bad|wc|flur|vorraum|abstellraum/i.test(raum);
}

/** Ein Raumfoto, wie es der Abschnitt „Fotos“ speichert */
export const fotoSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,60}$/),
    raum: z.string().trim().min(1, MELDUNG.raum).max(40, MELDUNG.raum),
    zustand: z.enum(["leer", "eingerichtet"], MELDUNG.zustand),
    redesign: z.boolean(),
    raumtyp: z.enum(["living-room", "dining-area", "bedroom"]).nullable(),
    keep: z.string().trim().max(400, MELDUNG.keepLang),
  })
  .superRefine((f, ctx) => {
    if (f.redesign && (!f.raumtyp || !f.keep)) {
      ctx.addIssue({ code: "custom", path: ["redesign"], message: MELDUNG.redesign });
    }
  });

export type FotoEingabe = z.input<typeof fotoSchema>;

export const LAENGSTE_SEITE = 1536;

// ── Grundriss & Möbel (INN-28) ──────────────────────────────────────────────

export const MOEBEL_MELDUNG = {
  name: "Bitte geben Sie einen Namen ein (höchstens 80 Zeichen).",
  platz: "Der Platz darf höchstens 80 Zeichen haben.",
  mass: "Bitte tragen Sie ein Maß zwischen 1 und 999 cm ein.",
  foto: "Bitte wählen Sie ein Foto dieser Wohnung oder „Kein Foto“.",
  pin: "Bitte tippen Sie die Stelle im Plan noch einmal an.",
  voll: "Es sind schon 99 Möbel eingetragen – mehr geht nicht.",
  grundrissTyp: "Bitte wählen Sie ein Bild als PNG, JPG oder SVG.",
  grundrissGross: "Der Grundriss darf höchstens 5 MB groß sein.",
  grundrissGroesse: "Die Größe des Bildes ist nicht lesbar. Bitte speichern Sie es neu und versuchen Sie es noch einmal.",
} as const;

/** Breite, Tiefe, Höhe: ganze Zentimeter von 1 bis 999 */
const mass = z
  .string()
  .trim()
  .regex(/^\d{1,4}$/, MOEBEL_MELDUNG.mass)
  .transform(Number)
  .pipe(z.number().int().min(1, MOEBEL_MELDUNG.mass).max(999, MOEBEL_MELDUNG.mass));

/** Ein Möbelstück, wie es das Formular schickt (alles als Text) */
export const moebelSchema = z.object({
  name: z.string().trim().min(1, MOEBEL_MELDUNG.name).max(80, MOEBEL_MELDUNG.name),
  raum: z.string().trim().min(1, MELDUNG.raum).max(40, MELDUNG.raum),
  platz: optionalerText(80, MOEBEL_MELDUNG.platz),
  breite_cm: mass,
  tiefe_cm: mass,
  hoehe_cm: mass,
  foto: z.union([z.literal(""), z.string().regex(/^[a-z0-9-]{1,60}$/, MOEBEL_MELDUNG.foto)]),
  pin_x: z.coerce.number<string>(MOEBEL_MELDUNG.pin).min(0, MOEBEL_MELDUNG.pin),
  pin_y: z.coerce.number<string>(MOEBEL_MELDUNG.pin).min(0, MOEBEL_MELDUNG.pin),
});

export const GRUNDRISS_TYPEN = { "image/png": "png", "image/jpeg": "jpg", "image/svg+xml": "svg" } as const;
export const GRUNDRISS_MAX_BYTES = 5 * 1024 * 1024;
