"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BEREICHE, bereichHref, type Bereich } from "@/lib/kundenportal-bereiche";

// Reiter-Zeile im Kundenportal (INN-69), im selben Look wie im Verwaltungsbereich:
// der offene Bereich ist dunkel unterstrichen. Am Handy (375 px) passen die vier nicht in eine Zeile –
// die Zeile lässt sich seitlich wischen, und der offene Reiter rückt von selbst ins Bild.
export default function KundenportalReiter({ aktiv }: { aktiv: Bereich }) {
  const aktivRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    aktivRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [aktiv]);

  return (
    <nav aria-label="Kundenportal" className="mt-6">
      {/* Die Linie unten ist ein Schatten, damit sie beim Wischen nicht abgeschnitten wird */}
      <ul className="flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--line)]">
        {BEREICHE.map((b) => {
          const offen = b.id === aktiv;
          return (
            <li key={b.id} className="shrink-0">
              <Link
                href={bereichHref(b.id)}
                ref={offen ? aktivRef : undefined}
                aria-current={offen ? "page" : undefined}
                scroll={false}
                className={`flex min-h-11 items-center border-b-2 text-body whitespace-nowrap ${
                  offen ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                {b.text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
