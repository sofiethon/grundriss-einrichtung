"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Oben im Verwaltungsbereich (INN-27, INN-29, INN-63): „Anfragen“, „Wohnungen“, „Designs“ und „Kund*innen“,
// der offene Bereich ist dunkel unterstrichen. Am Handy (375 px) passen die vier nicht in eine Zeile:
// Die Zeile lässt sich seitlich wischen, und der offene Bereich rückt von selbst ins Bild.
const BEREICHE = [
  { href: "/admin/anfragen", text: "Anfragen" },
  { href: "/admin/wohnungen", text: "Wohnungen" },
  { href: "/admin/designs", text: "Designs" },
  { href: "/admin/kundinnen", text: "Kund*innen" },
];

export default function AdminNavigation() {
  const pfad = usePathname();
  const aktivRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    aktivRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pfad]);

  return (
    <nav aria-label="Verwaltung" className="mx-auto w-full max-w-5xl px-4">
      {/* Die Linie unten ist ein Schatten, damit sie beim Wischen nicht abgeschnitten wird */}
      <ul className="flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--line)]">
        {BEREICHE.map((b) => {
          const aktiv = pfad.startsWith(b.href);
          return (
            <li key={b.href} className="shrink-0">
              <Link
                href={b.href}
                ref={aktiv ? aktivRef : undefined}
                aria-current={aktiv ? "page" : undefined}
                className={`flex min-h-11 items-center border-b-2 text-body whitespace-nowrap ${
                  aktiv ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground"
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
