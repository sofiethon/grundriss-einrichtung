"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { pruefeAdmin } from "@/lib/admin";
import { aktuelleAdresse, serverZugang } from "@/lib/kundinnen";
import { PROJEKTSTAND_WERTE } from "@/lib/projektstand";
import { ohneSteuerzeichen as ohneSteuer, TERMIN_ORT_MAX, wienZuZeitpunkt } from "@/lib/termin";
import { UNTERLAGE_ARTEN, UNTERLAGE_BUCKET, UNTERLAGE_MAX_BYTES, UNTERLAGE_TITEL_MAX } from "@/lib/unterlagen";

// „Einladen“ unter Kund*innen (INN-63): Supabase legt das Konto an und schickt die Einladungs-Mail.
// Die Mail führt auf /auth/confirm dieser Adresse; dort tauscht die App den Link gegen eine Anmeldung.

type Felder = "vorname" | "nachname" | "email";
export type EinladeZustand = {
  fehler: Partial<Record<Felder, string>>;
  meldung: string | null;
  ok: boolean;
  werte: Record<Felder, string>;
};

const schema = z.object({
  vorname: z.string().trim().min(1, "Bitte tragen Sie den Vornamen ein.").max(60, "Der Vorname ist zu lang."),
  nachname: z.string().trim().min(1, "Bitte tragen Sie den Nachnamen ein.").max(80, "Der Nachname ist zu lang."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Bitte tragen Sie die E-Mail ein.")
    .max(254, "Die E-Mail ist zu lang.")
    .pipe(z.email("Bitte prüfen Sie die E-Mail.")),
});

const FEHLER = "Die Einladung hat nicht geklappt. Bitte versuchen Sie es noch einmal.";

export async function einladen(_vorher: EinladeZustand, formData: FormData): Promise<EinladeZustand> {
  await pruefeAdmin();

  const werte = {
    vorname: String(formData.get("vorname") ?? ""),
    nachname: String(formData.get("nachname") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const eingabe = schema.safeParse(werte);
  if (!eingabe.success) {
    const fehler: EinladeZustand["fehler"] = {};
    for (const f of eingabe.error.issues) {
      const feld = f.path[0] as Felder;
      fehler[feld] ??= f.message;
    }
    return { fehler, meldung: null, ok: false, werte };
  }

  const server = serverZugang();
  if (!server) return { fehler: {}, meldung: FEHLER, ok: false, werte };

  const { vorname, nachname, email } = eingabe.data;
  const { data, error } = await server.auth.admin.inviteUserByEmail(email, {
    data: { vorname },
    redirectTo: `${await aktuelleAdresse()}/auth/confirm`,
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return { fehler: { email: "Für diese E-Mail gibt es schon ein Konto." }, meldung: null, ok: false, werte };
    }
    console.error("Einladen fehlgeschlagen:", error?.code, error?.message);
    return { fehler: {}, meldung: FEHLER, ok: false, werte };
  }

  const zeile = await server
    .from("kundinnen")
    .insert({ user_id: data.user.id, vorname, nachname, email });
  if (zeile.error) {
    console.error("Kundin nicht gespeichert:", zeile.error.code, zeile.error.message);
    // Kein Konto ohne Zeile in der Liste: sonst gäbe es eine Einladung, die Sofie nicht sieht
    await server.auth.admin.deleteUser(data.user.id);
    return { fehler: {}, meldung: FEHLER, ok: false, werte };
  }

  revalidatePath("/admin/kundinnen");
  return {
    fehler: {},
    meldung: `${vorname} ist eingeladen.`,
    ok: true,
    werte: { vorname: "", nachname: "", email: "" },
  };
}

// „Unterlagen“ bei einer Kundin (INN-65): Sofies Browser lädt die Datei direkt in den privaten Dateispeicher
// „unterlagen“, in den Ordner der Kundin (hochladen darf dort nur Admin). Danach trägt der Server sie hier ein –
// die Tabelle unterlagen darf nur der Server schreiben. Größe und Dateiart liest er aus dem Dateispeicher.

const UNTERLAGE_ENDUNGEN = Object.values(UNTERLAGE_ARTEN).join("|");
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const unterlageSchema = z.object({
  kundinId: z.uuid(),
  pfad: z.string().max(200),
  titel: z.string().trim().min(1).max(UNTERLAGE_TITEL_MAX),
  dateiname: z.string().trim().min(1).max(500),
});

const ohneSteuerzeichen = (text: string) => text.replace(/[\u0000-\u001f\u007f]/g, "");

export async function unterlageEintragen(eingabe: {
  kundinId: string;
  pfad: string;
  titel: string;
  dateiname: string;
}): Promise<{ ok: boolean }> {
  await pruefeAdmin();

  const geprueft = unterlageSchema.safeParse(eingabe);
  if (!geprueft.success) return { ok: false };
  const { kundinId, pfad } = geprueft.data;
  // Nur eine Datei im Ordner genau dieser Kundin, mit dem Namen, den der Browser vergeben hat
  if (!new RegExp(`^${kundinId}/${UUID}\\.(${UNTERLAGE_ENDUNGEN})$`).test(pfad)) return { ok: false };

  const server = serverZugang();
  if (!server) return { ok: false };

  const verwerfen = async (grund: string) => {
    console.error("Unterlage nicht eingetragen:", grund);
    await server.storage.from(UNTERLAGE_BUCKET).remove([pfad]);
    return { ok: false };
  };

  const { data: kundin } = await server.from("kundinnen").select("user_id").eq("user_id", kundinId).maybeSingle();
  if (!kundin) return verwerfen("Kundin nicht gefunden");

  const { data: datei, error: infoFehler } = await server.storage.from(UNTERLAGE_BUCKET).info(pfad);
  const art = datei?.contentType ?? "";
  const groesse = datei?.size ?? 0;
  if (infoFehler || !(art in UNTERLAGE_ARTEN) || groesse <= 0 || groesse > UNTERLAGE_MAX_BYTES) {
    return verwerfen(infoFehler?.message ?? "Datei passt nicht");
  }

  const titel = ohneSteuerzeichen(geprueft.data.titel).trim().slice(0, UNTERLAGE_TITEL_MAX);
  const dateiname = ohneSteuerzeichen(geprueft.data.dateiname).slice(0, 200) || "Unterlage";
  if (!titel) return verwerfen("Titel leer");

  const { error } = await server.from("unterlagen").insert({ user_id: kundinId, titel, pfad, dateiname, typ: art, groesse });
  if (error) return verwerfen(`${error.code} ${error.message}`);

  revalidatePath("/admin/kundinnen");
  revalidatePath("/kundenportal");
  return { ok: true };
}

// „Projektstand“ bei einer Kundin (INN-66): Sofie wählt einen der fünf Schritte, der Server speichert ihn –
// die Tabelle kundinnen darf nur der Server schreiben.
const projektstandSchema = z.object({ kundinId: z.uuid(), stand: z.enum(PROJEKTSTAND_WERTE) });

export async function projektstandSpeichern(eingabe: { kundinId: string; stand: string }): Promise<{ ok: boolean }> {
  await pruefeAdmin();

  const geprueft = projektstandSchema.safeParse(eingabe);
  if (!geprueft.success) return { ok: false };

  const server = serverZugang();
  if (!server) return { ok: false };

  const { kundinId, stand } = geprueft.data;
  const { data, error } = await server
    .from("kundinnen")
    .update({ projektstand: stand })
    .eq("user_id", kundinId)
    .select("user_id")
    .maybeSingle();
  if (error || !data) {
    console.error("Projektstand nicht gespeichert:", error?.code, error?.message ?? "Kundin nicht gefunden");
    return { ok: false };
  }

  revalidatePath("/admin/kundinnen");
  revalidatePath("/kundenportal");
  return { ok: true };
}

// „Entfernen“ (INN-65): Zeile und Datei weg – danach sieht die Kundin die Unterlage nicht mehr.
export async function unterlageEntfernen(id: string): Promise<{ ok: boolean }> {
  await pruefeAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false };

  const server = serverZugang();
  if (!server) return { ok: false };

  const { data: zeile, error } = await server.from("unterlagen").delete().eq("id", id).select("pfad").maybeSingle();
  if (error || !zeile) {
    console.error("Unterlage nicht entfernt:", error?.code, error?.message ?? "nicht gefunden");
    return { ok: false };
  }
  const { error: dateiFehler } = await server.storage.from(UNTERLAGE_BUCKET).remove([zeile.pfad]);
  if (dateiFehler) console.error("Datei der Unterlage nicht gelöscht:", dateiFehler.message);

  revalidatePath("/admin/kundinnen");
  revalidatePath("/kundenportal");
  return { ok: true };
}

// „Beratungstermin“ bei einer Kundin (INN-67): Datum und Uhrzeit (Wiener Zeit) und Ort – ein neuer Termin
// ersetzt den alten. Speichern und Entfernen nur über den Server, die Tabelle kundinnen darf nur er schreiben.
export type TerminFelder = "datum" | "zeit" | "ort";
export type TerminErgebnis = { ok: boolean; fehler?: Partial<Record<TerminFelder, string>> };

const terminSchema = z.object({
  kundinId: z.uuid(),
  datum: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte wählen Sie ein Datum."),
  zeit: z.string().regex(/^\d{2}:\d{2}$/, "Bitte wählen Sie eine Uhrzeit."),
  ort: z
    .string()
    .transform((o) => ohneSteuer(o).trim())
    .pipe(
      z
        .string()
        .min(1, "Bitte tragen Sie den Ort ein.")
        .max(TERMIN_ORT_MAX, `Der Ort darf höchstens ${TERMIN_ORT_MAX} Zeichen lang sein.`),
    ),
});

export async function terminSpeichern(eingabe: {
  kundinId: string;
  datum: string;
  zeit: string;
  ort: string;
}): Promise<TerminErgebnis> {
  await pruefeAdmin();

  const geprueft = terminSchema.safeParse(eingabe);
  if (!geprueft.success) {
    const fehler: Partial<Record<TerminFelder, string>> = {};
    for (const f of geprueft.error.issues) {
      const feld = f.path[0];
      if (feld === "datum" || feld === "zeit" || feld === "ort") fehler[feld] ??= f.message;
    }
    return { ok: false, fehler };
  }
  const { kundinId, datum, zeit, ort } = geprueft.data;
  const beginn = wienZuZeitpunkt(datum, zeit);
  if (!beginn) return { ok: false, fehler: { datum: "Bitte prüfen Sie Datum und Uhrzeit." } };

  const server = serverZugang();
  if (!server) return { ok: false };

  const { data, error } = await server
    .from("kundinnen")
    .update({ termin_beginn: beginn.toISOString(), termin_ort: ort })
    .eq("user_id", kundinId)
    .select("user_id")
    .maybeSingle();
  if (error || !data) {
    console.error("Termin nicht gespeichert:", error?.code, error?.message ?? "Kundin nicht gefunden");
    return { ok: false };
  }

  revalidatePath("/admin/kundinnen");
  revalidatePath("/kundenportal");
  return { ok: true };
}

export async function terminEntfernen(kundinId: string): Promise<{ ok: boolean }> {
  await pruefeAdmin();
  if (!z.uuid().safeParse(kundinId).success) return { ok: false };

  const server = serverZugang();
  if (!server) return { ok: false };

  const { data, error } = await server
    .from("kundinnen")
    .update({ termin_beginn: null, termin_ort: null })
    .eq("user_id", kundinId)
    .select("user_id")
    .maybeSingle();
  if (error || !data) {
    console.error("Termin nicht entfernt:", error?.code, error?.message ?? "Kundin nicht gefunden");
    return { ok: false };
  }

  revalidatePath("/admin/kundinnen");
  revalidatePath("/kundenportal");
  return { ok: true };
}
