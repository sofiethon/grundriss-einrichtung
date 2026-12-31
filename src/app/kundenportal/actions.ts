"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { kundinZugang, serverZugang } from "@/lib/kundinnen";
import { kundinTermine } from "@/lib/freie-termine";
import { alleTermine, TERMIN_DAUER_MS } from "@/lib/termin";
import { GRUNDRISS_ARTEN, GRUNDRISS_BUCKET, GRUNDRISS_MAX_BYTES } from "@/lib/grundriss-hochladen";

// „Passwort festlegen“ (INN-63): nach dem Link aus der Einladungs-Mail ist die Kundin schon angemeldet.
// Sie setzt ihr Passwort, danach steht sie in Sofies Liste mit „aktiv“.

export type PasswortZustand = { meldung: string | null };

const schema = z
  .object({
    passwort: z
      .string()
      .min(8, "Bitte wählen Sie ein Passwort mit mindestens 8 Zeichen.")
      .max(72, "Das Passwort ist zu lang (höchstens 72 Zeichen)."),
    wiederholung: z.string(),
  })
  .refine((w) => w.passwort === w.wiederholung, { message: "Die beiden Passwörter stimmen nicht überein." });

export async function passwortFestlegen(_vorher: PasswortZustand, formData: FormData): Promise<PasswortZustand> {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");

  const eingabe = schema.safeParse({
    passwort: String(formData.get("passwort") ?? ""),
    wiederholung: String(formData.get("wiederholung") ?? ""),
  });
  if (!eingabe.success) return { meldung: eingabe.error.issues[0].message };

  const { error } = await zugang.supabase.auth.updateUser({ password: eingabe.data.passwort });
  if (error && error.code !== "same_password") {
    if (error.code === "weak_password") return { meldung: "Dieses Passwort ist zu leicht zu erraten. Bitte wählen Sie ein anderes." };
    console.error("Passwort nicht gesetzt:", error.code, error.message);
    return { meldung: "Das Passwort konnte nicht gespeichert werden. Bitte versuchen Sie es noch einmal." };
  }

  // „aktiv“ in Sofies Liste – schreiben darf die Tabelle nur der Server
  if (!zugang.kundin.aktiv_seit) {
    const server = serverZugang();
    const zeile = server
      ? await server
          .from("kundinnen")
          .update({ aktiv_seit: new Date().toISOString() })
          .eq("user_id", zugang.kundin.user_id)
          .is("aktiv_seit", null)
      : null;
    if (!zeile || zeile.error) {
      console.error("Kundin nicht auf aktiv gesetzt:", zeile?.error?.code, zeile?.error?.message);
      return { meldung: "Das Passwort konnte nicht gespeichert werden. Bitte versuchen Sie es noch einmal." };
    }
  }

  redirect("/kundenportal");
}

// „Ihr Grundriss“ (INN-64): Der Browser lädt die Datei direkt in den privaten Dateispeicher „grundrisse“,
// in den Ordner der Kundin (das erlauben nur die Regeln des Dateispeichers). Danach trägt der Server sie hier ein –
// die Tabelle grundrisse darf nur der Server schreiben. Größe und Dateiart liest er aus dem Dateispeicher, nicht aus dem Aufruf.

const ENDUNGEN = Object.values(GRUNDRISS_ARTEN).join("|");
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const grundrissSchema = z.object({
  pfad: z.string().max(200),
  dateiname: z.string().trim().min(1).max(500),
});

export async function grundrissEintragen(eingabe: { pfad: string; dateiname: string }): Promise<{ ok: boolean }> {
  const zugang = await kundinZugang();
  if (!zugang || !zugang.kundin.aktiv_seit) return { ok: false };

  const geprueft = grundrissSchema.safeParse(eingabe);
  if (!geprueft.success) return { ok: false };
  const { pfad } = geprueft.data;
  // Nur eine Datei im eigenen Ordner, mit dem Namen, den der Browser vergeben hat
  if (!new RegExp(`^${zugang.kundin.user_id}/${UUID}\\.(${ENDUNGEN})$`).test(pfad)) return { ok: false };

  const server = serverZugang();
  if (!server) return { ok: false };

  const { data: datei, error: infoFehler } = await server.storage.from(GRUNDRISS_BUCKET).info(pfad);
  const art = datei?.contentType ?? "";
  const groesse = datei?.size ?? 0;
  if (infoFehler || !(art in GRUNDRISS_ARTEN) || groesse <= 0 || groesse > GRUNDRISS_MAX_BYTES) {
    console.error("Grundriss nicht eingetragen:", infoFehler?.message ?? "Datei passt nicht");
    await server.storage.from(GRUNDRISS_BUCKET).remove([pfad]);
    return { ok: false };
  }

  // Dateiname nur zum Anzeigen: Steuerzeichen raus, höchstens 200 Zeichen
  const dateiname = geprueft.data.dateiname.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 200) || "Grundriss";

  const { error } = await server.from("grundrisse").insert({
    user_id: zugang.kundin.user_id,
    pfad,
    dateiname,
    typ: art,
    groesse,
  });
  if (error) {
    console.error("Grundriss nicht eingetragen:", error.code, error.message);
    await server.storage.from(GRUNDRISS_BUCKET).remove([pfad]);
    return { ok: false };
  }
  return { ok: true };
}

// „Annehmen“ / „Passt nicht“ bei einem Termin. Gespeichert wird nur zu einem eigenen, kommenden Termin.
export async function terminBeantworten(beginn: string, angenommen: boolean) {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");
  const server = serverZugang();
  const ausKalender = (await kundinTermine(zugang.kundin.email, TERMIN_DAUER_MS)) ?? [];
  const termin = alleTermine(zugang.kundin, ausKalender).find((t) => t.beginn === beginn);
  if (!server || !termin) redirect("/kundenportal?antwort=fehler");

  const { error } = await server.from("termin_antworten").upsert({
    user_id: zugang.kundin.user_id,
    beginn: termin.beginn,
    angenommen: angenommen === true,
    beantwortet_am: new Date().toISOString(),
  });
  if (error) {
    console.error("Antwort nicht gespeichert:", error.code, error.message);
    redirect("/kundenportal?antwort=fehler");
  }
  revalidatePath("/kundenportal");
  redirect("/kundenportal");
}
