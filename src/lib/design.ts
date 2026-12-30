import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { istStil, RAUM_NAMEN, stilName, type Stil } from "@/lib/redesign";
import { istRedesignFoto, type RedesignFoto, type Wohnung } from "@/lib/wohnung";
import { findeWohnung } from "@/lib/wohnung-daten";

// Geteiltes Design (INN-23): /design/[id] zeigt ein einzelnes Design.
// Liest mit dem Publishable Key – die Regel „Sichtbare Designs lesen“ lässt nur sichtbare Designs durch.
// Ein ausgeblendetes Design und eine erfundene Kennung sehen darum gleich aus: Es gibt kein Ergebnis.

const BUCKET = "designs";
// Kennungen sind UUIDs; alles andere fragt die Datenbank gar nicht erst
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GeteiltesDesign = {
  id: string;
  stil: Stil;
  bild: string;
  wohnung: Wohnung;
  foto: RedesignFoto;
  /** „Wohnzimmer“ */
  raum: string;
  /** „Japandi“ */
  stilName: string;
  /** Eigener Wunsch der Besucher*in (INN-30), sonst null */
  wunsch: string | null;
};

/** Ein sichtbares Design zu seiner Kennung – null, wenn es keins gibt (oder die Datenbank nicht antwortet). */
export const findeDesign = cache(async (id: string): Promise<GeteiltesDesign | null> => {
  if (!UUID.test(id)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;

  const supabase = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { data, error } = await supabase
    .from("designs")
    .select("id, wohnung_slug, foto_id, stil, wunsch, bild_pfad")
    .eq("id", id)
    .eq("sichtbar", true)
    .maybeSingle<{
      id: string;
      wohnung_slug: string;
      foto_id: string;
      stil: string;
      wunsch: string | null;
      bild_pfad: string;
    }>();
  if (error) {
    console.error("Design: nicht lesbar:", error.code, error.message);
    return null;
  }
  if (!data || !istStil(data.stil)) return null;

  // Wohnung und Foto nur aus der Datenbank, nur veröffentlichte Wohnungen (INN-26)
  const wohnung = await findeWohnung(data.wohnung_slug);
  const foto = wohnung?.fotos.find((f) => f.id === data.foto_id);
  if (!wohnung?.inseriert || !foto || !istRedesignFoto(foto)) return null;

  return {
    id: data.id,
    stil: data.stil,
    bild: supabase.storage.from(BUCKET).getPublicUrl(data.bild_pfad).data.publicUrl,
    wohnung,
    foto,
    raum: RAUM_NAMEN[foto.raumtyp],
    stilName: stilName(data.stil),
    wunsch: data.wunsch || null,
  };
});

/** Kurzer Name der Wohnung: „Top 7 · 2 Zimmer · 60 m²“ → „Top 7“ */
export function wohnungName(wohnung: Pick<Wohnung, "titel">) {
  return wohnung.titel.split(" · ")[0];
}

/**
 * Design für eine Beratungsanfrage (INN-24): nur sichtbare Designs mit einem Einrichtungsstil.
 * „Raum leeren“ zählt nicht als Stil – dann gibt es keine Karte, die Anfrage geht ohne Design.
 */
export async function designFuerBeratung(id: string) {
  const design = await findeDesign(id);
  if (!design || design.stil === "leer") return null;
  return design;
}
