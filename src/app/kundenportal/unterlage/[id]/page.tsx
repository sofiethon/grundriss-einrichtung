import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { UNTERLAGE_BUCKET } from "@/lib/unterlagen";
import { createClient } from "@/lib/supabase/server";

// „Öffnen“ einer Unterlage (INN-65) – für die Kundin, der sie gehört, und für Sofie.
// Diese Adresse bleibt gleich; die Datei selbst liegt privat. Wer sie sehen darf (Regeln der Tabelle
// und des Dateispeichers: nur die eigene Kundin oder Admin), bekommt einen Link, der nach 5 Minuten abläuft.
// Alle anderen sehen „Seite nicht gefunden“; ohne Anmeldung geht es vorher schon nach /anmelden (proxy.ts).

export const metadata: Metadata = {
  title: "Unterlage",
  robots: { index: false, follow: false },
};

const GUELTIG_SEKUNDEN = 5 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function UnterlageOeffnen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: anmeldung } = await supabase.auth.getClaims();
  if (!anmeldung?.claims?.sub) redirect("/anmelden");

  const { data: unterlage } = await supabase
    .from("unterlagen")
    .select("pfad, dateiname, typ")
    .eq("id", id)
    .maybeSingle<{ pfad: string; dateiname: string; typ: string }>();
  if (!unterlage) notFound();

  // HEIC zeigen viele Browser nicht an – dann als Download
  const herunterladen = unterlage.typ === "image/heic" || unterlage.typ === "image/heif";
  const { data: link } = await supabase.storage
    .from(UNTERLAGE_BUCKET)
    .createSignedUrl(unterlage.pfad, GUELTIG_SEKUNDEN, herunterladen ? { download: unterlage.dateiname } : undefined);
  if (!link?.signedUrl) notFound();

  redirect(link.signedUrl);
}
