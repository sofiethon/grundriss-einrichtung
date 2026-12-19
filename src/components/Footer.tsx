"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGezeigtesDesign } from "@/lib/gezeigtes-design";
import { useAktuelleWohnung } from "@/lib/aktuelle-wohnung";
import { slugAusPfad } from "@/lib/wohnung";

// Fuß-Balken wie im Figma-Screen „3D Space“: Background 02, oben abgerundet.
// Links: auf der Wohnungsseite „Über mich“ (zur Website), auf der Website „Ihr Grundriss“ (zurück zu Top 7).
// Auf dem Redesign-Bildschirm links „Zur Wohnung“ (INN-22).
// Rechts auf der Wohnungsseite und beim Redesign: „Beratung buchen“ (INN-3).
// Zeigt der Redesign-Bildschirm ein Ergebnis, heißt der Knopf „Beratung zu diesem Stil buchen“ (INN-24).
export default function Footer() {
  const pfad = usePathname();
  const aufWebsite = pfad === "/";
  // Auf einer Wohnung nur, wenn die Seite sie gemeldet hat – „Diese Wohnung gibt es hier nicht.“ meldet keine (INN-26)
  const aktuelle = useAktuelleWohnung();
  const wohnung = aktuelle && slugAusPfad(pfad) === aktuelle.slug ? aktuelle : null;
  const aufWohnung = wohnung !== null;
  const aufRedesign = aufWohnung && pfad.endsWith("/redesign");
  const gezeigtesDesign = useGezeigtesDesign();
  const designId = aufRedesign ? gezeigtesDesign : null;
  // Unter /admin und auf /anmelden (INN-25) bleibt der Fuß-Balken leer
  const intern = pfad.startsWith("/admin") || pfad === "/anmelden";
  if (intern) return <footer className="h-18 rounded-t-3xl bg-surface" />;
  return (
    <footer className="rounded-t-3xl bg-surface">
      <div className="mx-auto flex h-18 max-w-5xl items-center justify-between gap-4 px-4">
        {aufWebsite ? (
          <Link href="/wohnung/top-7" className="flex min-h-11 items-center text-body">
            Ihr Grundriss
          </Link>
        ) : aufRedesign ? (
          <Link href={`/wohnung/${wohnung.slug}`} className="flex min-h-11 items-center text-body">
            Zur Wohnung
          </Link>
        ) : (
          <Link href="/" className="flex min-h-11 items-center text-body">
            Über mich
          </Link>
        )}
        {aufWohnung && (
          <Link
            href={designId ? `/beratung?design=${designId}` : "/beratung"}
            className="flex min-h-11 items-center text-right text-body"
          >
            {designId ? "Beratung zu diesem Stil buchen" : "Beratung buchen"}
          </Link>
        )}
      </div>
    </footer>
  );
}
