"use client";

import { usePathname } from "next/navigation";
import { wohnungTop7 } from "@/lib/wohnung";

// Titel rechts im Kopf, je nach Seite. Auf dem Grundriss: „Top 7 · 2 Zimmer · 60 m²“.
const titelJeSeite: Record<string, string> = {
  "/wohnung/top-7": wohnungTop7.titel,
};

export default function HeaderTitel() {
  const titel = titelJeSeite[usePathname()];
  if (!titel) return null;
  return <p className="truncate text-body">{titel}</p>;
}
