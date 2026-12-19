"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { flaeche, masse, type Moebel, type Wohnung } from "@/lib/wohnung";

// Eingerichteter 2D-Grundriss mit nummerierten Pins.
// Ein Tipp auf einen Pin öffnet unten die Anzeige mit Foto, Name, Platz und Maßen.
export default function Grundriss({ wohnung }: { wohnung: Wohnung }) {
  const [aktivNr, setAktivNr] = useState<number | null>(null);
  const aktiv = wohnung.moebel.find((m) => m.nr === aktivNr) ?? null;
  const pinRefs = useRef(new Map<number, HTMLButtonElement>());

  // Prozent-Position im Plan, damit die Pins auf jeder Bildschirmbreite an derselben Stelle liegen
  const links = (x: number) => `${(x / wohnung.grundriss_breite) * 100}%`;
  const oben = (y: number) => `${(y / wohnung.grundriss_hoehe) * 100}%`;

  function schliessen() {
    const nr = aktivNr;
    setAktivNr(null);
    // Fokus zurück auf den Pin, damit Tastatur-Nutzer*innen nicht den Platz verlieren
    if (nr !== null) pinRefs.current.get(nr)?.focus();
  }

  // Escape schließt die Anzeige
  useEffect(() => {
    if (aktivNr === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAktivNr(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aktivNr]);

  return (
    <>
      <div
        className="relative w-full"
        style={{ aspectRatio: `${wohnung.grundriss_breite} / ${wohnung.grundriss_hoehe}` }}
      >
        <Image
          src={wohnung.grundriss!}
          alt=""
          fill
          sizes="(max-width: 448px) 100vw, 416px"
          preload
          className="select-none"
        />

        <ul aria-label="Räume">
          {/* Nur Räume mit Position im Plan (INN-26: label_x, label_y dürfen fehlen) */}
          {wohnung.raeume.map(
            (raum) =>
              raum.beschriftung && (
                <li
                  key={raum.name}
                  className="pointer-events-none absolute text-small leading-tight"
                  style={{ left: links(raum.beschriftung.x), top: oben(raum.beschriftung.y) }}
                >
                  <span className="block">{raum.name}</span>
                  {raum.flaeche_m2 !== null && <span className="block">{flaeche(raum.flaeche_m2)}</span>}
                </li>
              ),
          )}
        </ul>

        <ul aria-label="Möbel">
          {wohnung.moebel.map((m) => {
            const istAktiv = m.nr === aktivNr;
            return (
              <li
                key={m.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: links(m.pin.x), top: oben(m.pin.y), zIndex: istAktiv ? 2 : 1 }}
              >
                <button
                  type="button"
                  ref={(el) => {
                    if (el) pinRefs.current.set(m.nr, el);
                    else pinRefs.current.delete(m.nr);
                  }}
                  onClick={() => setAktivNr(m.nr)}
                  aria-label={`Nr. ${m.nr}: ${m.name}`}
                  aria-expanded={istAktiv}
                  aria-controls="moebel-anzeige"
                  className="flex size-11 items-center justify-center rounded-full"
                >
                  <span
                    aria-hidden="true"
                    className={
                      istAktiv
                        ? "flex size-8 items-center justify-center rounded-full border-2 border-background bg-accent text-small text-background shadow-md"
                        : "flex size-[26px] items-center justify-center rounded-full border-2 border-background bg-foreground text-small text-background"
                    }
                  >
                    {m.nr}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-4 text-sm text-muted">Tippen Sie auf eine Nummer, um Foto und Maße zu sehen.</p>

      {/* Platz unter dem Plan, damit man bei offener Anzeige bis ganz nach unten scrollen kann */}
      {aktiv && <div aria-hidden="true" className="h-96" />}

      {aktiv && <MoebelAnzeige moebel={aktiv} onSchliessen={schliessen} />}
    </>
  );
}

// Auch in der 3D-Ansicht genutzt (Grundriss3D), damit beide dieselbe Anzeige zeigen.
export function MoebelAnzeige({ moebel, onSchliessen }: { moebel: Moebel; onSchliessen: () => void }) {
  return (
    <section
      id="moebel-anzeige"
      aria-labelledby="moebel-name"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md rounded-t-3xl bg-background px-4 pt-3 pb-6 shadow-[0_-4px_24px_rgb(23_23_23/0.12)]"
    >
      <div className="flex items-center justify-between">
        <p className="text-small text-muted">
          Nr. {moebel.nr} · {moebel.raum}
        </p>
        <button
          type="button"
          onClick={onSchliessen}
          aria-label="Anzeige schließen"
          className="flex size-11 items-center justify-center rounded-full bg-surface"
        >
          <X aria-hidden="true" size={20} strokeWidth={1.5} />
        </button>
      </div>

      <div className="relative mt-3 aspect-[343/150] w-full overflow-hidden rounded-xl bg-surface">
        {moebel.foto && (
          <Image
            // key: beim Wechsel des Möbelstücks ein neues Bild statt des alten
            key={moebel.foto}
            src={moebel.foto}
            alt=""
            fill
            sizes="(max-width: 448px) 100vw, 416px"
            className="object-cover"
          />
        )}
      </div>

      <h2 id="moebel-name" className="mt-3 text-subtitle-mobile leading-tight">
        {moebel.name}
      </h2>
      <p className="mt-2 text-base text-muted">{moebel.platz}</p>

      <hr className="my-4 border-line" />

      <p className="text-body">{masse(moebel)}</p>
      <p className="mt-1.5 text-small text-muted">Breite × Tiefe × Höhe</p>
    </section>
  );
}
