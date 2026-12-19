"use client";

import { usePathname } from "next/navigation";
import Menue from "@/components/Menue";
import { abmelden } from "@/app/anmelden/actions";
import { wohnungAusPfad } from "@/lib/wohnung";

// Rechts im Kopf, je nach Seite: auf der Website das Menü, auf der Wohnungsseite „Top 7 · 2 Zimmer · 60 m²“,
// unter /admin „Abmelden“ (INN-25).

export default function HeaderTitel() {
  const pfad = usePathname();
  if (pfad === "/") return <Menue />;
  if (pfad.startsWith("/admin")) {
    return (
      <form action={abmelden}>
        <button type="submit" className="flex min-h-11 items-center text-body">
          Abmelden
        </button>
      </form>
    );
  }
  const titel = wohnungAusPfad(pfad)?.titel;
  if (!titel) return null;
  return <p className="truncate text-body">{titel}</p>;
}
