"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Oben im Verwaltungsbereich (INN-27, INN-29): „Anfragen“, „Wohnungen“ und „Designs“, der offene Bereich ist dunkel unterstrichen.
const BEREICHE = [
  { href: "/admin/anfragen", text: "Anfragen" },
  { href: "/admin/wohnungen", text: "Wohnungen" },
  { href: "/admin/designs", text: "Designs" },
];

export default function AdminNavigation() {
  const pfad = usePathname();
  return (
    <nav aria-label="Verwaltung" className="mx-auto w-full max-w-md px-4">
      <ul className="flex gap-6 border-b border-line">
        {BEREICHE.map((b) => {
          const aktiv = pfad.startsWith(b.href);
          return (
            <li key={b.href}>
              <Link
                href={b.href}
                aria-current={aktiv ? "page" : undefined}
                className={`-mb-px flex min-h-11 items-center border-b-2 text-body ${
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
