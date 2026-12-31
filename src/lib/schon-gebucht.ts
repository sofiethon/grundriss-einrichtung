import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Eine Buchung je Person: gleiche E-Mail ODER gleiche Telefonnummer wie eine frühere, nicht stornierte Anfrage.
// Folgetermine macht Sofie persönlich aus.

/** „+43 664 / 12-34“, „0043664 1234“, „+43 0664 1234“ und „06641234“ sind dieselbe Nummer */
const nummer = (telefon: string) => telefon.replace(/[^0-9+]/g, "").replace(/^(\+43|0043|43)0?/, "0");

/** true/false – null, wenn die Datenbank gerade nicht antwortet. Die eigene Anfrage (zweimal getippt) zählt nicht. */
export async function schonGebucht(server: SupabaseClient, id: string, email: string, telefon: string) {
  const { data, error } = await server
    .from("beratungsanfragen")
    .select("email, telefon")
    .eq("storniert", false)
    .neq("id", id);
  if (error) {
    console.error("Frühere Anfragen nicht lesbar:", error.code, error.message);
    return null;
  }
  const mail = email.toLowerCase();
  return data.some((a) => a.email?.toLowerCase() === mail || nummer(a.telefon) === nummer(telefon));
}
