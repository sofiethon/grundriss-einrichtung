"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";

// Menüpunkte: Sprünge zu den Abschnitten der Website
const punkte = [
  { href: "#dienstleistungen", text: "Dienstleistungen" },
  { href: "#referenzen", text: "Referenzen" },
  { href: "#ueber-mich", text: "Über Mich" },
];

// Für Sofie und eingeladene Kund*innen (INN-27, INN-63). Angemeldet heißt der Punkt „Mein Konto“; der Link ist derselbe,
// denn /anmelden schickt Angemeldete gleich weiter – Kund*innen ins Kundenportal, Sofie zu „Wohnungen“.
const KONTO_LINK = "/anmelden?weiter=wohnungen";

// Der Abschnitt, in dem man gerade ist: der letzte, dessen Anfang den Kopf-Balken erreicht hat.
// 130 px: knapp unter der Sprungmarke der Abschnitte (scroll-mt-24 = 96 px). Ganz oben ist es keiner.
function aktuellerAbschnitt() {
  return punkte.findLast((p) => {
    const abschnitt = document.querySelector(p.href);
    return abschnitt && abschnitt.getBoundingClientRect().top <= 130;
  })?.href;
}

// Drop-down-Menü rechts im Kopf-Balken (nur auf der Website).
// Schließt beim Wählen eines Punkts, beim Tippen daneben und mit Escape.
export default function Menue() {
  const [offen, setOffen] = useState(false);
  const [angemeldet, setAngemeldet] = useState(false);
  const [aktuell, setAktuell] = useState<string>();
  const bereich = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);

  // Nur für die Beschriftung: Ob die Anmeldung gültig ist, prüft die Seite hinter dem Link selbst.
  useEffect(() => {
    browserClient()
      .auth.getClaims()
      .then(({ data }) => setAngemeldet(Boolean(data?.claims)));
  }, []);

  // Die Markierung springt beim Scrollen mit, auch bei geschlossenem Menü (dort steht der Abschnitt neben „Menü“).
  // Der erste Aufruf gilt für Seiten, die schon weiter unten öffnen (neu laden, Link mit #).
  useEffect(() => {
    const pruefen = () => setAktuell(aktuellerAbschnitt());
    const erstesBild = requestAnimationFrame(pruefen);
    window.addEventListener("scroll", pruefen, { passive: true });
    return () => {
      cancelAnimationFrame(erstesBild);
      window.removeEventListener("scroll", pruefen);
    };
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

  const abschnitt = punkte.find((p) => p.href === aktuell)?.text;

  return (
    <nav aria-label="Abschnitte" className="flex h-11 shrink-0 items-center justify-end gap-4">
      {abschnitt && <span className="text-body leading-none font-semibold">{abschnitt}.</span>}
      <div ref={bereich} className="relative">
        <button
          ref={knopf}
          type="button"
          aria-expanded={offen}
          aria-controls="menue-liste"
          onClick={() => setOffen((o) => !o)}
          className="flex h-11 items-center gap-1 p-0 text-body leading-none text-muted hover:text-foreground"
        >
          Menü
          <ChevronDown
            size={18}
            strokeWidth={1.25}
            className={`transition-transform duration-200 ${offen ? "rotate-180" : ""}`}
          />
        </button>
        {offen && (
          <ul
            id="menue-liste"
            className="absolute top-full right-0 z-20 flex min-w-56 flex-col items-end bg-background px-4 py-2 shadow-[0_2px_12px_rgb(23_23_23/0.08)]"
          >
            {[...punkte, { href: KONTO_LINK, text: angemeldet ? "Mein Konto" : "Anmelden" }].map((p) => (
              <li key={p.href}>
                <a
                  href={p.href}
                  onClick={() => setOffen(false)}
                  aria-current={p.href === aktuell ? "location" : undefined}
                  className={`group flex min-h-11 items-center text-body hover:font-semibold hover:text-foreground ${
                    p.href === aktuell ? "font-semibold text-foreground" : "text-muted"
                  }`}
                >
                  {p.text}
                  {/* Punkt: beim aktuellen Abschnitt immer, sonst beim Darüberfahren mit der Maus */}
                  <span className={p.href === aktuell ? undefined : "hidden group-hover:inline"}>.</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
