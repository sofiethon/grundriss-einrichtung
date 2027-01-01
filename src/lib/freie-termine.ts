import "server-only";
import ICAL from "ical.js";
import { serverZugang } from "@/lib/kundinnen";
import { TERMIN_ZEITZONE } from "@/lib/termin";

// Termine aus dem veröffentlichten Apple-Kalender „Beratung“ (iCloud). Der Titel eines Eintrags entscheidet:
// „frei“ oder „Beratung frei“ = öffentlich buchbar, die E-Mail einer Kundin = ihr Termin im Kundenportal, alles andere zählt nicht.
// Titel und Notizen verlassen den Server nie.

const FREI_TITEL = ["frei", "beratung frei"];
const TAGE_VORAUS = 28;
const TAGE_VORAUS_PORTAL = 365;
const TAG = 24 * 60 * 60 * 1000;
// Die Anzeige hat keine Jahreszahl – darum sperren nur Anfragen aus den letzten Wochen eine Zeit
const SPERRE_TAGE = 60;
// Schutz gegen endlose Serien
const MAX_WIEDERHOLUNGEN = 5000;

type Eintrag = { beginn: Date; titel: string; ort: string };

/** Alle Einträge mit Uhrzeit, die zwischen „von“ und „bis“ beginnen, ohne ganztägige und abgesagte */
function eintraege(ics: string, von: number, bis: number): Eintrag[] {
  const kalender = new ICAL.Component(ICAL.parse(ics));
  for (const zone of kalender.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(zone);

  const alle = kalender.getAllSubcomponents("vevent");
  const ausnahmen = alle.filter((e) => e.hasProperty("recurrence-id"));
  const gefunden: Eintrag[] = [];

  const nimm = (start: ICAL.Time, eintrag: ICAL.Component) => {
    if (start.isDate || eintrag.getFirstPropertyValue("status") === "CANCELLED") return;
    const datum = start.toJSDate();
    if (datum.getTime() <= von || datum.getTime() > bis) return;
    const text = (feld: string) => String(eintrag.getFirstPropertyValue(feld) ?? "").trim();
    gefunden.push({ beginn: datum, titel: text("summary").toLowerCase(), ort: text("location") });
  };

  for (const vevent of alle) {
    if (vevent.hasProperty("recurrence-id")) continue;
    const event = new ICAL.Event(vevent, {
      exceptions: ausnahmen.filter((a) => a.getFirstPropertyValue("uid") === vevent.getFirstPropertyValue("uid")),
    });
    if (!event.isRecurring()) {
      nimm(event.startDate, vevent);
      continue;
    }
    const serie = event.iterator();
    for (let i = 0; i < MAX_WIEDERHOLUNGEN; i++) {
      const naechster = serie.next();
      if (!naechster) break;
      // Auch verschobene Einzeltermine einer Serie mit ihrer neuen Zeit
      const einzeln = event.getOccurrenceDetails(naechster);
      nimm(einzeln.startDate, einzeln.item.component);
      if (naechster.toJSDate().getTime() > bis + TAGE_VORAUS * TAG) break;
    }
  }
  return gefunden.sort((a, b) => a.beginn.getTime() - b.beginn.getTime());
}

/** „Mo 11.01., 10:00“ */
function beschriftung(datum: Date): string {
  const teile = new Intl.DateTimeFormat("de-AT", {
    timeZone: TERMIN_ZEITZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(datum);
  const teil = (art: Intl.DateTimeFormatPartTypes) => teile.find((t) => t.type === art)?.value ?? "";
  return `${teil("weekday").replace(".", "")} ${teil("day")}.${teil("month")}., ${teil("hour")}:${teil("minute")}`;
}

/** Der Kalender als Text – wirft, wenn er nicht lesbar ist; null, wenn der Link fehlt */
async function kalenderLesen(): Promise<string | null> {
  const adresse = process.env.BERATUNG_KALENDER_URL?.trim().replace(/^webcal:/, "https:");
  if (!adresse) return null;
  const antwort = await fetch(adresse, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!antwort.ok) throw new Error("Kalender nicht lesbar");
  return antwort.text();
}

export type KalenderTermin = { email: string; beginn: string; ort: string };

/** Alle kommenden Kundentermine (Titel = E-Mail) – null, wenn der Kalender gerade nicht lesbar ist. */
export async function kalenderTermine(dauer: number): Promise<KalenderTermin[] | null> {
  try {
    const ics = await kalenderLesen();
    if (ics === null) return null;
    const jetzt = Date.now();
    // Ein laufender Termin bleibt bis zu seinem Ende sichtbar
    return eintraege(ics, jetzt - dauer, jetzt + TAGE_VORAUS_PORTAL * TAG)
      .filter((e) => e.titel.includes("@"))
      .map((e) => ({ email: e.titel, beginn: e.beginn.toISOString(), ort: e.ort }));
  } catch (fehler) {
    console.error("Kundentermine nicht lesbar:", fehler instanceof Error ? fehler.name : "unbekannt");
    return null;
  }
}

/** Kommende Termine einer Kundin – null, wenn der Kalender gerade nicht lesbar ist. */
export async function kundinTermine(email: string, dauer: number) {
  const gesucht = email.trim().toLowerCase();
  return (await kalenderTermine(dauer))?.filter((t) => t.email === gesucht) ?? null;
}

/** Die freien Termine, ohne schon angefragte – null, wenn Kalender oder Datenbank gerade nicht lesbar sind. */
export async function freieTermine(): Promise<string[] | null> {
  const server = serverZugang();
  if (!server) return null;

  try {
    const jetzt = Date.now();
    const [ics, angefragt] = await Promise.all([
      kalenderLesen(),
      server
        .from("beratungsanfragen")
        .select("termin")
        .eq("storniert", false)
        .gte("erstellt_am", new Date(jetzt - SPERRE_TAGE * TAG).toISOString()),
    ]);
    if (ics === null || angefragt.error) {
      console.error("Freie Termine nicht lesbar:", ics === null ? "BERATUNG_KALENDER_URL fehlt" : angefragt.error?.code);
      return null;
    }
    const alle = eintraege(ics, jetzt, jetzt + TAGE_VORAUS * TAG);
    // Vergeben ist eine Zeit auch, wenn dort schon ein Kundentermin steht
    const belegt = new Set([
      ...angefragt.data.map((a) => a.termin as string),
      ...alle.filter((e) => e.titel.includes("@")).map((e) => beschriftung(e.beginn)),
    ]);
    const frei = alle.filter((e) => FREI_TITEL.includes(e.titel)).map((e) => beschriftung(e.beginn));
    return [...new Set(frei)].filter((t) => !belegt.has(t));
  } catch (fehler) {
    // Nur die Art des Fehlers: Die Meldung könnte den Kalender-Link enthalten
    console.error("Freie Termine nicht lesbar:", fehler instanceof Error ? fehler.name : "unbekannt");
    return null;
  }
}
