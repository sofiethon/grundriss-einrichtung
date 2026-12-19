"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

// Erst im Browser zeichnen: Der Regler setzt Stile, die auf dem Server anders aussehen
// (sonst Warnung beim Start der Seite). Sichtbar wird er ohnehin erst mit beiden Bildern.
const Vergleich = dynamic(() => import("@/components/Vergleich"), { ssr: false });

// Referenz als Bildpaar (INN-31): derselbe Raum leer und von mir eingerichtet, mit dem Regler aus INN-22.
// Der Rahmen 16 : 9 steht sofort (Hintergrundfläche), der Text darunter auch. Regler und Schilder
// blenden erst ein, wenn beide Bilder geladen sind – so springt die Seite nicht.

type Props = {
  titel: string;
  leer: string;
  eingerichtet: string;
};

export default function ReferenzPaar({ titel, leer, eingerichtet }: Props) {
  const [bereit, setBereit] = useState(false);

  return (
    <article>
      <div className="relative aspect-video overflow-hidden bg-surface">
        <div
          aria-busy={!bereit}
          className={`absolute inset-0 transition-opacity duration-500 ${bereit ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <Vergleich
            foto={leer}
            raum={`${titel}, leer`}
            kiBild={eingerichtet}
            stilName=""
            altRechts={`${titel}, von mir eingerichtet`}
            schilder={["leer", "eingerichtet"]}
            seitenverhaeltnis="aspect-video"
            groesse="(min-width: 1024px) 992px, 100vw"
            vorladen={false}
            onGeladen={() => setBereit(true)}
          />
        </div>
      </div>
      <h3 className="mt-3 text-body leading-snug">{titel}</h3>
      <p className="mt-2 text-small text-muted">Visualisierung: so.tho</p>
    </article>
  );
}
