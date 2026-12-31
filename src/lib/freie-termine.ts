import "server-only";
import ICAL from "ical.js";
import { serverZugang } from "@/lib/kundinnen";
import { TERMIN_ZEITZONE } from "@/lib/termin";

// Freie Beratungstermine aus dem veröffentlichten Apple-Kalender „Beratung“ (iCloud):
// Jeder Eintrag mit Uhrzeit ist ein freier Termin. Titel und Notizen verlassen den Server nie.

const TAGE_VORAUS = 28;
const TAG = 24 * 60 * 60 * 1000;
// Die Anzeige hat keine Jahreszahl – darum sperren nur Anfragen aus den letzten Wochen eine Zeit
const SPERRE_TAGE = 60;
// Schutz gegen endlose Serien
const MAX_WIEDERHOLUNGEN = 5000;

/** Alle Startzeiten im Kalender zwischen jetzt und in vier Wochen, ohne ganztägige und abgesagte Einträge */
function startzeiten(ics: string, jetzt: number): Date[] {
  const kalender = new ICAL.Component(ICAL.parse(ics));
  for (const zone of kalender.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(zone);

  const alle = kalender.getAllSubcomponents("vevent");
  const ausnahmen = alle.filter((e) => e.hasProperty("recurrence-id"));
  const ende = jetzt + TAGE_VORAUS * TAG;
  const zeiten: Date[] = [];

  const nimm = (start: ICAL.Time, eintrag: ICAL.Component) => {
    if (start.isDate || eintrag.getFirstPropertyValue("status") === "CANCELLED") return;
    const datum = start.toJSDate();
    if (datum.getTime() > jetzt && datum.getTime() <= ende) zeiten.push(datum);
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
      if (naechster.toJSDate().getTime() > ende + TAGE_VORAUS * TAG) break;
    }
  }
  return zeiten.sort((a, b) => a.getTime() - b.getTime());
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

/** Die freien Termine, ohne schon angefragte – null, wenn Kalender oder Datenbank gerade nicht lesbar sind. */
export async function freieTermine(): Promise<string[] | null> {
  const adresse = process.env.BERATUNG_KALENDER_URL?.trim().replace(/^webcal:/, "https:");
  const server = serverZugang();
  if (!adresse || !server) {
    console.error("Freie Termine: BERATUNG_KALENDER_URL oder SUPABASE_SECRET_KEY fehlt.");
    return null;
  }

  try {
    const jetzt = Date.now();
    const [antwort, angefragt] = await Promise.all([
      fetch(adresse, { cache: "no-store", signal: AbortSignal.timeout(8000) }),
      server
        .from("beratungsanfragen")
        .select("termin")
        .eq("storniert", false)
        .gte("erstellt_am", new Date(jetzt - SPERRE_TAGE * TAG).toISOString()),
    ]);
    if (!antwort.ok || angefragt.error) {
      console.error("Freie Termine nicht lesbar:", antwort.status, angefragt.error?.code);
      return null;
    }
    const belegt = new Set(angefragt.data.map((a) => a.termin as string));
    const zeiten = startzeiten(await antwort.text(), jetzt).map(beschriftung);
    return [...new Set(zeiten)].filter((t) => !belegt.has(t));
  } catch (fehler) {
    // Nur die Art des Fehlers: Die Meldung könnte den Kalender-Link enthalten
    console.error("Freie Termine nicht lesbar:", fehler instanceof Error ? fehler.name : "unbekannt");
    return null;
  }
}
