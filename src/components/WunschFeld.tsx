"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { MELDUNGEN, pruefeWunsch, WUNSCH_MAX } from "@/lib/redesign";

// Eigener Wunsch zum Stil (INN-30): Pill-Feld wie im Figma-Login (Background 02, dunkler runder Pfeil-Knopf),
// darunter der Zähler „0 / 120“. Ruhig und klein – es steht unter den Stil-Kacheln.

type Props = {
  /** Wird mit dem geprüften Wunsch aufgerufen */
  onAbschicken: (wunsch: string) => void;
  /** Während ein Bild entsteht oder die Grenze erreicht ist */
  gesperrt: boolean;
  /** Satz zur Grenze (INN-21), wenn die Bilder für heute aufgebraucht sind */
  grenzeSatz: string | null;
  /** Meldung der Route zum Wunsch, z. B. „Mit diesem Wunsch konnte kein Bild erstellt werden …“ */
  meldung: string | null;
};

export default function WunschFeld({ onAbschicken, gesperrt, grenzeSatz, meldung }: Props) {
  const [text, setText] = useState("");
  const [ungueltig, setUngueltig] = useState(false);

  function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (gesperrt) return;
    const wunsch = pruefeWunsch(text);
    if (!wunsch) {
      setUngueltig(true);
      return;
    }
    setUngueltig(false);
    onAbschicken(wunsch);
  }

  const hinweis = grenzeSatz ?? (ungueltig ? MELDUNGEN.wunsch_ungueltig : meldung);

  return (
    <form onSubmit={absenden} noValidate className="mt-6">
      <label htmlFor="wunsch" className="text-small text-muted">
        Eigener Wunsch (optional)
      </label>
      <div className="relative mt-2">
        <input
          id="wunsch"
          name="wunsch"
          type="text"
          autoComplete="off"
          enterKeyHint="send"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (ungueltig) setUngueltig(false);
          }}
          disabled={gesperrt}
          placeholder="z. B. Sofa in Dunkelgrün"
          aria-invalid={ungueltig || undefined}
          aria-describedby="wunsch-zaehler wunsch-hinweis"
          className="h-12 w-full rounded-full bg-surface pr-14 pl-5 text-small placeholder:text-muted disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={gesperrt}
          aria-label="Wunsch abschicken"
          className="absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-40"
        >
          <ArrowRight aria-hidden="true" size={20} strokeWidth={1.5} />
        </button>
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-4 px-5">
        <p id="wunsch-hinweis" role="alert" className="text-small leading-snug">
          {hinweis}
        </p>
        <p id="wunsch-zaehler" className="shrink-0 text-small text-muted tabular-nums">
          {text.trim().length} / {WUNSCH_MAX}
        </p>
      </div>
    </form>
  );
}
