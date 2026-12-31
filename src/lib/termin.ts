// Beratungstermin im Kundenportal (INN-67): Sofie trägt Datum, Uhrzeit (Wiener Zeit) und Ort ein,
// die Kundin sieht den Termin und holt sich eine Kalender-Datei. Ein Termin dauert 1 Stunde.

export const TERMIN_ZEITZONE = "Europe/Vienna";
export const TERMIN_DAUER_MS = 60 * 60 * 1000;
export const TERMIN_ORT_MAX = 120;
/** Titel des Eintrags im Kalender – Wunsch Sofie, 29.12. */
export const TERMIN_TITEL = "Beratungstermin SoTho Interiors";
export const TERMIN_ORT_VORSCHLAEGE = ["Bei Ihnen vor Ort", "Videocall"];

export type Termin = { termin_beginn: string | null; termin_ort: string | null };

/** Abstand der Wiener Zeit zu UTC (in ms) zu einem Zeitpunkt – berücksichtigt Sommer- und Winterzeit. */
function wienVersatz(zeitpunkt: number) {
  const teile = new Intl.DateTimeFormat("en-US", {
    timeZone: TERMIN_ZEITZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(zeitpunkt));
  const wert = (typ: string) => Number(teile.find((t) => t.type === typ)?.value);
  const alsUtc = Date.UTC(wert("year"), wert("month") - 1, wert("day"), wert("hour"), wert("minute"), wert("second"));
  return alsUtc - Math.floor(zeitpunkt / 1000) * 1000;
}

/** „2027-01-12“ und „10:00“ in Wiener Zeit → Zeitpunkt; null, wenn Datum oder Uhrzeit nicht gültig ist. */
export function wienZuZeitpunkt(datum: string, zeit: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  const z = /^(\d{2}):(\d{2})$/.exec(zeit);
  if (!d || !z) return null;
  const [jahr, monat, tag, stunde, minute] = [d[1], d[2], d[3], z[1], z[2]].map(Number);
  if (stunde > 23 || minute > 59) return null;
  const alsUtc = Date.UTC(jahr, monat - 1, tag, stunde, minute);
  const probe = new Date(alsUtc);
  if (probe.getUTCFullYear() !== jahr || probe.getUTCMonth() !== monat - 1 || probe.getUTCDate() !== tag) return null;
  // Zweimal rechnen, damit auch Tage mit Zeitumstellung stimmen
  let zeitpunkt = alsUtc - wienVersatz(alsUtc);
  zeitpunkt = alsUtc - wienVersatz(zeitpunkt);
  return new Date(zeitpunkt);
}

/** Zeitpunkt → Datum und Uhrzeit in Wiener Zeit, für die Felder im Admin. */
export function zeitpunktZuWien(iso: string) {
  const teile = new Intl.DateTimeFormat("en-CA", {
    timeZone: TERMIN_ZEITZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const wert = (typ: string) => teile.find((t) => t.type === typ)?.value ?? "";
  return { datum: `${wert("year")}-${wert("month")}-${wert("day")}`, zeit: `${wert("hour")}:${wert("minute")}` };
}

/** „Dienstag, 12. Jänner 2027, 10:00 Uhr“ */
export function terminText(iso: string) {
  const datum = new Intl.DateTimeFormat("de-AT", {
    timeZone: TERMIN_ZEITZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
  const zeit = new Intl.DateTimeFormat("de-AT", {
    timeZone: TERMIN_ZEITZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return `${datum}, ${zeit} Uhr`;
}

/** „Di., 12.01.2027, 10:00“ – kurz für die Kund*innen-Liste im Admin (INN-68) */
export function terminKurz(iso: string) {
  return new Intl.DateTimeFormat("de-AT", {
    timeZone: TERMIN_ZEITZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** Der Termin, den die Kundin sieht – nur, wenn er vollständig ist und noch nicht vorbei. */
export function kommenderTermin(t: Termin, jetzt = Date.now()) {
  if (!t.termin_beginn || !t.termin_ort) return null;
  const beginn = new Date(t.termin_beginn).getTime();
  if (Number.isNaN(beginn) || beginn + TERMIN_DAUER_MS <= jetzt) return null;
  return { beginn: t.termin_beginn, ort: t.termin_ort };
}

export const ohneSteuerzeichen = (text: string) => text.replace(/[\u0000-\u001f\u007f]/g, "");

/** Alle kommenden Termine: der im Admin eingetragene und die aus dem Kalender, ohne doppelte Zeiten */
export function alleTermine(admin: Termin, ausKalender: { beginn: string; ort: string }[]) {
  const eingetragen = kommenderTermin(admin);
  const je = new Map<number, { beginn: string; ort: string }>();
  for (const t of [...ausKalender, ...(eingetragen ? [eingetragen] : [])]) {
    je.set(new Date(t.beginn).getTime(), t);
  }
  return [...je.entries()].sort(([a], [b]) => a - b).map(([, t]) => t);
}

// ——— Kalender-Datei (iCalendar, RFC 5545) ———

const icsZeit = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const icsText = (text: string) =>
  ohneSteuerzeichen(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");

/** Zeilen über 75 Bytes werden umgebrochen; die Folgezeile beginnt mit einem Leerzeichen. */
function falten(zeile: string) {
  const encoder = new TextEncoder();
  const stuecke: string[] = [];
  let aktuell = "";
  let bytes = 0;
  for (const zeichen of zeile) {
    const laenge = encoder.encode(zeichen).length;
    const grenze = stuecke.length === 0 ? 75 : 74;
    if (bytes + laenge > grenze) {
      stuecke.push(aktuell);
      aktuell = "";
      bytes = 0;
    }
    aktuell += zeichen;
    bytes += laenge;
  }
  stuecke.push(aktuell);
  return stuecke.join("\r\n ");
}

export function kalenderDatei({ uid, beginn, ort }: { uid: string; beginn: string; ort: string }) {
  const start = new Date(beginn).getTime();
  const zeilen = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Grundriss & Einrichtungsberatung//Kundenportal//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsZeit(Date.now())}`,
    `DTSTART:${icsZeit(start)}`,
    `DTEND:${icsZeit(start + TERMIN_DAUER_MS)}`,
    `SUMMARY:${icsText(TERMIN_TITEL)}`,
    `LOCATION:${icsText(ort)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return zeilen.map(falten).join("\r\n") + "\r\n";
}
