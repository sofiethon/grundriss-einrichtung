"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { zielNachAnmeldung } from "@/lib/admin";

export type AnmeldeZustand = { meldung: string | null; email: string };

// Immer derselbe Satz – egal ob E-Mail oder Passwort falsch ist (festgelegt im Issue INN-25).
const FALSCH = "E-Mail oder Passwort stimmt nicht.";

const anmeldeSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  passwort: z.string().min(1).max(200),
});

// Anmelden mit E-Mail und Passwort (Supabase Auth). Konten gibt es nur für Sofie und für eingeladene
// Kund*innen (INN-63) – die Registrierung ist in Supabase aus.
// Danach: Sofie (Zeile in admins) in den Admin, eine Kundin (Zeile in kundinnen, Passwort gesetzt) ins Kundenportal.
// Ein Konto, das keins von beiden ist, wird gleich wieder abgemeldet.
export async function anmelden(_vorher: AnmeldeZustand, formData: FormData): Promise<AnmeldeZustand> {
  const email = String(formData.get("email") ?? "");
  const eingabe = anmeldeSchema.safeParse({ email, passwort: String(formData.get("passwort") ?? "") });
  if (!eingabe.success) {
    const leer = !email.trim() || !formData.get("passwort");
    return { meldung: leer ? "Bitte tragen Sie E-Mail und Passwort ein." : FALSCH, email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: eingabe.data.email,
    password: eingabe.data.passwort,
  });
  if (error || !data.user) return { meldung: FALSCH, email };

  const [admin, kundin] = await Promise.all([
    supabase.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle(),
    supabase.from("kundinnen").select("aktiv_seit").eq("user_id", data.user.id).maybeSingle<{ aktiv_seit: string | null }>(),
  ]);
  if (admin.data) redirect(zielNachAnmeldung(formData.get("weiter")));
  if (kundin.data?.aktiv_seit) redirect("/kundenportal");

  await supabase.auth.signOut();
  return { meldung: FALSCH, email };
}

// Abmelden: Supabase löscht die Anmelde-Cookies, dann zurück zur Anmeldung.
export async function abmelden() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/anmelden");
}
