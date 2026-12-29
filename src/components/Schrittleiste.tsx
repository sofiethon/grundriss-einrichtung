import { Check } from "lucide-react";
import { PROJEKTSTAENDE, schrittIndex } from "@/lib/projektstand";

// „Ihr Projektstand“ im Kundenportal (INN-66): fünf Schritte untereinander – erledigte mit Häkchen,
// der aktuelle hervorgehoben, die kommenden blass. Untereinander, weil fünf Schritte nebeneinander bei 375 px zu eng sind.

export default function Schrittleiste({ stand }: { stand: string }) {
  const aktuell = schrittIndex(stand);

  return (
    <ol className="space-y-0">
      {PROJEKTSTAENDE.map((schritt, i) => {
        const erledigt = i < aktuell;
        const istAktuell = i === aktuell;
        const letzter = i === PROJEKTSTAENDE.length - 1;
        return (
          <li
            key={schritt.wert}
            aria-current={istAktuell ? "step" : undefined}
            className="relative flex min-h-10 items-center gap-4"
          >
            {/* Verbindungslinie zum nächsten Schritt */}
            {!letzter && (
              <span
                aria-hidden="true"
                className={`absolute top-[calc(50%+0.75rem)] left-3 h-[calc(100%-1.5rem)] w-px -translate-x-1/2 ${
                  erledigt ? "bg-foreground" : "bg-line"
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative flex size-6 shrink-0 items-center justify-center rounded-full text-sm ${
                erledigt
                  ? "bg-foreground text-background"
                  : istAktuell
                    ? "border-2 border-accent bg-background"
                    : "border border-line bg-background text-muted"
              }`}
            >
              {erledigt ? (
                <Check size={14} strokeWidth={2} />
              ) : istAktuell ? (
                <span className="size-2 rounded-full bg-accent" />
              ) : null}
            </span>
            <span className={`text-body leading-snug ${erledigt || istAktuell ? "text-foreground" : "text-muted"}`}>
              {schritt.text}
              {istAktuell && <span className="ml-2 text-sm text-muted">aktuell</span>}
              {erledigt && <span className="sr-only"> – erledigt</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
