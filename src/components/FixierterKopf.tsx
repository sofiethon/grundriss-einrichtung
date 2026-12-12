"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

// Kopf-Balken, der oben stehen bleibt, sobald die Zeile „Grundriss öffnen / menü“ nach oben
// aus dem Bild gescrollt ist. Davor (großes Bild, Headline) scrollt er normal mit.
// Auf Seiten ohne diese Zeile (z. B. Grundriss) bleibt er wie bisher.
const MARKE = "kopf-fixieren-ab";

export default function FixierterKopf({ children }: { children: ReactNode }) {
  const [fixiert, setFixiert] = useState(false);
  const pfad = usePathname();

  useEffect(() => {
    const ziel = document.getElementById(MARKE);
    function pruefen() {
      // Fixiert, sobald die Unterkante der Zeile den oberen Rand passiert hat
      setFixiert(!!ziel && ziel.getBoundingClientRect().bottom <= 0);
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
