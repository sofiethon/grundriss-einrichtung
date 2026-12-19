"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import TeilenKnopf from "@/components/TeilenKnopf";
import { setzeGezeigtesDesign } from "@/lib/gezeigtes-design";
import Vergleich, { BILD_GROESSE } from "@/components/Vergleich";
import WunschFeld from "@/components/WunschFeld";
import { LEEREN, MELDUNGEN, stilIds, stilName, zaehlerText, type RedesignAntwort, type Stil } from "@/lib/redesign";
import type { Vorrat } from "@/lib/vorrat";

// Redesign-Bildschirm (INN-22): oben das Bild (Foto, mit Ergebnis der Vorher/Nachher-Regler),
// darunter der KI-Hinweis und die Stile als Reihe zum Wischen. Der Regler kommt aus dem Paket react-compare-slider.

type Props = {
  wohnungId: string;
  foto: { id: string; datei: string; raum: string; eingerichtet: boolean };
  /** Pillen zum Wechseln des Raums – leer, wenn die Wohnung nur ein Foto mit Redesign hat */
  raeume: { id: string; name: string }[];
  /** Fertige Bilder je Stil (aus Supabase) */
  vorrat: Vorrat;
  /** Stil aus der Adresse (&stil=japandi) */
  startStil: Stil | null;
  /** „Heute noch x von 5“ – null, wenn der Server es nicht lesen kann */
  zaehler: { rest: number; grenze: number; tagVoll: boolean } | null;
  /** Hat die Wohnung einen Grundriss? Ohne endet der KI-Hinweis nach „so könnte es aussehen.“ (INN-27) */
  mitGrundriss: boolean;
};

const ZWANZIG_SEKUNDEN = 20_000;

export default function Redesign({
  wohnungId,
  foto,
  raeume,
  vorrat: startVorrat,
  startStil,
  zaehler: startZaehler,
  mitGrundriss,
}: Props) {
  const [vorrat, setVorrat] = useState<Vorrat>(startVorrat);
  // Gezeigt wird ein Stil nur, wenn sein Bild da ist; sonst das Foto allein
  const [gezeigt, setGezeigt] = useState<Stil | null>(startStil && startVorrat[startStil] ? startStil : null);
  const [laedt, setLaedt] = useState<Stil | null>(null);
  const [lange, setLange] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [zaehler, setZaehler] = useState(startZaehler && { rest: startZaehler.rest, grenze: startZaehler.grenze });
  const [grenzeErreicht, setGrenzeErreicht] = useState(
    !!startZaehler && (startZaehler.rest === 0 || startZaehler.tagVoll),
  );
  // Welcher Satz zur Grenze gilt (INN-21): eigene 5 aufgebraucht oder Tagesgrenze für alle
  const [grenzeGrund, setGrenzeGrund] = useState<"limit_besucher" | "limit_tag">(
    startZaehler?.tagVoll && startZaehler.rest > 0 ? "limit_tag" : "limit_besucher",
  );
  // Bild mit eigenem Wunsch (INN-30) – liegt nicht im Vorrat und gilt nur für den Stil, zu dem es gehört
  const [wunschBild, setWunschBild] = useState<{ stil: Stil; id: string; bild: string } | null>(null);
  const [wunschMeldung, setWunschMeldung] = useState<string | null>(null);
  // Sperre gegen Doppeltippen: wirkt sofort, auch bevor die Kacheln neu gezeichnet sind
  const sperre = useRef(false);

  // Nach 20 Sekunden wechselt der Satz im Schleier
  useEffect(() => {
    if (!laedt) return;
    const uhr = setTimeout(() => setLange(true), ZWANZIG_SEKUNDEN);
    return () => clearTimeout(uhr);
  }, [laedt]);

  /** Den Stil in die Adresse schreiben (ohne neu zu laden), damit „Zurück“ und Neuladen dasselbe zeigen */
  function adresseMit(stil: Stil | null) {
    const params = new URLSearchParams({ foto: foto.id });
    if (stil) params.set("stil", stil);
    window.history.replaceState(null, "", `?${params}`);
  }

  async function waehlen(stil: Stil) {
    if (sperre.current) return;
    setMeldung(null);
    setWunschMeldung(null);
    // Ein anderer Stil zeigt wieder das Bild aus dem Vorrat
    if (wunschBild && wunschBild.stil !== stil) setWunschBild(null);

    // Aus dem Vorrat: sofort zeigen, ohne die KI zu fragen
    const fertig = vorrat[stil];
    if (fertig) {
      setGezeigt(stil);
      adresseMit(stil);
      return;
    }
    if (grenzeErreicht) return;
    await erzeugen(stil, null);
  }

  /** Eigener Wunsch zum gezeigten Stil (INN-30): immer ein neues Bild, nie aus dem Vorrat */
  async function wunschAbschicken(wunsch: string) {
    if (sperre.current || !gezeigt || gezeigt === LEEREN || grenzeErreicht) return;
    setMeldung(null);
    setWunschMeldung(null);
    await erzeugen(gezeigt, wunsch);
  }

  async function erzeugen(stil: Stil, wunsch: string | null) {
    sperre.current = true;
    setLaedt(stil);
    setLange(false);
    adresseMit(stil);

    let ergebnis: RedesignAntwort;
    try {
      const antwort = await fetch("/api/redesign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(wunsch ? { foto_id: foto.id, stil, wunsch } : { foto_id: foto.id, stil }),
      });
      ergebnis = (await antwort.json()) as RedesignAntwort;
    } catch {
      ergebnis = { status: "fehler" };
    }

    switch (ergebnis.status) {
      case "neu":
      case "fertig": {
        const fertig = { id: ergebnis.id, bild: ergebnis.bild };
        if (wunsch) setWunschBild({ stil, ...fertig });
        else setVorrat((bisher) => ({ ...bisher, [stil]: fertig }));
        setGezeigt(stil);
        if (ergebnis.status === "neu") {
          setZaehler({ rest: ergebnis.rest, grenze: ergebnis.grenze });
          if (ergebnis.rest === 0) {
            setGrenzeErreicht(true);
            setGrenzeGrund("limit_besucher");
          }
        }
        break;
      }
      case "limit_besucher":
      case "limit_tag":
        setMeldung(MELDUNGEN[ergebnis.status]);
        setGrenzeErreicht(true);
        setGrenzeGrund(ergebnis.status);
        if (ergebnis.status === "limit_besucher") setZaehler((z) => z && { ...z, rest: 0 });
        break;
      case "wunsch_fehler":
      case "abgelehnt":
        // Nur mit Wunsch möglich: Meldung direkt am Feld
        setWunschMeldung(wunsch ? MELDUNGEN[ergebnis.status === "abgelehnt" ? "wunsch_ungueltig" : "wunsch_fehler"] : null);
        if (!wunsch) setMeldung(MELDUNGEN.fehler);
        break;
      case "pausiert":
      case "zeit":
        setMeldung(MELDUNGEN[ergebnis.status]);
        break;
      default:
        setMeldung(MELDUNGEN.fehler);
    }
    if (ergebnis.status !== "neu" && ergebnis.status !== "fertig") adresseMit(gezeigt);
    sperre.current = false;
    setLaedt(null);
  }

  const kacheln: Stil[] = foto.eingerichtet ? [...stilIds, LEEREN] : stilIds;
  // Mit Wunsch zu diesem Stil: das eigene Bild, sonst das aus dem Vorrat
  const mitWunsch = !!wunschBild && wunschBild.stil === gezeigt;
  const ergebnis = mitWunsch ? wunschBild : gezeigt ? vorrat[gezeigt] : undefined;
  // Das Wunsch-Feld gibt es, sobald ein Stil mit Bild zu sehen ist – nicht bei „Raum leeren“
  const wunschMoeglich = !!gezeigt && gezeigt !== LEEREN && !!vorrat[gezeigt];

  // Für den Fuß-Balken (INN-24): „Beratung zu diesem Stil buchen“, sobald ein Ergebnis zu sehen ist –
  // nicht während ein neues Bild entsteht und nicht bei „Raum leeren“.
  const designFuerBeratung = ergebnis && gezeigt && gezeigt !== LEEREN && !laedt ? ergebnis.id : null;
  useEffect(() => {
    setzeGezeigtesDesign(designFuerBeratung);
  }, [designFuerBeratung]);
  useEffect(() => () => setzeGezeigtesDesign(null), []);

  return (
    <div className="flex flex-col">
      {raeume.length > 0 && (
        <nav aria-label="Raum wählen" className="mb-3">
          <ul className="flex gap-2">
            {raeume.map((raum) => {
              const aktiv = raum.id === foto.id;
              const ziel = new URLSearchParams({ foto: raum.id });
              if (gezeigt) ziel.set("stil", gezeigt);
              return (
                <li key={raum.id}>
                  <Link
                    href={`/wohnung/${wohnungId}/redesign?${ziel}`}
                    replace
                    scroll={false}
                    aria-current={aktiv ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-full px-4 text-small ${
                      aktiv ? "bg-foreground text-background" : "bg-surface text-foreground"
                    }`}
                  >
                    {raum.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Über dem Bild mit Wunsch (INN-30): „Skandinavisch · mit Ihrem Wunsch“ und der Weg zurück zum Vorrat */}
      {mitWunsch && gezeigt && !laedt && (
        <div className="mb-1 flex items-center justify-between gap-4">
          <p className="text-small">{stilName(gezeigt)} · mit Ihrem Wunsch</p>
          <button
            type="button"
            onClick={() => setWunschBild(null)}
            className="min-h-11 shrink-0 text-small underline underline-offset-2"
          >
            Ohne Wunsch ansehen
          </button>
        </div>
      )}

      {/* Das Bild in voller Breite im Seitenverhältnis des Fotos (3 : 2) */}
      <div className="relative aspect-[3/2] overflow-hidden bg-surface">
        {ergebnis && gezeigt ? (
          <Vergleich
            key={ergebnis.bild}
            foto={foto.datei}
            raum={foto.raum}
            kiBild={ergebnis.bild}
            stilName={stilName(gezeigt)}
          />
        ) : (
          <Image src={foto.datei} alt={foto.raum} fill sizes={BILD_GROESSE} preload className="object-cover" />
        )}

        {/* Schleier während des Erzeugens – keine Prozentanzeige */}
        {laedt && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 px-8">
            <p className="text-center text-body leading-snug">{lange ? MELDUNGEN.laedtLange : MELDUNGEN.laedt}</p>
          </div>
        )}

        {/* Meldungen der Route stehen über dem Foto auf hellem Grund */}
        {meldung && !laedt && (
          <div className="absolute inset-x-3 bottom-3 z-10 bg-background px-4 py-3">
            <p className="text-small leading-snug">{meldung}</p>
          </div>
        )}
      </div>

      {/* Für Screenreader: was gerade passiert */}
      <p role="status" className="sr-only">
        {laedt
          ? lange
            ? MELDUNGEN.laedtLange
            : MELDUNGEN.laedt
          : (meldung ?? (gezeigt ? `${stilName(gezeigt)} wird gezeigt.` : ""))}
      </p>

      {/* KI-Hinweis, rechts daneben „Teilen“ – nur, wenn ein Ergebnis da ist (INN-23) */}
      <div className="mt-3 flex items-start gap-4">
        <p className="flex-1 text-small leading-snug text-muted">
          KI-Visualisierung – so könnte es aussehen.
          {mitGrundriss && (
            <>
              {" "}
              <Link href={`/wohnung/${wohnungId}#grundriss-titel`} className="underline underline-offset-2">
                Verbindliche Maße stehen im Grundriss.
              </Link>
            </>
          )}
        </p>
        {ergebnis && gezeigt && !laedt && (
          <TeilenKnopf designId={ergebnis.id} raum={foto.raum} stilName={stilName(gezeigt)} />
        )}
      </div>

      <section aria-labelledby="stile-titel" className="mt-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="stile-titel" className="text-body">
            Stil wählen
          </h2>
          {zaehler && <p className="text-small text-muted">{zaehlerText(zaehler.rest, zaehler.grenze)}</p>}
        </div>

        {/* Reihe zum Wischen mit CSS-Scroll-Snap, kein Karussell-Paket */}
        <ul className="-mx-4 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {kacheln.map((stil) => {
            const bild = vorrat[stil];
            const gewaehlt = (laedt ?? gezeigt) === stil;
            const gesperrt = !!laedt || (grenzeErreicht && !bild);
            return (
              <li key={stil} className="shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => waehlen(stil)}
                  disabled={gesperrt}
                  aria-pressed={gewaehlt}
                  className={`relative block h-[88px] w-[120px] overflow-hidden border-2 bg-surface text-left ${
                    gewaehlt ? "border-foreground" : "border-transparent"
                  } ${gesperrt && !gewaehlt ? "opacity-40" : ""}`}
                >
                  {bild && <Image src={bild.bild} alt="" fill sizes="120px" className="object-cover" />}
                  {gewaehlt && (
                    <span aria-hidden="true" className="absolute top-2 right-2 size-2 rounded-full bg-accent" />
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-surface px-2 py-1.5 text-small leading-tight">
                    {stilName(stil)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {wunschMoeglich && (
        <WunschFeld
          onAbschicken={wunschAbschicken}
          gesperrt={!!laedt || grenzeErreicht}
          grenzeSatz={grenzeErreicht ? MELDUNGEN[grenzeGrund] : null}
          meldung={wunschMeldung}
        />
      )}
    </div>
  );
}
