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

// Anmelden mit E-Mail und Passwort (Supabase Auth).
// Nur die Adresse aus ADMIN_EMAIL kommt durch – jede andere lehnt das Formular ab, bevor es Supabase fragt.
export async function anmelden(_vorher: AnmeldeZustand, formData: FormData): Promise<AnmeldeZustand> {
  const email = String(formData.get("email") ?? "");
  const eingabe = anmeldeSchema.safeParse({ email, passwort: String(formData.get("passwort") ?? "") });
  if (!eingabe.success) {
    const leer = !email.trim() || !formData.get("passwort");
    return { meldung: leer ? "Bitte tragen Sie E-Mail und Passwort ein." : FALSCH, email };
  }

  const erlaubt = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!erlaubt || eingabe.data.email !== erlaubt) return { meldung: FALSCH, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: eingabe.data.email,
    password: eingabe.data.passwort,
  });
  if (error) return { meldung: FALSCH, email };

  redirect(zielNachAnmeldung(formData.get("weiter")));
}

// Abmelden: Supabase löscht die Anmelde-Cookies, dann zurück zur Anmeldung.
export async function abmelden() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/anmelden");
}
