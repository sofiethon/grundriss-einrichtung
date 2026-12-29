import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import EinladeFormular from "@/components/verwaltung/EinladeFormular";
import { pruefeAdmin } from "@/lib/admin";
import { PROJEKTSTAENDE, schrittIndex } from "@/lib/projektstand";
import { kommenderTermin, terminKurz } from "@/lib/termin";

// /admin/kundinnen (INN-63): Kund*innen einladen.
// INN-68: darunter die Übersicht – eine Zeile je Kundin mit Status, Projektstand und nächstem Termin.
// Ein Tipp öffnet ihre eigene Seite (/admin/kundinnen/[kundin]) mit Projektstand, Termin, Grundrissen und Unterlagen.
export const metadata: Metadata = {
  title: "Kund*innen",
  robots: { index: false, follow: false },
};

type Zeile = {
  user_id: string;
  vorname: string;
  nachname: string;
  email: string;
  aktiv_seit: string | null;
  projektstand: string;
  termin_beginn: string | null;
  termin_ort: string | null;
};

// Spalten am Laptop: Name | Status | Projektstand | Nächster Termin | Pfeil
const SPALTEN = "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)_20px] lg:gap-4";

export default async function KundinnenSeite() {
  const supabase = await pruefeAdmin();

  const { data, error } = await supabase
    .from("kundinnen")
    .select("user_id, vorname, nachname, email, aktiv_seit, projektstand, termin_beginn, termin_ort")
    .order("eingeladen_am", { ascending: false })
    .returns<Zeile[]>();
  if (error) console.error("Kund*innen nicht lesbar:", error.code, error.message);
  const kundinnen = data ?? [];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      <h1 className="titel-buendig text-title-mobile">Kund*innen</h1>

      <section aria-labelledby="einladen-titel" className="mt-6">
        <h2 id="einladen-titel" className="sr-only">
          Kundin einladen
        </h2>
        <EinladeFormular />
      </section>

      <section aria-labelledby="liste-titel" className="mt-10">
        <h2 id="liste-titel" className="border-b border-line pb-2 text-small text-muted">
          Eingeladen
        </h2>
        {error ? (
          <p className="mt-4 text-body leading-snug">
            Die Liste konnte gerade nicht geladen werden. Bitte laden Sie die Seite neu.
          </p>
        ) : kundinnen.length === 0 ? (
          <p className="mt-4 text-body leading-snug">
            Noch niemand eingeladen.{" "}
            <a href="#vorname" className="underline underline-offset-2">
              Erste Kundin einladen
            </a>
          </p>
        ) : (
          <>
            {/* Spaltenköpfe nur am Laptop; am Handy steht alles in der Zeile unter dem Namen */}
            <div aria-hidden="true" className={`hidden pt-3 pb-2 text-small text-muted ${SPALTEN}`}>
              <span>Name</span>
              <span>Status</span>
              <span>Projektstand</span>
              <span>Nächster Termin</span>
              <span />
            </div>
            <ul className="border-b border-line">
              {kundinnen.map((k, i) => (
                <li key={k.user_id} className={i === 0 ? "lg:border-t lg:border-line" : "border-t border-line"}>
                  <KundinZeile kundin={k} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}

function KundinZeile({ kundin: k }: { kundin: Zeile }) {
  const status = k.aktiv_seit ? "aktiv" : "eingeladen";
  const stand = PROJEKTSTAENDE[schrittIndex(k.projektstand)].text;
  // Ein vergangener Termin zählt wie kein Termin (wie im Kundenportal, INN-67)
  const termin = kommenderTermin(k);
  const terminText = termin ? terminKurz(termin.beginn) : "kein Termin";

  return (
    <Link
      href={`/admin/kundinnen/${k.user_id}`}
      className={`group flex min-h-14 items-center gap-3 py-3 lg:items-center ${SPALTEN}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body leading-snug group-hover:underline group-hover:underline-offset-2">
          {k.vorname} {k.nachname}
        </span>
        <span className="mt-1 block truncate text-sm text-muted">{k.email}</span>
        {/* Am Handy: Status · Projektstand · Termin in einer Zeile */}
        <span className="mt-1 block text-sm text-muted lg:hidden">
          {status} · {stand} · {terminText}
        </span>
      </span>
      <span className={`hidden text-sm lg:block ${k.aktiv_seit ? "text-foreground" : "text-muted"}`}>{status}</span>
      <span className="hidden text-sm lg:block">{stand}</span>
      <span className={`hidden text-sm lg:block ${termin ? "text-foreground" : "text-muted"}`}>{terminText}</span>
      <ChevronRight aria-hidden="true" size={20} strokeWidth={1.25} className="shrink-0 text-muted" />
    </Link>
  );
}
