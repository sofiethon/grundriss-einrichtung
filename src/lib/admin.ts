import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Anmeldung für Sofie (INN-25). „Angemeldet“ allein reicht nie: Das Konto muss in der Tabelle admins stehen.

/** Supabase-Zugang mit der Anmeldung aus den Cookies – oder null, wenn hier nicht Sofie angemeldet ist. */
export async function adminZugang() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  // Die Regel der Tabelle admins lässt nur die eigene Zeile lesen
  const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return admin ? supabase : null;
}

/** In jeder Seite und jeder Server Action unter /admin: sonst weiter nach /anmelden. */
export async function pruefeAdmin() {
  const supabase = await adminZugang();
  if (!supabase) redirect("/anmelden");
  return supabase;
}

/** Wohin nach der Anmeldung? Nur diese festen Ziele – eine fremde Adresse im Link wird nie übernommen. */
export function zielNachAnmeldung(weiter: unknown) {
  return weiter === "wohnungen" || weiter === "/admin/wohnungen" ? "/admin/wohnungen" : "/admin/anfragen";
}
