"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";

// Menüpunkte in Kleinbuchstaben, wie im Figma-Screen „Main“ – Sprünge zu den Abschnitten der Website
const punkte = [
  { href: "#dienstleistungen", text: "dienstleistungen" },
  { href: "#referenzen", text: "referenzen" },
  { href: "#ueber-mich", text: "über mich" },
];

// Für Sofie und eingeladene Kund*innen (INN-27, INN-63). Angemeldet heißt der Punkt „mein konto“; der Link ist derselbe,
// denn /anmelden schickt Angemeldete gleich weiter – Kund*innen ins Kundenportal, Sofie zu „Wohnungen“.
const KONTO_LINK = "/anmelden?weiter=wohnungen";

// Drop-down-Menü rechts im Kopf-Balken (nur auf der Website).
// Schließt beim Wählen eines Punkts, beim Tippen daneben und mit Escape.
export default function Menue() {
  const [offen, setOffen] = useState(false);
  const [angemeldet, setAngemeldet] = useState(false);
  const bereich = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);

  // Nur für die Beschriftung: Ob die Anmeldung gültig ist, prüft die Seite hinter dem Link selbst.
  useEffect(() => {
    browserClient()
      .auth.getClaims()
      .then(({ data }) => setAngemeldet(Boolean(data?.claims)));
  }, []);

  useEffect(() => {
    if (!offen) return;
    function beiKlick(e: PointerEvent) {
      if (!bereich.current?.contains(e.target as Node)) setOffen(false);
    }
    function beiTaste(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOffen(false);
        knopf.current?.focus();
      }
    }
    document.addEventListener("pointerdown", beiKlick);
    document.addEventListener("keydown", beiTaste);
    return () => {
      document.removeEventListener("pointerdown", beiKlick);
      document.removeEventListener("keydown", beiTaste);
    };
  }, [offen]);

  return (
    <nav aria-label="Abschnitte" className="flex h-11 shrink-0 items-start justify-end">
      <div ref={bereich} className="relative">
        <button
          ref={knopf}
          type="button"
          aria-expanded={offen}
          aria-controls="menue-liste"
          onClick={() => setOffen((o) => !o)}
          className="flex h-11 items-center gap-1 p-0 text-body leading-none text-muted hover:text-foreground"
        >
          menü
          <ChevronDown
            size={18}
            strokeWidth={1.25}
            className={`transition-transform duration-200 ${offen ? "rotate-180" : ""}`}
          />
        </button>
        {offen && (
          <ul
            id="menue-liste"
            className="absolute top-full right-0 z-20 flex min-w-48 flex-col items-end bg-background px-4 py-2 shadow-[0_2px_12px_rgb(23_23_23/0.08)]"
          >
            {[...punkte, { href: KONTO_LINK, text: angemeldet ? "mein konto" : "anmelden" }].map((p) => (
              <li key={p.href}>
                <a
                  href={p.href}
                  onClick={() => setOffen(false)}
                  className="flex min-h-11 items-center text-body text-muted hover:text-foreground"
                >
                  {p.text}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
