import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { pruefeAdmin } from "@/lib/admin";

// /admin/wohnungen (INN-27): alle Wohnungen – je eine Zeile mit Titel, „veröffentlicht“ oder „Entwurf“ und Pfeil.
// Unten „Neue Wohnung“ wie im Figma-Screen „My Projects“ („new“ mit rundem Plus).
export const metadata: Metadata = {
  title: "Wohnungen",
  robots: { index: false, follow: false },
};

export default async function WohnungenSeite() {
  const supabase = await pruefeAdmin();
  const { data, error } = await supabase
    .from("wohnungen")
    .select("slug, titel, veroeffentlicht")
    .order("erstellt_am", { ascending: true })
    .returns<{ slug: string; titel: string; veroeffentlicht: boolean }[]>();
  if (error) console.error("Wohnungen nicht lesbar:", error.code, error.message);
  const wohnungen = data ?? [];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      <h1 className="titel-buendig text-title-mobile">Wohnungen</h1>

      <Link
        href="/admin/wohnungen/neu"
        className="mt-6 flex min-h-14 items-center justify-between rounded-full bg-surface pr-1.5 pl-6 text-body"
      >
        Neue Wohnung
        <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background">
          <Plus aria-hidden="true" size={22} strokeWidth={1.5} />
        </span>
      </Link>

      {error ? (
        <p className="mt-6 text-body leading-snug">Die Wohnungen konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.</p>
      ) : wohnungen.length === 0 ? (
        <p className="mt-6 text-body leading-snug">Noch keine Wohnungen. Tippen Sie auf „Neue Wohnung“.</p>
      ) : (
        <ul className="mt-6 border-b border-line">
          {wohnungen.map((w) => (
            <li key={w.slug} className="border-t border-line">
              <Link href={`/admin/wohnungen/${w.slug}`} className="flex min-h-14 items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body leading-snug">{w.titel}</span>
                  <span className="mt-1 block text-small text-muted">{w.veroeffentlicht ? "veröffentlicht" : "Entwurf"}</span>
                </span>
                <ChevronRight aria-hidden="true" size={20} strokeWidth={1.25} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
