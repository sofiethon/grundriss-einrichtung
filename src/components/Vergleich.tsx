"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as Slider from "react-compare-slider/components";
import { useReactCompareSlider } from "react-compare-slider/hooks";

// Vorher/Nachher-Regler (INN-22): links das Foto, rechts das KI-Bild, Start in der Mitte.
// Kommt aus dem Paket react-compare-slider; Redesign-Bildschirm und geteiltes Design (INN-23) nutzen denselben Regler.
// Füllt den Rahmen, in dem er steht (der Rahmen gibt das Seitenverhältnis 3 : 2 vor).

export const BILD_GROESSE = "(max-width: 448px) 100vw, 416px";

type Props = {
  /** Adresse des Fotos, z. B. /wohnung/top-7/wohnzimmer-sofa.jpg */
  foto: string;
  /** „Wohnzimmer“ – Alt-Text des Fotos */
  raum: string;
  kiBild: string;
  /** „Japandi“ */
  stilName: string;
};

export default function Vergleich({ foto, raum, kiBild, stilName }: Props) {
  const regler = useReactCompareSlider({ defaultPosition: 50 });

  return (
    <Slider.Provider {...regler}>
      {/* Root setzt selbst position: relative – darum ein eigener Rahmen, der das Bild füllt */}
      <div className="absolute inset-0">
        <Slider.Root className="h-full w-full">
          <Slider.Item item="itemOne">
            <div className="relative aspect-[3/2] w-full">
              <Image src={foto} alt={raum} fill sizes={BILD_GROESSE} preload className="object-cover" />
            </div>
          </Slider.Item>
          <Slider.Item item="itemTwo">
            <div className="relative aspect-[3/2] w-full">
              {/* Weicht das KI-Bild leicht ab, wird es passend beschnitten (object-cover) */}
              <Image
                src={kiBild}
                alt={`${raum} im Stil ${stilName}, KI-Visualisierung`}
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
