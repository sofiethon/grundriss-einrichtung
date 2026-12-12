"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { wohnungAusPfad } from "@/lib/wohnung";

// Fuß-Balken wie im Figma-Screen „3D Space“: Background 02, oben abgerundet.
// Links: auf der Wohnungsseite „Über mich“ (zur Website), auf der Website „Ihr Grundriss“ (zurück zu Top 7).
// Auf dem Redesign-Bildschirm links „Zur Wohnung“ (INN-22).
// Rechts auf der Wohnungsseite und beim Redesign: „Beratung buchen“ (INN-3).
export default function Footer() {
  const pfad = usePathname();
  const aufWebsite = pfad === "/";
  const wohnung = wohnungAusPfad(pfad);
  const aufWohnung = wohnung !== null;
  const aufRedesign = aufWohnung && pfad.endsWith("/redesign");
  return (
    <footer className="rounded-t-3xl bg-surface">
      <div className="mx-auto flex h-18 max-w-5xl items-center justify-between gap-4 px-4">
        {aufWebsite ? (
          <Link href="/wohnung/top-7" className="flex min-h-11 items-center text-body">
            Ihr Grundriss
          </Link>
        ) : aufRedesign ? (
          <Link href={`/wohnung/${wohnung.id}`} className="flex min-h-11 items-center text-body">
            Zur Wohnung
          </Link>
        ) : (
          <Link href="/" className="flex min-h-11 items-center text-body">
            Über mich
          </Link>
        )}
        {aufWohnung && (
          <Link href="/beratung" className="flex min-h-11 items-center text-body">
            Beratung buchen
          </Link>
        )}
      </div>
    </footer>
  );
}
