"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { MELDUNGEN, STILE, stilIds, zaehlerText, type RedesignAntwort, type Stil } from "@/lib/redesign";

// Redesign-Bildschirm, schlicht (INN-21): Foto, drei Stil-Knöpfe, darunter das Ergebnis in gleicher Größe.
// Der schöne Bildschirm mit Regler und acht Stilen folgt in INN-22.

type Zustand =
  | { art: "leer" }
  | { art: "laedt"; stil: Stil }
  | { art: "bild"; stil: Stil; bild: string }
  | { art: "meldung"; stil: Stil; text: string };

type Props = {
  foto: { id: string; datei: string; raum: string };
  grundrissLink: string;
};

export default function Redesign({ foto, grundrissLink }: Props) {
  const [zustand, setZustand] = useState<Zustand>({ art: "leer" });
  // Zähler „Heute noch 4 von 5 neuen Bildern.“ – ändert sich nur bei einem neu erzeugten Bild
  const [zaehler, setZaehler] = useState<{ rest: number; grenze: number } | null>(null);
  const laedt = zustand.art === "laedt";
  const gewaehlt = zustand.art === "leer" ? null : zustand.stil;

  async function einrichten(stil: Stil) {
    if (laedt) return;
    setZustand({ art: "laedt", stil });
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
        setZaehler({ rest: ergebnis.rest, grenze: ergebnis.grenze });
        setZustand({ art: "bild", stil, bild: ergebnis.bild });
        break;
      case "fertig":
        setZustand({ art: "bild", stil, bild: ergebnis.bild });
        break;
      case "limit_besucher":
      case "limit_tag":
      case "pausiert":
      case "zeit":
        setZustand({ art: "meldung", stil, text: MELDUNGEN[ergebnis.status] });
        break;
      default:
        setZustand({ art: "meldung", stil, text: MELDUNGEN.fehler });
    }
  }

  return (
    <div className="mt-4 flex flex-col">
      {/* Das Original bleibt immer zu sehen */}
      <div className="relative aspect-[3/2] overflow-hidden bg-surface">
        <Image src={foto.datei} alt={foto.raum} fill sizes="(max-width: 448px) 100vw, 416px" preload className="object-cover" />
      </div>

      <h2 id="stile-titel" className="sr-only">
        Stil wählen
      </h2>
      <ul aria-labelledby="stile-titel" className="mt-4 flex flex-wrap gap-2">
        {stilIds.map((stil) => (
          <li key={stil}>
            <button
              type="button"
              onClick={() => einrichten(stil)}
              disabled={laedt}
              aria-pressed={gewaehlt === stil}
              className={`min-h-11 rounded-full px-5 text-base ${
                gewaehlt === stil ? "bg-foreground text-background" : "bg-surface text-foreground"
              } ${laedt && gewaehlt !== stil ? "opacity-60" : ""}`}
            >
              {STILE[stil].name}
            </button>
          </li>
        ))}
      </ul>

      {/* Ergebnis in gleicher Größe wie das Foto; Meldungen stehen an seinem Platz */}
      <section aria-label="Ergebnis" className="mt-4">
        <div className="relative flex aspect-[3/2] items-center justify-center overflow-hidden bg-surface">
          {zustand.art === "bild" && (
            <Image
              key={zustand.bild}
              src={zustand.bild}
              alt={`${foto.raum} im Stil ${STILE[zustand.stil].name}`}
              fill
              sizes="(max-width: 448px) 100vw, 416px"
              className="object-cover"
            />
          )}
          <p role="status" className="px-6 text-center text-base leading-snug text-foreground">
            {zustand.art === "leer" && "Wählen Sie einen Stil."}
            {zustand.art === "laedt" && MELDUNGEN.laedt}
            {zustand.art === "meldung" && zustand.text}
          </p>
        </div>

        {zustand.art === "bild" && (
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-small leading-snug text-muted">
              KI-Visualisierung – so könnte es aussehen.{" "}
              <Link href={grundrissLink} className="underline">
                Verbindliche Maße stehen im Grundriss.
              </Link>
            </p>
            {zaehler && <p className="text-small text-muted">{zaehlerText(zaehler.rest, zaehler.grenze)}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
