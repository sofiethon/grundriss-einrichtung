import { kundinZugang } from "@/lib/kundinnen";
import { kalenderDatei, kommenderTermin } from "@/lib/termin";

// „In meinen Kalender“ (INN-67): die Kalender-Datei zum eigenen Beratungstermin.
// Ohne Anmeldung geht es vorher schon nach /anmelden (proxy.ts); hier zählt nur die angemeldete Kundin –
// die Regel der Tabelle kundinnen lässt sie nur ihre eigene Zeile lesen. Ohne kommenden Termin: nicht gefunden.

export async function GET() {
  const zugang = await kundinZugang();
  if (!zugang) return new Response("Nicht gefunden.", { status: 404 });

  const termin = kommenderTermin(zugang.kundin);
  if (!termin) return new Response("Nicht gefunden.", { status: 404 });

  const inhalt = kalenderDatei({
    uid: `${zugang.kundin.user_id}-${new Date(termin.beginn).getTime()}@grundriss-einrichtung`,
    beginn: termin.beginn,
    ort: termin.ort,
  });

  return new Response(inhalt, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="beratungstermin.ics"',
      // Persönliche Daten: kein Zwischenspeicher darf die Datei für andere aufheben
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
