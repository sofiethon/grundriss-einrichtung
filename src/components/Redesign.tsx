"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as Slider from "react-compare-slider/components";
import { useReactCompareSlider } from "react-compare-slider/hooks";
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
};

const BILD_GROESSE = "(max-width: 448px) 100vw, 416px";
const ZWANZIG_SEKUNDEN = 20_000;

export default function Redesign({
  wohnungId,
  foto,
  raeume,
  vorrat: startVorrat,
  startStil,
  zaehler: startZaehler,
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

    // Aus dem Vorrat: sofort zeigen, ohne die KI zu fragen
    const fertig = vorrat[stil];
    if (fertig) {
      setGezeigt(stil);
      adresseMit(stil);
      return;
    }
    if (grenzeErreicht) return;

    sperre.current = true;
    setLaedt(stil);
    setLange(false);
    adresseMit(stil);

    let ergebnis: RedesignAntwort;
    try {
      const antwort = await fetch("/api/redesign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foto_id: foto.id, stil }),
      });
      ergebnis = (await antwort.json()) as RedesignAntwort;
    } catch {
      ergebnis = { status: "fehler" };
    }

    switch (ergebnis.status) {
      case "neu":
      case "fertig": {
        const bild = ergebnis.bild;
        setVorrat((bisher) => ({ ...bisher, [stil]: bild }));
        setGezeigt(stil);
        if (ergebnis.status === "neu") {
          setZaehler({ rest: ergebnis.rest, grenze: ergebnis.grenze });
          if (ergebnis.rest === 0) setGrenzeErreicht(true);
        }
        break;
      }
      case "limit_besucher":
      case "limit_tag":
        setMeldung(MELDUNGEN[ergebnis.status]);
        setGrenzeErreicht(true);
        if (ergebnis.status === "limit_besucher") setZaehler((z) => z && { ...z, rest: 0 });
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
  const kiBild = gezeigt ? vorrat[gezeigt] : undefined;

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

      {/* Das Bild in voller Breite im Seitenverhältnis des Fotos (3 : 2) */}
      <div className="relative aspect-[3/2] overflow-hidden bg-surface">
        {kiBild && gezeigt ? (
          <Vergleich key={kiBild} foto={foto} kiBild={kiBild} stil={gezeigt} />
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

      <p className="mt-3 text-small leading-snug text-muted">
        KI-Visualisierung – so könnte es aussehen.{" "}
        <Link href={`/wohnung/${wohnungId}#grundriss-titel`} className="underline underline-offset-2">
          Verbindliche Maße stehen im Grundriss.
        </Link>
      </p>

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
                  {bild && <Image src={bild} alt="" fill sizes="120px" className="object-cover" />}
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
    </div>
  );
}

/** Vorher/Nachher-Regler: links das Foto, rechts das KI-Bild, Start in der Mitte */
function Vergleich({ foto, kiBild, stil }: { foto: Props["foto"]; kiBild: string; stil: Stil }) {
  const regler = useReactCompareSlider({ defaultPosition: 50 });

  return (
    <Slider.Provider {...regler}>
      {/* Root setzt selbst position: relative – darum ein eigener Rahmen, der das Bild füllt */}
      <div className="absolute inset-0">
        <Slider.Root className="h-full w-full">
          <Slider.Item item="itemOne">
            <div className="relative aspect-[3/2] w-full">
              <Image src={foto.datei} alt={foto.raum} fill sizes={BILD_GROESSE} preload className="object-cover" />
            </div>
          </Slider.Item>
          <Slider.Item item="itemTwo">
            <div className="relative aspect-[3/2] w-full">
              {/* Weicht das KI-Bild leicht ab, wird es passend beschnitten (object-cover) */}
              <Image
                src={kiBild}
                alt={`${foto.raum} im Stil ${stilName(stil)}, KI-Visualisierung`}
                fill
                sizes={BILD_GROESSE}
                className="object-cover"
              />
            </div>
          </Slider.Item>
          <Slider.HandleRoot aria-label="Regler: links das Foto, rechts das KI-Bild. Ziehen oder mit den Pfeiltasten verschieben.">
            <Griff />
          </Slider.HandleRoot>
        </Slider.Root>
      </div>

      {/* Schilder unten im Bild */}
      <span className="pointer-events-none absolute bottom-3 left-3 z-[2] bg-background px-2 py-1 text-small text-foreground">
        Foto
      </span>
      <span className="pointer-events-none absolute right-3 bottom-3 z-[2] bg-background px-2 py-1 text-small text-foreground">
        KI
      </span>
    </Slider.Provider>
  );
}

/** Senkrechte helle Linie mit rundem dunklem Griff (44 px) und zwei kleinen Pfeilen */
function Griff() {
  return (
    <div className="relative flex h-full w-11 cursor-ew-resize items-center justify-center [pointer-events:auto]">
      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-background" />
      <div className="relative flex size-11 items-center justify-center rounded-full bg-foreground text-background">
        <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.5} />
        <ChevronRight aria-hidden="true" size={14} strokeWidth={1.5} />
      </div>
    </div>
  );
}
