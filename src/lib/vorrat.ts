import "server-only";
import { createClient } from "@supabase/supabase-js";
import { istStil, type Stil } from "@/lib/redesign";

// Vorrat (INN-22): Welche Stile gibt es für ein Foto schon als fertiges Bild?
// Liest nur sichtbare Designs ohne Wunschtext – mit dem Publishable Key, wie die Website (Regel „Sichtbare Designs lesen“).

const BUCKET = "designs";

export type Vorrat = Partial<Record<Stil, string>>;

/** Je Stil die Adresse des neuesten sichtbaren Bildes. Leer, wenn nichts da ist oder die Datenbank nicht antwortet. */
export async function vorratFuerFoto(fotoId: string): Promise<Vorrat> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return {};

  const supabase = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { data, error } = await supabase
    .from("designs")
    .select("stil, bild_pfad")
    .eq("foto_id", fotoId)
    .is("wunsch", null)
    .eq("sichtbar", true)
    .order("erstellt_am", { ascending: false })
    .returns<{ stil: string; bild_pfad: string }[]>();
  if (error) {
    console.error("Redesign: Vorrat nicht lesbar:", error.code, error.message);
    return {};
  }

  const vorrat: Vorrat = {};
  for (const zeile of data) {
    // Neueste zuerst: Das erste Bild je Stil gilt
    if (istStil(zeile.stil) && !vorrat[zeile.stil]) {
      vorrat[zeile.stil] = supabase.storage.from(BUCKET).getPublicUrl(zeile.bild_pfad).data.publicUrl;
    }
  }
  return vorrat;
}
