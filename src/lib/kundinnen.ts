import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// Kundenportal (INN-63): Kund*innen bekommen ein Konto nur über eine Einladung von Sofie.
// Eine Kundin ist, wer angemeldet ist UND eine Zeile in der Tabelle kundinnen hat.

export type Kundin = {
  user_id: string;
  vorname: string;
  email: string;
  aktiv_seit: string | null;
  /** INN-66: Schritt der Schrittleiste im Kundenportal */
  projektstand: string;
  /** INN-67: nächster Beratungstermin (Beginn und Ort, beide leer ohne Termin) */
  termin_beginn: string | null;
  termin_ort: string | null;
};

/** Die angemeldete Kundin – oder null, wenn hier keine Kundin angemeldet ist (auch Sofie ist keine Kundin). */
export async function kundinZugang() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  // Die Regel der Tabelle kundinnen lässt eine Kundin nur ihre eigene Zeile lesen
  const { data: kundin } = await supabase
    .from("kundinnen")
    .select("user_id, vorname, email, aktiv_seit, projektstand, termin_beginn, termin_ort")
    .eq("user_id", userId)
    .maybeSingle<Kundin>();
  return kundin ? { supabase, kundin } : null;
}

/**
 * Supabase mit SUPABASE_SECRET_KEY – nur am Server, nur für das, was die Regeln der Datenbank
 * niemandem über die Website erlauben: Einladen und Zeilen in kundinnen schreiben.
 */
export function serverZugang() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    console.error("Kundinnen: NEXT_PUBLIC_SUPABASE_URL oder SUPABASE_SECRET_KEY fehlt.");
    return null;
  }
  return createSupabaseClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Die Adresse, unter der die App gerade läuft (lokal, Vorschau oder live) – aus den Request-Headern. */
export async function aktuelleAdresse() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const lokal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = h.get("x-forwarded-proto") ?? (lokal ? "http" : "https");
  return `${proto}://${host}`;
}
