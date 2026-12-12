"use client";

import { usePathname } from "next/navigation";
import Menue from "@/components/Menue";
import { wohnungTop7 } from "@/lib/wohnung";

// Rechts im Kopf, je nach Seite: auf der Website das Menü, auf dem Grundriss „Top 7 · 2 Zimmer · 60 m²“.
const titelJeSeite: Record<string, string> = {
  "/wohnung/top-7": wohnungTop7.titel,
};

export default function HeaderTitel() {
  const pfad = usePathname();
  if (pfad === "/") return <Menue />;
  const titel = titelJeSeite[pfad];
  if (!titel) return null;
  return <p className="truncate text-body">{titel}</p>;
}
