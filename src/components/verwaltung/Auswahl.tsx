"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";

// Auswahlfeld im Look der Website statt des Menüs vom Betriebssystem (Wunsch Sofie, INN-28):
// Pille in --surface, aufgeklappt eine helle Liste mit runden Ecken und einem Haken bei der Wahl.
// Bedienbar mit Finger, Maus und Tastatur (Pfeile, Enter, Leertaste, Escape, Pos1/Ende).
// Mit `name` schickt es seinen Wert wie ein normales Formularfeld mit.

export type Option = { wert: string; text: string };

type Props = {
  id: string;
  label: string;
  optionen: Option[];
  /** Gesteuert: Wert und onChange; ungesteuert: startWert */
  wert?: string;
  startWert?: string;
  onChange?: (wert: string) => void;
  name?: string;
  /** klein: 44 px hoch, kleine Schrift (Foto-Kacheln); sonst 56 px wie die anderen Felder */
  klein?: boolean;
  ungueltig?: boolean;
  beschreibungId?: string;
  /** Steht das Feld auf einer Karte in --surface, ist die Pille hell (INN-66) */
  aufKarte?: boolean;
};

export default function Auswahl({
  id,
  label,
  optionen,
  wert,
  startWert = "",
  onChange,
  name,
  klein = false,
  ungueltig,
  beschreibungId,
  aufKarte = false,
}: Props) {
  const [eigenerWert, setEigenerWert] = useState(startWert);
  const aktuell = wert ?? eigenerWert;
  const [offen, setOffen] = useState(false);
  const [markiert, setMarkiert] = useState(0);
  const [nachOben, setNachOben] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const huelle = useRef<HTMLDivElement>(null);
  const basis = useId();
  const optionId = (i: number) => `${basis}-option-${i}`;

  const gewaehlt = optionen.find((o) => o.wert === aktuell) ?? optionen[0];

  function oeffnen() {
    const index = Math.max(0, optionen.findIndex((o) => o.wert === aktuell));
    setMarkiert(index);
    // Reicht der Platz unter dem Feld nicht, klappt die Liste nach oben auf
    const r = knopf.current?.getBoundingClientRect();
    if (r) {
      const hoehe = Math.min(optionen.length * 48 + 16, 320);
      setNachOben(window.innerHeight - r.bottom < hoehe && r.top > window.innerHeight - r.bottom);
    }
    setOffen(true);
  }

  function schliessen(fokusZurueck = true) {
    setOffen(false);
    if (fokusZurueck) knopf.current?.focus();
  }

  function waehlen(index: number) {
    const o = optionen[index];
    if (!o) return;
    if (wert === undefined) setEigenerWert(o.wert);
    onChange?.(o.wert);
    schliessen();
  }

  // Offen: Fokus in die Liste, gewählte Option sichtbar; Tippen daneben schließt
  useEffect(() => {
    if (!offen) return;
    liste.current?.focus({ preventScroll: true });
    const ausserhalb = (e: PointerEvent) => {
      if (!huelle.current?.contains(e.target as Node)) setOffen(false);
    };
    document.addEventListener("pointerdown", ausserhalb);
    return () => document.removeEventListener("pointerdown", ausserhalb);
  }, [offen]);

  useEffect(() => {
    if (offen) document.getElementById(`${basis}-option-${markiert}`)?.scrollIntoView({ block: "nearest" });
  }, [offen, markiert, basis]);

  function tasteAmKnopf(e: KeyboardEvent) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      oeffnen();
    }
  }

  function tasteInListe(e: KeyboardEvent) {
    const letzte = optionen.length - 1;
    const schritt: Record<string, () => number> = {
      ArrowDown: () => Math.min(letzte, markiert + 1),
      ArrowUp: () => Math.max(0, markiert - 1),
      Home: () => 0,
      End: () => letzte,
    };
    if (schritt[e.key]) {
      e.preventDefault();
      setMarkiert(schritt[e.key]());
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      waehlen(markiert);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      schliessen();
    } else if (e.key === "Tab") {
      schliessen(false);
    }
  }

  const hoehe = klein ? "h-11 px-4 text-sm" : "h-14 px-6 text-body";

  return (
    <div ref={huelle} className="relative">
      <span id={`${id}-label`} className={`block text-sm text-muted ${klein ? "mb-1 px-4" : "mb-2 px-6"}`}>
        {label}
      </span>
      {name && <input type="hidden" name={name} value={aktuell} />}
      <button
        ref={knopf}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={offen}
        aria-controls={`${basis}-liste`}
        aria-labelledby={`${id}-label ${id}`}
        // Die Meldung am Feld wird über aria-describedby mit vorgelesen (aria-invalid gibt es für Knöpfe nicht)
        aria-describedby={beschreibungId}
        data-ungueltig={ungueltig ? "" : undefined}
        onClick={() => (offen ? schliessen() : oeffnen())}
        onKeyDown={tasteAmKnopf}
        className={`flex w-full items-center justify-between gap-2 rounded-full text-left ${aufKarte ? "bg-background" : "bg-surface"} ${hoehe}`}
      >
        <span className={`truncate ${gewaehlt?.wert === "" ? "text-muted" : ""}`}>{gewaehlt?.text}</span>
        <ChevronDown
          aria-hidden="true"
          size={klein ? 16 : 20}
          strokeWidth={1.25}
          className={`shrink-0 transition-transform ${offen ? "rotate-180" : ""}`}
        />
      </button>

      {offen && (
        <ul
          ref={liste}
          id={`${basis}-liste`}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={optionId(markiert)}
          onKeyDown={tasteInListe}
          className={`absolute inset-x-0 z-30 max-h-80 overflow-y-auto rounded-3xl border border-line bg-background p-2 shadow-[0_8px_24px_rgb(23_23_23/0.12)] ${
            nachOben ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {optionen.map((o, i) => {
            const istGewaehlt = o.wert === aktuell;
            return (
              <li
                key={o.wert}
                id={optionId(i)}
                role="option"
                aria-selected={istGewaehlt}
                onPointerMove={() => markiert !== i && setMarkiert(i)}
                onClick={() => waehlen(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 ${klein ? "text-sm" : "text-body"} ${
                  i === markiert ? "bg-surface" : ""
                } ${o.wert === "" ? "text-muted" : ""}`}
              >
                <Check
                  aria-hidden="true"
                  size={16}
                  strokeWidth={1.5}
                  className={`shrink-0 ${istGewaehlt ? "" : "invisible"}`}
                />
                <span>{o.text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
