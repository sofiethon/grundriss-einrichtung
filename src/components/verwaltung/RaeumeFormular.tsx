"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { raeumeSpeichern, type FormZustand } from "@/app/admin/wohnungen/actions";
import { FELD_KLASSE, FeldMeldung, Rueckmeldung, SpeichernKnopf } from "@/components/verwaltung/Feld";

// Abschnitt „Räume“ (INN-27): Namen untereinander, „Raum hinzufügen“, Entfernen mit dem Kreuz.
// Die Fotos wählen ihren Raum aus dieser Liste.

type Zeile = { id: string; name: string; schluessel: string };

let zaehler = 0;
const neuerSchluessel = () => `neu-${++zaehler}`;

function alsZeilen(json: string | undefined): Zeile[] {
  const liste = JSON.parse(json || "[]") as { id: string; name: string }[];
  return liste.map((r) => ({ ...r, schluessel: r.id || neuerSchluessel() }));
}

export default function RaeumeFormular({ slug, raeume }: { slug: string; raeume: { id: string; name: string }[] }) {
  const [zustand, absenden, laeuft] = useActionState<FormZustand, FormData>(raeumeSpeichern.bind(null, slug), {
    fehler: {},
    meldung: null,
    werte: { raeume: JSON.stringify(raeume) },
  });

  // Nach jedem Speichern die Liste aus der Antwort übernehmen (neue Räume haben dann ihre Kennung)
  const [zeilen, setZeilen] = useState<Zeile[]>(() => alsZeilen(zustand.werte.raeume));
  const [letzterZustand, setLetzterZustand] = useState(zustand);
  if (zustand !== letzterZustand) {
    setLetzterZustand(zustand);
    setZeilen(alsZeilen(zustand.werte.raeume));
  }

  const aendern = (schluessel: string, name: string) =>
    setZeilen((z) => z.map((r) => (r.schluessel === schluessel ? { ...r, name } : r)));

  return (
    <form action={absenden} noValidate>
      {zeilen.length === 0 ? (
        <p className="text-body leading-snug">Noch keine Räume. Tippen Sie auf „Raum hinzufügen“.</p>
      ) : (
        <ul className="space-y-3">
          {zeilen.map((r, i) => (
            <li key={r.schluessel} className="relative">
              <input type="hidden" name="raum_id" value={r.id} />
              <label htmlFor={`raum-${r.schluessel}`} className="sr-only">
                Raum {i + 1}
              </label>
              <input
                id={`raum-${r.schluessel}`}
                name="raum_name"
                value={r.name}
                maxLength={40}
                placeholder="z. B. Wohnzimmer"
                onChange={(e) => aendern(r.schluessel, e.target.value)}
                className={`${FELD_KLASSE} pr-16`}
              />
              <button
                type="button"
                aria-label={`${r.name || "Raum"} entfernen`}
                onClick={() => setZeilen((z) => z.filter((x) => x.schluessel !== r.schluessel))}
                className="absolute top-1/2 right-1.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-foreground"
              >
                <X aria-hidden="true" size={20} strokeWidth={1.25} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setZeilen((z) => [...z, { id: "", name: "", schluessel: neuerSchluessel() }])}
        className="mt-3 inline-flex min-h-11 items-center gap-2 text-body"
      >
        <Plus aria-hidden="true" size={20} strokeWidth={1.25} />
        Raum hinzufügen
      </button>

      <FeldMeldung text={zustand.fehler.raeume} />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <SpeichernKnopf laeuft={laeuft} />
        {zustand.meldung === "Gespeichert." && <Rueckmeldung text={zustand.meldung} />}
      </div>
      {zustand.meldung && zustand.meldung !== "Gespeichert." && <FeldMeldung text={zustand.meldung} />}
    </form>
  );
}
