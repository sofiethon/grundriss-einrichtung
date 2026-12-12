"use client";

import { useEffect, useState } from "react";
import { Share } from "lucide-react";

// „Teilen“ (INN-23): öffnet am Handy das Teilen-Menü des Geräts (navigator.share).
// Gibt es das nicht, kopiert der Knopf den Link und zeigt 3 Sekunden „Link kopiert“ – kein Paket.

type Props = {
  /** Kennung des Designs – daraus wird /design/[id] */
  designId: string;
  /** „Wohnzimmer“ */
  raum: string;
  /** „Japandi“ */
  stilName: string;
};

const DREI_SEKUNDEN = 3_000;

export default function TeilenKnopf({ designId, raum, stilName }: Props) {
  const [meldung, setMeldung] = useState<string | null>(null);

  // „Link kopiert“ verschwindet nach 3 Sekunden
  useEffect(() => {
    if (!meldung) return;
    const uhr = setTimeout(() => setMeldung(null), DREI_SEKUNDEN);
    return () => clearTimeout(uhr);
  }, [meldung]);

  async function teilen() {
    const link = `${window.location.origin}/design/${designId}`;
    const text = `So könnte unser ${raum} aussehen – ${stilName}, von so.tho`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url: link });
        return;
      } catch (fehler) {
        // Menü selbst geschlossen: nichts weiter tun. Sonst unten den Link kopieren.
        if (fehler instanceof DOMException && fehler.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(link);
      setMeldung("Link kopiert");
    } catch {
      setMeldung("Der Link konnte nicht kopiert werden.");
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-end">
      <button
        type="button"
        onClick={teilen}
        className="inline-flex min-h-11 items-center gap-2 border border-foreground bg-background px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
      >
        <Share aria-hidden="true" size={18} strokeWidth={1.25} />
        Teilen
      </button>
      {/* Statustext direkt am Knopf, Screenreader lesen ihn vor */}
      <p aria-live="polite" className="mt-1 min-h-5 text-small text-foreground">
        {meldung}
      </p>
    </div>
  );
}
