"use client";

import { useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as Slider from "react-compare-slider/components";
import { useReactCompareSlider } from "react-compare-slider/hooks";

// Vorher/Nachher-Regler (INN-22): links das Foto, rechts das KI-Bild, Start in der Mitte.
// Kommt aus dem Paket react-compare-slider; Redesign-Bildschirm, geteiltes Design (INN-23)
// und die Referenzen auf der Startseite (INN-31, Schilder „leer“/„eingerichtet“) nutzen denselben Regler.
// Füllt den Rahmen, in dem er steht (der Rahmen gibt das Seitenverhältnis vor, Standard 3 : 2).

export const BILD_GROESSE = "(max-width: 448px) 100vw, 416px";

type Props = {
  /** Adresse des Fotos, z. B. aus dem Dateispeicher „wohnungen“ */
  foto: string;
  /** „Wohnzimmer“ – Alt-Text des Fotos */
  raum: string;
  kiBild: string;
  /** „Japandi“ */
  stilName: string;
  /** Alt-Text des rechten Bildes, wenn es kein KI-Bild ist (Referenzen) */
  altRechts?: string;
  /** Schilder unten im Bild, links und rechts */
  schilder?: [string, string];
  /** Tailwind-Klasse für das Seitenverhältnis, gleich wie beim Rahmen außen */
  seitenverhaeltnis?: string;
  /** sizes für next/image */
  groesse?: string;
  /** Linkes Bild vorladen (nur, wenn der Regler oben auf der Seite steht) */
  vorladen?: boolean;
  /** Wird einmal aufgerufen, sobald beide Bilder geladen sind */
  onGeladen?: () => void;
};

export default function Vergleich({
  foto,
  raum,
  kiBild,
  stilName,
  altRechts,
  schilder = ["Foto", "KI"],
  seitenverhaeltnis = "aspect-[3/2]",
  groesse = BILD_GROESSE,
  vorladen = true,
  onGeladen,
}: Props) {
  const regler = useReactCompareSlider({ defaultPosition: 50 });
  const geladen = useRef(0);
  const einBildGeladen = () => {
    geladen.current += 1;
    if (geladen.current === 2) onGeladen?.();
  };

  return (
    <Slider.Provider {...regler}>
      {/* Root setzt selbst position: relative – darum ein eigener Rahmen, der das Bild füllt */}
      <div className="absolute inset-0">
        <Slider.Root className="h-full w-full">
          <Slider.Item item="itemOne">
            <div className={`relative w-full ${seitenverhaeltnis}`}>
              <Image
                src={foto}
                alt={raum}
                fill
                sizes={groesse}
                preload={vorladen}
                onLoad={einBildGeladen}
                className="object-cover"
              />
            </div>
          </Slider.Item>
          <Slider.Item item="itemTwo">
            <div className={`relative w-full ${seitenverhaeltnis}`}>
              {/* Weicht das KI-Bild leicht ab, wird es passend beschnitten (object-cover) */}
              <Image
                src={kiBild}
                alt={altRechts ?? `${raum} im Stil ${stilName}, KI-Visualisierung`}
                fill
                sizes={groesse}
                onLoad={einBildGeladen}
                className="object-cover"
              />
            </div>
          </Slider.Item>
          <Slider.HandleRoot
            aria-label={`Regler: links ${schilder[0]}, rechts ${schilder[1]}. Ziehen oder mit den Pfeiltasten verschieben.`}
          >
            <Griff />
          </Slider.HandleRoot>
        </Slider.Root>
      </div>

      {/* Schilder unten im Bild */}
      <span className="pointer-events-none absolute bottom-3 left-3 z-[2] bg-background px-2 py-1 text-small text-foreground">
        {schilder[0]}
      </span>
      <span className="pointer-events-none absolute right-3 bottom-3 z-[2] bg-background px-2 py-1 text-small text-foreground">
        {schilder[1]}
      </span>
    </Slider.Provider>
  );
}

/** Senkrechte helle Linie mit rundem dunklem Griff (44 px) und zwei kleinen Pfeilen.
    touch-none: Wer den Griff am Handy zieht, scrollt die Seite nicht mit (neben dem Griff scrollt senkrechtes Wischen normal). */
function Griff() {
  return (
    <div className="relative flex h-full w-11 cursor-ew-resize touch-none items-center justify-center [pointer-events:auto]">
      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-background" />
      <div className="relative flex size-11 items-center justify-center rounded-full bg-foreground text-background">
        <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.5} />
        <ChevronRight aria-hidden="true" size={14} strokeWidth={1.5} />
      </div>
    </div>
  );
}
