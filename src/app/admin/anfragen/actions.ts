"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { kennungSchema } from "@/lib/beratung";
import { pruefeAdmin } from "@/lib/admin";
import { freieTermine, kundinTermine } from "@/lib/freie-termine";
import { aktuelleAdresse, serverZugang } from "@/lib/kundinnen";
import { alleTermine, TERMIN_DAUER_MS, terminText } from "@/lib/termin";
import { erinnerungsMail, terminMail, type MailErgebnis } from "@/lib/termin-mail";

// „Erledigt“ (INN-25): setzt erledigt = ja. Die Datenbank erlaubt das nur Sofie und nur für diese eine Spalte.
export async function alsErledigtMarkieren(id: string) {
  const supabase = await pruefeAdmin();
  const kennung = kennungSchema.safeParse(id);
  if (!kennung.success) return;

  const { error } = await supabase.from("beratungsanfragen").update({ erledigt: true }).eq("id", kennung.data);
  if (error) console.error("Anfrage nicht als erledigt markiert:", error.code, error.message);

  revalidatePath("/admin/anfragen");
}

// Stornieren und Verschieben: Schreiben darf nur der Server – darum zuerst prüfen, ob wirklich Sofie angemeldet ist.
// Danach geht die E-Mail hinaus; was passiert ist, steht als Meldung oben auf der Seite.

export async function stornieren(id: string, mitMail: boolean) {
  await pruefeAdmin();
  const kennung = kennungSchema.safeParse(id);
  const server = serverZugang();
  if (!kennung.success || !server) return zurueck("nicht-gespeichert");

  // Die Bedingung „noch nicht storniert“ verhindert eine zweite E-Mail bei doppeltem Klick
  const { data, error } = await server
    .from("beratungsanfragen")
    .update({ storniert: true })
    .eq("id", kennung.data)
    .eq("storniert", false)
    .select("email, termin")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("Anfrage nicht storniert:", error.code, error.message);
    return zurueck("nicht-gespeichert");
  }

  if (!mitMail) return zurueck("storniert");
  const mail = await terminMail({ email: data.email, alterTermin: data.termin });
  return zurueck("storniert", mail);
}

export async function verschieben(id: string, formData: FormData) {
  await pruefeAdmin();
  const kennung = kennungSchema.safeParse(id);
  const server = serverZugang();
  const neu = String(formData.get("termin") ?? "");
  if (!kennung.success || !server) return zurueck("nicht-gespeichert");

  // Nur Zeiten, die jetzt im Kalender frei sind
  const frei = await freieTermine();
  if (!frei) return zurueck("kalender");
  if (!frei.includes(neu)) return zurueck("nicht-frei");

  const { data: alt } = await server
    .from("beratungsanfragen")
    .select("email, termin")
    .eq("id", kennung.data)
    .eq("storniert", false)
    .maybeSingle();
  if (!alt) return zurueck("nicht-gespeichert");

  // erstellt_am bleibt; die neue Zeit ist ab jetzt gesperrt, die alte wieder frei
  const { data, error } = await server
    .from("beratungsanfragen")
    .update({ termin: neu, verschoben_von: alt.termin, erledigt: false })
    .eq("id", kennung.data)
    .eq("termin", alt.termin)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("Anfrage nicht verschoben:", error.code, error.message);
    return zurueck("nicht-gespeichert");
  }

  const mail = await terminMail({ email: alt.email, alterTermin: alt.termin, neuerTermin: neu });
  return zurueck("verschoben", mail);
}

// Falls die E-Mail nicht hinausging: noch einmal senden, passend zum Stand der Anfrage
export async function mailErneutSenden(id: string) {
  await pruefeAdmin();
  const kennung = kennungSchema.safeParse(id);
  const server = serverZugang();
  if (!kennung.success || !server) return zurueck("nicht-gespeichert");

  const { data } = await server
    .from("beratungsanfragen")
    .select("email, termin, storniert, verschoben_von")
    .eq("id", kennung.data)
    .maybeSingle();
  if (!data || (!data.storniert && !data.verschoben_von)) return zurueck("nicht-gespeichert");

  const mail = await terminMail(
    data.storniert
      ? { email: data.email, alterTermin: data.termin }
      : { email: data.email, alterTermin: data.verschoben_von, neuerTermin: data.termin },
  );
  return zurueck("erneut", mail);
}

// „Per E-Mail erinnern“: nur an eingeladene, aktive Kund*innen und nur zu einem ihrer kommenden Termine
export async function erinnern(userId: string, beginn: string) {
  await pruefeAdmin();
  const kennung = kennungSchema.safeParse(userId);
  const server = serverZugang();
  if (!kennung.success || !server) return zurueck("nicht-gespeichert");

  const { data: kundin } = await server
    .from("kundinnen")
    .select("email, aktiv_seit, termin_beginn, termin_ort")
    .eq("user_id", kennung.data)
    .maybeSingle();
  if (!kundin?.aktiv_seit) return zurueck("nicht-gespeichert");

  const ausKalender = (await kundinTermine(kundin.email, TERMIN_DAUER_MS)) ?? [];
  const termin = alleTermine(kundin, ausKalender).find((t) => t.beginn === beginn);
  if (!termin) return zurueck(ausKalender.length === 0 && (await kundinTermine(kundin.email, TERMIN_DAUER_MS)) === null ? "kalender" : "kein-termin");

  const mail = await erinnerungsMail(
    kundin.email,
    terminText(termin.beginn),
    termin.ort,
    `${await aktuelleAdresse()}/kundenportal`,
  );
  return zurueck("erinnert", mail);
}

function zurueck(was: string, mail?: MailErgebnis): never {
  revalidatePath("/admin/anfragen");
  redirect(`/admin/anfragen?meldung=${was}${mail ? `&mail=${mail}` : ""}`);
}
