import type { NextRequest } from "next/server";
import { kundinTermine } from "@/lib/freie-termine";
import { kundinZugang } from "@/lib/kundinnen";
import { alleTermine, kalenderDatei, TERMIN_DAUER_MS } from "@/lib/termin";

// „In meinen Kalender“ (INN-67): die Kalender-Datei zu einem eigenen Termin (?beginn=…).
// Ohne Anmeldung geht es vorher schon nach /anmelden (proxy.ts); hier zählt nur die angemeldete Kundin –
// die Regel der Tabelle kundinnen lässt sie nur ihre eigene Zeile lesen. Ohne kommenden Termin: nicht gefunden.

export async function GET(request: NextRequest) {
  const zugang = await kundinZugang();
  if (!zugang) return new Response("Nicht gefunden.", { status: 404 });

  // Die Adresse wählt nur unter den eigenen Terminen aus
  const beginn = request.nextUrl.searchParams.get("beginn");
  const ausKalender = (await kundinTermine(zugang.kundin.email, TERMIN_DAUER_MS)) ?? [];
  const termin = alleTermine(zugang.kundin, ausKalender).find((t) => t.beginn === beginn);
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
