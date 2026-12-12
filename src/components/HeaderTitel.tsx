"use client";

import { usePathname } from "next/navigation";
import Menue from "@/components/Menue";
import { wohnungAusPfad } from "@/lib/wohnung";

// Rechts im Kopf, je nach Seite: auf der Website das Menü, auf der Wohnungsseite „Top 7 · 2 Zimmer · 60 m²“.

export default function HeaderTitel() {
  const pfad = usePathname();
  if (pfad === "/") return <Menue />;
  const titel = wohnungAusPfad(pfad)?.titel;
  if (!titel) return null;
  return <p className="truncate text-body">{titel}</p>;
}
