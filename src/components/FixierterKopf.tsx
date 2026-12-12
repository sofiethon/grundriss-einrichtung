"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

// Kopf-Balken, der ab dem Abschnitt „Dienstleistungen“ oben stehen bleibt.
// Darüber (großes Bild, Headline) scrollt er normal mit. Auf Seiten ohne diesen Abschnitt
// (z. B. Grundriss) bleibt er wie bisher.
const ABSCHNITT = "dienstleistungen";
const SCHWELLE = 100; // px vom oberen Rand: Kopf (80 px) + etwas Luft

export default function FixierterKopf({ children }: { children: ReactNode }) {
  const [fixiert, setFixiert] = useState(false);
  const pfad = usePathname();

  useEffect(() => {
    const ziel = document.getElementById(ABSCHNITT);
    function pruefen() {
      setFixiert(!!ziel && ziel.getBoundingClientRect().top <= SCHWELLE);
    }
    const start = requestAnimationFrame(pruefen);
    window.addEventListener("scroll", pruefen, { passive: true });
    window.addEventListener("resize", pruefen);
    return () => {
      cancelAnimationFrame(start);
      window.removeEventListener("scroll", pruefen);
      window.removeEventListener("resize", pruefen);
    };
  }, [pfad]);

  return (
    <>
      {/* Platzhalter in Kopfhöhe, damit die Seite nicht springt, wenn der Kopf fixiert wird */}
      {fixiert && <div aria-hidden="true" className="h-20" />}
      <header
        className={`z-30 rounded-b-3xl bg-background shadow-[0_2px_12px_rgb(23_23_23/0.06)] ${
          fixiert ? "kopf-einblenden fixed inset-x-0 top-0" : "relative"
        }`}
      >
        {children}
      </header>
    </>
  );
}
