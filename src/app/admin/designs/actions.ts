"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { pruefeAdmin } from "@/lib/admin";

// Designs prüfen (INN-29). Jede Aktion prüft zuerst, ob Sofie angemeldet ist (pruefeAdmin) und ob die Kennung eine UUID ist.
// Aus- und Einblenden mit ihrer Anmeldung (Regel „Admin blendet Designs aus und ein“, nur die Spalte sichtbar).
// Endgültig löschen am Server mit SUPABASE_SECRET_KEY – Zeile und Datei, nur bei ausgeblendeten Bildern.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "designs";

export type AktionsErgebnis = { ok: true } | { ok: false; meldung: string };

const MELDUNG = {
  fehler: "Das hat gerade nicht geklappt. Bitte versuchen Sie es noch einmal.",
  schonSichtbar: "Für dieses Foto und diesen Stil gibt es schon ein sichtbares Bild. Blenden Sie es zuerst aus.",
  anfrage: "Zu diesem Bild gibt es eine Anfrage – es bleibt gespeichert.",
  nurAusgeblendet: "Nur ausgeblendete Bilder lassen sich endgültig löschen.",
} as const;

function neuLaden() {
  revalidatePath("/admin/designs");
}

async function sichtbarSetzen(id: unknown, sichtbar: boolean): Promise<AktionsErgebnis> {
  const supabase = await pruefeAdmin();
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, meldung: MELDUNG.fehler };

  const { data, error } = await supabase.from("designs").update({ sichtbar }).eq("id", id).select("id");
  if (error) {
    // 23505: Für Foto und Stil gibt es schon ein sichtbares Bild (eindeutiger Index)
    if (error.code === "23505") return { ok: false, meldung: MELDUNG.schonSichtbar };
    console.error("Designs: sichtbar nicht geändert:", error.code, error.message);
    return { ok: false, meldung: MELDUNG.fehler };
  }
  if (!data || data.length === 0) return { ok: false, meldung: MELDUNG.fehler };
  neuLaden();
  return { ok: true };
}

/** „Ausblenden“ (auch der erste Schritt von „Neu erzeugen“) */
export async function designAusblenden(id: string) {
  return sichtbarSetzen(id, false);
}

/** „Wieder zeigen“ – geht nur, wenn es für Foto und Stil kein anderes sichtbares Bild gibt */
export async function designZeigen(id: string) {
  return sichtbarSetzen(id, true);
}

/** „Endgültig löschen“: nur ausgeblendete Bilder ohne Anfrage. Löscht die Zeile und die Datei. */
export async function designLoeschen(id: string): Promise<AktionsErgebnis> {
  const supabase = await pruefeAdmin();
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, meldung: MELDUNG.fehler };

  // Mit Sofies Anmeldung lesen: Gibt es das Bild, ist es ausgeblendet, hängt eine Anfrage daran?
  const [design, anfragen] = await Promise.all([
    supabase.from("designs").select("id, bild_pfad, sichtbar").eq("id", id).maybeSingle<{
      id: string;
      bild_pfad: string;
      sichtbar: boolean;
    }>(),
    supabase.from("beratungsanfragen").select("id", { count: "exact", head: true }).eq("design_id", id),
  ]);
  if (design.error || anfragen.error || !design.data || anfragen.count === null) {
    console.error("Designs: Löschen nicht vorbereitet:", design.error?.code ?? anfragen.error?.code);
    return { ok: false, meldung: MELDUNG.fehler };
  }
  if (design.data.sichtbar) return { ok: false, meldung: MELDUNG.nurAusgeblendet };
  if (anfragen.count > 0) return { ok: false, meldung: MELDUNG.anfrage };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    console.error("Designs: NEXT_PUBLIC_SUPABASE_URL oder SUPABASE_SECRET_KEY fehlt.");
    return { ok: false, meldung: MELDUNG.fehler };
  }
  const server = createClient(url, secretKey, { auth: { persistSession: false } });

  // Die Zählung bleibt (sie zeigt, dass das Bild entstanden ist), verweist aber auf kein Design mehr
  const zaehlung = await server.from("ki_nutzung").update({ design_id: null }).eq("design_id", id);
  if (zaehlung.error) {
    console.error("Designs: Zählung nicht gelöst:", zaehlung.error.code, zaehlung.error.message);
    return { ok: false, meldung: MELDUNG.fehler };
  }
  // Nur löschen, wenn es noch ausgeblendet ist – falls es inzwischen jemand wieder gezeigt hat
  const geloescht = await server.from("designs").delete().eq("id", id).eq("sichtbar", false).select("id");
  // Die Datenbank selbst blockiert das Löschen bei einer Anfrage nicht (sie würde design_id leeren) –
  // darum die Prüfung oben. An ausgeblendete Bilder kann keine neue Anfrage mehr entstehen.
  if (geloescht.error || !geloescht.data?.length) {
    console.error("Designs: Zeile nicht gelöscht:", geloescht.error?.code, geloescht.error?.message);
    return { ok: false, meldung: MELDUNG.fehler };
  }
  const datei = await server.storage.from(BUCKET).remove([design.data.bild_pfad]);
  if (datei.error) console.error("Designs: Datei nicht gelöscht:", datei.error.message);

  neuLaden();
  return { ok: true };
}
