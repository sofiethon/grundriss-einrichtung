// Grundriss im Kundenportal (INN-64): was eine Kundin hochladen darf – gilt im Browser und am Server.
// Dieselben Grenzen stehen auch beim privaten Dateispeicher „grundrisse“ in Supabase.

export const GRUNDRISS_BUCKET = "grundrisse";
export const GRUNDRISS_MAX_BYTES = 10 * 1024 * 1024;

/** Erlaubte Dateiarten → Endung im Dateispeicher */
export const GRUNDRISS_ARTEN = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
} as const;

export type GrundrissArt = keyof typeof GRUNDRISS_ARTEN;

/** Manche Browser nennen bei HEIC-Fotos keine Dateiart – dann zählt die Endung des Dateinamens */
const ART_AUS_ENDUNG: Record<string, GrundrissArt> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

export function grundrissArt(datei: { type: string; name: string }): GrundrissArt | null {
  if (datei.type in GRUNDRISS_ARTEN) return datei.type as GrundrissArt;
  if (datei.type) return null;
  const endung = datei.name.split(".").pop()?.toLowerCase() ?? "";
  return ART_AUS_ENDUNG[endung] ?? null;
}

export const GRUNDRISS_MELDUNG = {
  datei: "Bitte laden Sie eine PDF- oder Bilddatei bis 10 MB hoch.",
  keineDatei: "Bitte wählen Sie zuerst eine Datei aus.",
  fehler: "Ihr Grundriss konnte gerade nicht hochgeladen werden. Bitte versuchen Sie es noch einmal.",
  angekommen: "Ihr Grundriss ist angekommen.",
};

/** „29.12.2026, 14:05“ – Datum und Uhrzeit in Wien */
export function hochgeladenAm(zeit: string) {
  return new Intl.DateTimeFormat("de-AT", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Vienna" }).format(
    new Date(zeit),
  );
}
