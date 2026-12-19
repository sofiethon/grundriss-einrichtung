"use server";

import { createClient } from "@supabase/supabase-js";
import { kennungSchema, pruefen, type DesignKarte, type Fehler } from "@/lib/beratung";
import { designFuerBeratung, wohnungName } from "@/lib/design";

export type Ergebnis =
  | { status: "offen"; fehler: Fehler; meldung?: string }
  | { status: "gesendet"; termin: string; design: DesignKarte | null };

// Speichert eine Beratungsanfrage in Supabase (Tabelle beratungsanfragen).
// Ohne Login, mit dem Publishable Key: Die Regeln der Datenbank erlauben damit nur das Hinzufügen.
// Aus einem Design heraus (INN-24) kommt aus dem Browser nur die Kennung des Designs –
// Wohnung, Foto, Raum und Stil schlägt der Server selbst nach. Gibt es das Design nicht, geht die Anfrage ohne Design.
export async function anfrageSenden(_vorher: Ergebnis, formData: FormData): Promise<Ergebnis> {
  const { anfrage, fehler } = pruefen(formData);
  if (!anfrage) return { status: "offen", fehler };

  // Kennung der Anfrage, im Browser einmal je Formular erzeugt.
  // Kommt dieselbe Anfrage zweimal an (zweimal getippt), lehnt die Datenbank die zweite ab.
  const id = kennungSchema.safeParse(formData.get("id"));
  if (!id.success) return fehlgeschlagen();

  const designId = kennungSchema.safeParse(formData.get("design"));
  const design = designId.success ? await designFuerBeratung(designId.data) : null;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );

  const { error } = await supabase.from("beratungsanfragen").insert({
    id: id.data,
    ...anfrage,
    ...(design && {
      wohnung: design.wohnung.id,
      foto_id: design.foto.id,
      raum: design.raum,
      stil: design.stil,
      design_id: design.id,
    }),
  });

  // 23505 = diese Kennung steht schon in der Tabelle: Die Anfrage ist also schon angekommen.
  if (error && error.code !== "23505") {
    console.error("Beratungsanfrage nicht gespeichert:", error.code, error.message);
    return fehlgeschlagen();
  }
  return {
    status: "gesendet",
    termin: anfrage.termin,
    design: design && {
      id: design.id,
      bild: design.bild,
      raum: design.raum,
      stilName: design.stilName,
      wohnungName: wohnungName(design.wohnung),
      wohnungId: design.wohnung.id,
    },
  };
}

function fehlgeschlagen(): Ergebnis {
  return {
    status: "offen",
    fehler: {},
    meldung: "Ihre Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es noch einmal.",
  };
}
