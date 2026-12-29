// Unterlagen im Kundenportal (INN-65): was Sofie einer Kundin bereitstellen darf – gilt im Browser und am Server.
// Dieselben Grenzen stehen auch beim privaten Dateispeicher „unterlagen“ in Supabase.
// Erlaubt sind dieselben Dateiarten wie beim Grundriss (PDF und Bilder).

export { GRUNDRISS_ARTEN as UNTERLAGE_ARTEN, grundrissArt as unterlageArt } from "@/lib/grundriss-hochladen";

export const UNTERLAGE_BUCKET = "unterlagen";
export const UNTERLAGE_MAX_BYTES = 20 * 1024 * 1024;
export const UNTERLAGE_TITEL_MAX = 120;

export const UNTERLAGE_MELDUNG = {
  datei: "Bitte wählen Sie eine PDF- oder Bilddatei bis 20 MB.",
  keineDatei: "Bitte wählen Sie zuerst eine Datei aus.",
  titel: "Bitte tragen Sie einen Titel ein.",
  fehler: "Die Unterlage konnte gerade nicht bereitgestellt werden. Bitte versuchen Sie es noch einmal.",
  bereitgestellt: "Die Unterlage ist bereitgestellt.",
  entfernenFehler: "Die Unterlage konnte gerade nicht entfernt werden. Bitte versuchen Sie es noch einmal.",
};
