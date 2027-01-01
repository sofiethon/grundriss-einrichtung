"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { kennungSchema, pruefen, type DesignKarte, type Fehler } from "@/lib/beratung";
import { designFuerBeratung, wohnungName } from "@/lib/design";
import { freieTermine } from "@/lib/freie-termine";
import { serverZugang } from "@/lib/kundinnen";
import { schonGebucht } from "@/lib/schon-gebucht";
import { buchungsMail } from "@/lib/termin-mail";

export type Ergebnis =
  | { status: "offen"; fehler: Fehler; meldung?: string }
  | { status: "gesendet"; termin: string; design: DesignKarte | null; mailFehlt: boolean };

// Speichert eine Beratungsanfrage in Supabase (Tabelle beratungsanfragen).
// Speichern darf nur der Server (SUPABASE_SECRET_KEY), und nur Zeiten, die im Kalender noch frei sind.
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

  const supabase = serverZugang();
  if (!supabase) return fehlgeschlagen();

  const gebucht = await schonGebucht(supabase, id.data, anfrage.email, anfrage.telefon);
  if (gebucht === null) return fehlgeschlagen();
  if (gebucht) {
    return {
      status: "offen",
      fehler: {},
      meldung: "Sie haben bereits einen Termin angefragt. Folgetermine vereinbaren wir persönlich.",
    };
  }

  const frei = await freieTermine();
  if (!frei) return fehlgeschlagen();
  if (!frei.includes(anfrage.termin)) {
    // Kam genau diese Anfrage schon an (zweimal abgeschickt), ist ihre Zeit zu Recht vergeben
    const { data: schonDa } = await supabase.from("beratungsanfragen").select("id").eq("id", id.data).maybeSingle();
    if (!schonDa) {
      revalidatePath("/beratung");
      return {
        status: "offen",
        fehler: { termin: "Dieser Termin ist leider nicht mehr frei. Bitte wählen Sie einen anderen." },
      };
    }
  }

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
  // Nur beim ersten Speichern, sonst käme die E-Mail bei doppeltem Abschicken zweimal.
  // Scheitert der Versand, bleibt die Buchung bestehen; die Bestätigung auf der Seite verspricht dann keine E-Mail.
  const mailFehlt =
    !error &&
    (!(await mailErlaubt(supabase, anfrage.email)) ||
      (await buchungsMail(anfrage.email, anfrage.termin)) !== "gesendet");
  return {
    status: "gesendet",
    mailFehlt,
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

// Bremse gegen Missbrauch: höchstens eine Bestätigung je Adresse und MAILS_JE_TAG in 24 Stunden.
// Gezählt wird nach dem Speichern, die eigene Anfrage eingeschlossen – so gilt die Grenze auch,
// wenn viele Anfragen gleichzeitig ankommen. Lässt sich nicht zählen, geht keine E-Mail raus.
const MAILS_JE_TAG = 10;

async function mailErlaubt(server: SupabaseClient, email: string) {
  const zaehlen = () => server.from("beratungsanfragen").select("id", { count: "exact", head: true });
  const [heute, adresse] = await Promise.all([
    zaehlen().gte("erstellt_am", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    // % und _ wörtlich nehmen, nur Groß-/Kleinschreibung ist egal
    zaehlen().eq("storniert", false).ilike("email", email.replace(/[\\%_]/g, "\\$&")),
  ]);
  return heute.count !== null && adresse.count !== null && heute.count <= MAILS_JE_TAG && adresse.count <= 1;
}

function fehlgeschlagen(): Ergebnis {
  return {
    status: "offen",
    fehler: {},
    meldung: "Ihre Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es noch einmal.",
  };
}
