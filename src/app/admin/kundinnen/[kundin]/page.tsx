import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft } from "lucide-react";
import ProjektstandVerwaltung from "@/components/verwaltung/ProjektstandVerwaltung";
import TerminVerwaltung from "@/components/verwaltung/TerminVerwaltung";
import UnterlagenVerwaltung from "@/components/verwaltung/UnterlagenVerwaltung";
import { pruefeAdmin } from "@/lib/admin";
import { hochgeladenAm } from "@/lib/grundriss-hochladen";
import { kommenderTermin } from "@/lib/termin";

// /admin/kundinnen/[kundin] (INN-68): alles zu einer Kundin auf einer Seite – Kontakt, Projektstand (INN-66),
// Beratungstermin (INN-67), ihre Grundrisse (INN-64) und Unterlagen (INN-65). Am Laptop zwei Spalten.

const UUID_MUSTER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Kundin = {
  user_id: string;
  vorname: string;
  nachname: string;
  email: string;
  eingeladen_am: string;
  aktiv_seit: string | null;
  projektstand: string;
  termin_beginn: string | null;
  termin_ort: string | null;
};

type Grundriss = { id: string; dateiname: string; hochgeladen_am: string };
type Unterlage = { id: string; titel: string; bereitgestellt_am: string };

// Einmal je Aufruf lesen, auch wenn Titel und Seite die Kundin brauchen
const ladeKundin = cache(async (id: string) => {
  const supabase = await pruefeAdmin();
  if (!UUID_MUSTER.test(id)) return { supabase, kundin: null };
  const { data, error } = await supabase
    .from("kundinnen")
    .select("user_id, vorname, nachname, email, eingeladen_am, aktiv_seit, projektstand, termin_beginn, termin_ort")
    .eq("user_id", id)
    .maybeSingle<Kundin>();
  if (error) console.error("Kundin nicht lesbar:", error.code, error.message);
  return { supabase, kundin: data };
});

export async function generateMetadata(props: PageProps<"/admin/kundinnen/[kundin]">): Promise<Metadata> {
  const { kundin: id } = await props.params;
  const { kundin } = await ladeKundin(id);
  return {
    title: kundin ? `${kundin.vorname} ${kundin.nachname}` : "Kundin",
    robots: { index: false, follow: false },
  };
}

export default async function KundinSeite(props: PageProps<"/admin/kundinnen/[kundin]">) {
  const { kundin: id } = await props.params;
  const { supabase, kundin: k } = await ladeKundin(id);
  if (!k) notFound();

  // Die Regeln der Tabellen grundrisse und unterlagen lassen Sofie alle lesen
  const [grundrissAntwort, unterlagenAntwort] = await Promise.all([
    supabase
      .from("grundrisse")
      .select("id, dateiname, hochgeladen_am")
      .eq("user_id", k.user_id)
      .order("hochgeladen_am", { ascending: false })
      .returns<Grundriss[]>(),
    supabase
      .from("unterlagen")
      .select("id, titel, bereitgestellt_am")
      .eq("user_id", k.user_id)
      .order("bereitgestellt_am", { ascending: false })
      .returns<Unterlage[]>(),
  ]);
  const grundrissFehler = grundrissAntwort.error;
  const unterlagenFehler = unterlagenAntwort.error;
  if (grundrissFehler) console.error("Grundrisse nicht lesbar:", grundrissFehler.code, grundrissFehler.message);
  if (unterlagenFehler) console.error("Unterlagen nicht lesbar:", unterlagenFehler.code, unterlagenFehler.message);
  const grundrisse = grundrissAntwort.data ?? [];
  const unterlagen = (unterlagenAntwort.data ?? []).map((u) => ({
    id: u.id,
    titel: u.titel,
    datum: hochgeladenAm(u.bereitgestellt_am),
  }));

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-12">
      <Link
        href="/admin/kundinnen"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.25} />
        Zurück zu allen Kund*innen
      </Link>

      <h1 className="titel-buendig mt-2 text-title-mobile leading-tight">
        {k.vorname} {k.nachname}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 text-sm text-muted">
        <a href={`mailto:${k.email}`} className="inline-flex min-h-11 items-center break-all underline underline-offset-2">
          {k.email}
        </a>
        <span>
          {k.aktiv_seit ? `aktiv seit ${hochgeladenAm(k.aktiv_seit)}` : `eingeladen am ${hochgeladenAm(k.eingeladen_am)}`}
        </span>
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Karte id="projektstand" titel="Projektstand">
            <ProjektstandVerwaltung kundinId={k.user_id} stand={k.projektstand} />
          </Karte>
          <Karte id="termin" titel="Beratungstermin">
            <TerminVerwaltung
              kundinId={k.user_id}
              beginn={k.termin_beginn}
              ort={k.termin_ort}
              vorbei={Boolean(k.termin_beginn) && !kommenderTermin(k)}
            />
          </Karte>
        </div>

        <div className="space-y-4">
          <Karte id="grundriss" titel="Grundriss">
            {grundrissFehler ? (
              <p className="mt-1 text-sm leading-snug">Die Grundrisse konnten gerade nicht geladen werden.</p>
            ) : grundrisse.length === 0 ? (
              <p className="mt-1 text-sm leading-snug">Noch kein Grundriss hochgeladen.</p>
            ) : (
              <ul className="mt-1 divide-y divide-line border-t border-line">
                {grundrisse.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0 py-2">
                      <p className="truncate text-sm leading-snug">{g.dateiname}</p>
                      <p className="mt-0.5 text-sm text-muted">{hochgeladenAm(g.hochgeladen_am)}</p>
                    </div>
                    <a
                      href={`/kundenportal/grundriss/${g.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 shrink-0 items-center text-sm underline underline-offset-2"
                    >
                      Öffnen
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Karte>
          <Karte id="unterlagen" titel="Unterlagen">
            <UnterlagenVerwaltung kundinId={k.user_id} unterlagen={unterlagen} fehler={Boolean(unterlagenFehler)} />
          </Karte>
        </div>
      </div>
    </main>
  );
}

function Karte({ id, titel, children }: { id: string; titel: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-titel`} className="bg-surface p-4 lg:p-6">
      <h2 id={`${id}-titel`} className="mb-3 text-subtitle-mobile">
        {titel}
      </h2>
      {children}
    </section>
  );
}
