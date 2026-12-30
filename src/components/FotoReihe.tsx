"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { istRedesignFoto, type Foto } from "@/lib/wohnung";

// Raumfotos als Reihe zum Wischen (INN-20): ein Foto füllt die Breite, es rastet immer ganz ein
// (CSS-Scroll-Snap, kein Karussell-Paket). Darunter Raumname und „1 / 5“ mit Pfeilen zum Blättern ohne Wischen.
// Nur das erste Foto lädt sofort, die anderen erst beim Wischen – jeweils eines voraus,
// damit beim Wischen kein leerer Platzhalter erscheint.
export default function FotoReihe({
  wohnungId,
  fotos,
  beispiel,
  mitRedesign,
}: {
  wohnungId: string;
  fotos: Foto[];
  beispiel: boolean;
  /** Nur bei aktuell inserierten Wohnungen */
  mitRedesign: boolean;
}) {
  const [aktuell, setAktuell] = useState(0);
  // Bis zu welchem Foto geladen wird. Der Browser würde seitlich versteckte Fotos sonst
  // schon beim Öffnen der Seite laden, weil sie senkrecht gesehen schon „im Bild“ sind.
  const [geladenBis, setGeladenBis] = useState(0);
  const reiheRef = useRef<HTMLDivElement>(null);

  // Merkt, welches Foto gerade zu mindestens 60 % sichtbar ist – das ist das aktuelle.
  useEffect(() => {
    const reihe = reiheRef.current;
    if (!reihe) return;
    const beobachter = new IntersectionObserver(
      (eintraege) => {
        for (const e of eintraege) {
          if (e.isIntersecting) setAktuell(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { root: reihe, threshold: 0.6 },
    );
    reihe.querySelectorAll("li").forEach((li) => beobachter.observe(li));

    // Sobald gewischt wird: das Foto, zu dem es geht, und das danach laden
    function beimWischen() {
      if (!reihe) return;
      const ziel = Math.ceil(reihe.scrollLeft / reihe.clientWidth);
      setGeladenBis((bisher) => Math.max(bisher, ziel + 1));
    }
    reihe.addEventListener("scroll", beimWischen, { passive: true });
    return () => {
      beobachter.disconnect();
      reihe.removeEventListener("scroll", beimWischen);
    };
  }, []);

  if (fotos.length === 0) return null;

  // Pfeil-Knöpfe: am Computer ohne Wischen zum nächsten oder vorigen Foto.
  // Das Scrollen löst dasselbe aus wie Wischen (Foto laden, Zähler weiterzählen).
  function blaettern(richtung: 1 | -1) {
    const reihe = reiheRef.current;
    if (!reihe) return;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reihe.scrollTo({ left: (aktuell + richtung) * reihe.clientWidth, behavior: ruhig ? "auto" : "smooth" });
  }

  return (
        <section aria-label="Fotos der Wohnung" className="md:relative md:w-full md:max-w-[calc((100svh-22rem)*4/3)]">
      {/* Mit der Tastatur erreichbar, damit man auch mit den Pfeiltasten blättern kann */}
      <div
        ref={reiheRef}
        role="region"
        aria-label="Fotoreihe, seitlich wischen"
        tabIndex={0}
        className="snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex">
          {fotos.map((foto, i) => (
            <li key={foto.id} data-index={i} className="w-full shrink-0 snap-start snap-always">
              {/* Fester Rahmen 4:3 mit Hintergrundfläche: Die Seite springt nicht, wenn das Foto spät lädt */}
              <div className="relative aspect-[4/3] overflow-hidden bg-surface">
                {i <= geladenBis && (
                  <Image
                    src={foto.datei}
                    alt={foto.raum}
                    fill
                    sizes="(min-width: 768px) 560px, (max-width: 448px) 100vw, 416px"
                    preload={i === 0}
                    className="object-cover"
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="md:absolute md:inset-x-0 md:top-full">
        <div className="mt-1 flex items-center justify-between gap-4 text-small text-muted">
          <p>{fotos[aktuell].raum}</p>
          <div className="flex items-center">
            {fotos.length > 1 && (
              <button
                type="button"
                onClick={() => blaettern(-1)}
                disabled={aktuell === 0}
                aria-label="Voriges Foto"
                className="flex size-11 items-center justify-center text-foreground disabled:opacity-30"
              >
                <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.25} />
              </button>
            )}
            <p aria-live="polite">
              <span className="sr-only">Foto </span>
              {aktuell + 1} / {fotos.length}
            </p>
            {fotos.length > 1 && (
              <button
                type="button"
                onClick={() => blaettern(1)}
                disabled={aktuell === fotos.length - 1}
                aria-label="Nächstes Foto"
                className="-mr-3 flex size-11 items-center justify-center text-foreground disabled:opacity-30"
              >
                <ChevronRight aria-hidden="true" size={18} strokeWidth={1.25} />
              </button>
            )}
          </div>
        </div>

        {/* Redesign (INN-21): nur unter Fotos, die dafür taugen – Küche und Flur nicht */}
        {mitRedesign && istRedesignFoto(fotos[aktuell]) && (
          <Link
            href={`/wohnung/${wohnungId}/redesign?foto=${fotos[aktuell].id}`}
            className="mt-2 flex min-h-11 items-center text-body underline underline-offset-4"
          >
            Diesen Raum neu einrichten
          </Link>
        )}

        {/* Die Beispielfotos sind KI-Bilder einer erfundenen Wohnung (Entscheidung 12.12.) */}
        {beispiel && <p className="mt-3 text-small text-muted">Beispielwohnung. Fotos zur Veranschaulichung.</p>}
      </div>
    </section>
  );
}
