"use server";

import { createClient } from "@supabase/supabase-js";
import { ausFormular, pruefen, type Fehler } from "@/lib/beratung";

export type Ergebnis =
  | { status: "offen"; fehler: Fehler; meldung?: string }
  | { status: "gesendet"; termin: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Speichert eine Beratungsanfrage in Supabase (Tabelle beratungsanfragen).
// Ohne Login, mit dem Publishable Key: Die Regeln der Datenbank erlauben damit nur das Hinzufügen.
export async function anfrageSenden(_vorher: Ergebnis, formData: FormData): Promise<Ergebnis> {
  const anfrage = ausFormular(formData);
  const fehler = pruefen(anfrage);
  if (Object.keys(fehler).length > 0) return { status: "offen", fehler };

  // Kennung der Anfrage, im Browser einmal je Formular erzeugt.
  // Kommt dieselbe Anfrage zweimal an (zweimal getippt), lehnt die Datenbank die zweite ab.
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return fehlgeschlagen();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );

  const { error } = await supabase.from("beratungsanfragen").insert({ id, ...anfrage });

  // 23505 = diese Kennung steht schon in der Tabelle: Die Anfrage ist also schon angekommen.
  if (error && error.code !== "23505") {
    console.error("Beratungsanfrage nicht gespeichert:", error.code, error.message);
    return fehlgeschlagen();
  }
  return { status: "gesendet", termin: anfrage.termin };
}

function fehlgeschlagen(): Ergebnis {
  return {
    status: "offen",
    fehler: {},
    meldung: "Ihre Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es noch einmal.",
  };
}
