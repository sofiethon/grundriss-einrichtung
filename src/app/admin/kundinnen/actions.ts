"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { pruefeAdmin } from "@/lib/admin";
import { aktuelleAdresse, serverZugang } from "@/lib/kundinnen";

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
