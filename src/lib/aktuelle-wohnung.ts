"use client";

import { useEffect, useSyncExternalStore } from "react";

// Die Wohnung, die gerade offen ist (INN-26).
// Kopf und Fuß liegen im Layout und kennen die Seite nicht. Seit die Wohnungen aus der Datenbank kommen,
// meldet die Wohnungsseite (und das Redesign) über diesen kleinen Speicher slug und Titel – wie bei gezeigtes-design.ts.

export type AktuelleWohnung = { slug: string; titel: string };

let aktuell: AktuelleWohnung | null = null;
const zuhoerer = new Set<() => void>();

function setze(neu: AktuelleWohnung | null) {
  if (neu?.slug === aktuell?.slug && neu?.titel === aktuell?.titel) return;
  aktuell = neu;
  zuhoerer.forEach((z) => z());
}

function abonnieren(z: () => void) {
  zuhoerer.add(z);
  return () => zuhoerer.delete(z);
}

export function useAktuelleWohnung() {
  return useSyncExternalStore(
    abonnieren,
    () => aktuell,
    () => null,
  );
}

/** In der Wohnungsseite und im Redesign: meldet die Wohnung, solange die Seite offen ist. */
export function WohnungMelden({ slug, titel }: AktuelleWohnung) {
  useEffect(() => {
    setze({ slug, titel });
    return () => setze(null);
  }, [slug, titel]);
  return null;
}
