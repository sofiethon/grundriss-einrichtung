"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGezeigtesDesign } from "@/lib/gezeigtes-design";
import { useAktuelleWohnung } from "@/lib/aktuelle-wohnung";
import { slugAusPfad } from "@/lib/wohnung";

// Fuß-Balken wie im Figma-Screen „3D Space“: Background 02, oben abgerundet.
// Er sieht auf jeder Seite gleich aus (Wunsch Sofie, 1.1.): „2027 SoTho“, „Impressum“, Instagram.
// Knapp über dem Balken, nur auf der Wohnungsseite und beim Redesign: „Beratung buchen“ (INN-3),
// beim Redesign zusätzlich „Zur Wohnung“ (INN-22).
// Zeigt der Redesign-Bildschirm ein Ergebnis, heißt der Link „Beratung zu diesem Stil buchen“ (INN-24).
export default function Footer() {
  const pfad = usePathname();
  // Auf einer Wohnung nur, wenn die Seite sie gemeldet hat – „Diese Wohnung gibt es hier nicht.“ meldet keine (INN-26)
  const aktuelle = useAktuelleWohnung();
  const wohnung = aktuelle && slugAusPfad(pfad) === aktuelle.slug ? aktuelle : null;
  const aufWohnung = wohnung !== null;
  const aufRedesign = aufWohnung && pfad.endsWith("/redesign");
  const gezeigtesDesign = useGezeigtesDesign();
  const designId = aufRedesign ? gezeigtesDesign : null;
  return (
    <>
      {aufWohnung && (
        <div className="mx-auto flex min-h-11 w-full max-w-5xl items-center justify-between gap-4 px-4 py-2">
          {aufRedesign && (
            <Link href={`/wohnung/${wohnung.slug}`} className="flex min-h-11 items-center text-body">
              Zur Wohnung
            </Link>
          )}
          <Link
            href={designId ? `/beratung?design=${designId}` : "/beratung"}
            className="ml-auto flex min-h-11 items-center text-right text-body"
          >
            {designId ? "Beratung zu diesem Stil buchen" : "Beratung buchen"}
          </Link>
        </div>
      )}
      <footer className="rounded-t-3xl bg-surface">
        <div className="mx-auto max-w-5xl px-8 py-3 md:px-16">
          <div className="grid min-h-11 grid-cols-3 items-center text-small text-muted">
            <p>2027 SoTho</p>
            <Link href="/impressum" className="flex min-h-11 items-center justify-self-center px-2">
              Impressum
            </Link>
            <a
              href="https://www.instagram.com/sotho.interiors/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="SoTho Interiors auf Instagram (öffnet in neuem Tab)"
              className="flex size-11 items-center justify-end justify-self-end"
            >
              <InstagramZeichen />
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}

// Lucide hat keine Markenzeichen – darum selbst gezeichnet, im selben Strich wie die anderen Icons
function InstagramZeichen() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
