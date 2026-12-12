"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { wohnungAusPfad } from "@/lib/wohnung";

// Fuß-Balken wie im Figma-Screen „3D Space“: Background 02, oben abgerundet.
// Links: auf der Wohnungsseite „Über mich“ (zur Website), auf der Website „Ihr Grundriss“ (zurück zu Top 7).
// Rechts auf der Wohnungsseite: „Beratung buchen“ (INN-3).
export default function Footer() {
  const pfad = usePathname();
  const aufWebsite = pfad === "/";
  const aufWohnung = wohnungAusPfad(pfad) !== null;
  return (
    <footer className="rounded-t-3xl bg-surface">
      <div className="mx-auto flex h-18 max-w-5xl items-center justify-between gap-4 px-4">
        {aufWebsite ? (
          <Link href="/wohnung/top-7" className="flex min-h-11 items-center text-body">
            Ihr Grundriss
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
