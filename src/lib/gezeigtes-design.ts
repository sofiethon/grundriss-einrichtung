"use client";

import { useSyncExternalStore } from "react";

// Das Design, das der Redesign-Bildschirm gerade zeigt (INN-24).
// Der Fuß-Balken liegt im Layout und kennt den Bildschirm nicht – über diesen kleinen Speicher
// weiß er, ob er „Beratung zu diesem Stil buchen“ zeigen soll. null = kein Ergebnis oder „Raum leeren“.

let designId: string | null = null;
const zuhoerer = new Set<() => void>();

export function setzeGezeigtesDesign(id: string | null) {
  if (id === designId) return;
  designId = id;
  zuhoerer.forEach((z) => z());
}

function abonnieren(z: () => void) {
  zuhoerer.add(z);
  return () => zuhoerer.delete(z);
}

export function useGezeigtesDesign() {
  return useSyncExternalStore(
    abonnieren,
    () => designId,
    () => null,
  );
}
