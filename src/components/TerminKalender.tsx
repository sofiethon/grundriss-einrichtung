"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONATE = [
  "Jänner", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

type Zeit = { wert: string; uhrzeit: string };
type Tag = { schluessel: string; name: string; tag: number; monat: number; jahr: number; zeiten: Zeit[] };

/** „Mo 11.01., 14:00“, nach Tagen gebündelt. Die Anzeige hat keine Jahreszahl: Ein früherer Monat heißt nächstes Jahr. */
function freieTage(termine: string[]): Tag[] {
  const jetzt = new Date();
  const tage = new Map<string, Tag>();
  for (const wert of termine) {
    const teile = /^(\S+ (\d{2})\.(\d{2})\.), (\d{2}:\d{2})$/.exec(wert);
    if (!teile) continue;
    const [, name, tag, monat, uhrzeit] = teile;
    const m = Number(monat) - 1;
    const jahr = jetzt.getFullYear() + (m < jetzt.getMonth() ? 1 : 0);
    const schluessel = `${jahr}-${monat}-${tag}`;
    if (!tage.has(schluessel)) tage.set(schluessel, { schluessel, name, tag: Number(tag), monat: m, jahr, zeiten: [] });
    tage.get(schluessel)!.zeiten.push({ wert, uhrzeit });
  }
  return [...tage.values()].sort((a, b) => a.schluessel.localeCompare(b.schluessel));
}

// Monatskalender: Tage mit freien Terminen sind hinterlegt, darunter die Uhrzeiten des gewählten Tages.
export default function TerminKalender({
  termine,
  termin,
  waehlen,
  fehler,
  children,
}: {
  termine: string[];
  termin: string;
  waehlen: (termin: string) => void;
  /** Meldung, wenn noch keine Zeit gewählt ist */
  fehler?: React.ReactNode;
  /** Steht am Laptop rechts, auf halber Höhe des Monats; am Handy unter den Uhrzeiten */
  children: React.ReactNode;
}) {
  const [gewaehlterTag, setGewaehlterTag] = useState("");
  const [gezeigterMonat, setGezeigterMonat] = useState("");
  const tage = freieTage(termine);
  const tag = tage.find((t) => t.schluessel === gewaehlterTag) ?? tage[0];
  if (!tag) return null;

  // Nur Monate, in denen etwas frei ist
  const monate = [...new Set(tage.map((t) => t.schluessel.slice(0, 7)))];
  const monat = monate.includes(gezeigterMonat) ? gezeigterMonat : tag.schluessel.slice(0, 7);
  const index = monate.indexOf(monat);
  const jahr = Number(monat.slice(0, 4));
  const m = Number(monat.slice(5)) - 1;
  const leer = (new Date(jahr, m, 1).getDay() + 6) % 7; // Woche beginnt am Montag
  const anzahl = new Date(jahr, m + 1, 0).getDate();

  function zeigeMonat(neu: string) {
    setGezeigterMonat(neu);
    waehleTag(tage.find((t) => t.schluessel.startsWith(neu))!.schluessel);
  }

  function waehleTag(schluessel: string) {
    if (schluessel === tag.schluessel) return;
    setGewaehlterTag(schluessel);
    // Die Uhrzeit des alten Tages ist nicht mehr sichtbar, also auch nicht mehr gewählt
    waehlen("");
  }

  return (
    <div className="md:grid md:grid-cols-2 md:gap-x-12">
      <div className="md:col-start-1 md:row-start-1">
        <p className="text-small text-muted">Termin</p>
        {fehler}
        <div className="mt-2 border-t border-line pt-2">
          <div className="flex items-center justify-between">
            <MonatsKnopf
              name="Voriger Monat"
              ziel={monate[index - 1]}
              zeige={zeigeMonat}
              icon={<ChevronLeft aria-hidden="true" size={22} strokeWidth={1.5} />}
            />
            <p aria-live="polite" className="text-body">
              {MONATE[m]} {jahr}
            </p>
            <MonatsKnopf
              name="Nächster Monat"
              ziel={monate[index + 1]}
              zeige={zeigeMonat}
              icon={<ChevronRight aria-hidden="true" size={22} strokeWidth={1.5} />}
            />
          </div>

          <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-small text-muted">
            {WOCHENTAGE.map((w) => (
              <span key={w} className="py-2">
                {w}
              </span>
            ))}
          </div>
          <ul className="grid grid-cols-7 justify-items-center gap-y-1">
            {Array.from({ length: anzahl }, (_, i) => {
              const frei = tage.find((t) => t.monat === m && t.jahr === jahr && t.tag === i + 1);
              const gewaehlt = frei?.schluessel === tag.schluessel;
              return (
                <li key={i} style={i === 0 ? { gridColumnStart: leer + 1 } : undefined}>
                  {frei ? (
                    <button
                      type="button"
                      onClick={() => waehleTag(frei.schluessel)}
                      aria-pressed={gewaehlt}
                      aria-label={`${frei.name}, ${frei.zeiten.length === 1 ? "1 freier Termin" : `${frei.zeiten.length} freie Termine`}`}
                      className={`flex size-11 cursor-pointer items-center justify-center rounded-full text-body ${
                        gewaehlt ? "bg-foreground text-background" : "bg-surface"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ) : (
                    <span className="flex size-11 items-center justify-center text-body text-line">{i + 1}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="md:col-start-1 md:row-start-2">
        <p className="mt-4 border-t border-line pt-3 text-small text-muted">Uhrzeit am {tag.name}</p>
        <ul role="radiogroup" aria-label={`Uhrzeit am ${tag.name}`} className="mt-2 grid grid-cols-3 gap-2">
          {tag.zeiten.map((z) => (
            <li key={z.wert}>
              <label
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full border text-body ${
                  z.wert === termin ? "border-foreground bg-foreground text-background" : "border-line"
                }`}
              >
                <input
                  type="radio"
                  name="termin"
                  value={z.wert}
                  checked={z.wert === termin}
                  onChange={() => waehlen(z.wert)}
                  aria-label={z.wert}
                  className="sr-only"
                />
                {z.uhrzeit}
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 md:col-start-2 md:row-start-1 md:mt-0 md:self-center md:pt-9">{children}</div>
    </div>
  );
}

function MonatsKnopf({
  name,
  ziel,
  zeige,
  icon,
}: {
  name: string;
  ziel: string | undefined;
  zeige: (monat: string) => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => ziel && zeige(ziel)}
      disabled={!ziel}
      aria-label={name}
      className="flex size-11 cursor-pointer items-center justify-center rounded-full disabled:invisible"
    >
      {icon}
    </button>
  );
}
