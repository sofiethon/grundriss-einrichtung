"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { kundinZugang, serverZugang } from "@/lib/kundinnen";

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
