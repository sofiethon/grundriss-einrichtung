import type { Metadata } from "next";
import EinladeFormular from "@/components/verwaltung/EinladeFormular";
import ProjektstandVerwaltung from "@/components/verwaltung/ProjektstandVerwaltung";
import TerminVerwaltung from "@/components/verwaltung/TerminVerwaltung";
import UnterlagenVerwaltung from "@/components/verwaltung/UnterlagenVerwaltung";
import { pruefeAdmin } from "@/lib/admin";
import { hochgeladenAm } from "@/lib/grundriss-hochladen";
import { kommenderTermin } from "@/lib/termin";

// /admin/kundinnen (INN-63): Kund*innen einladen und sehen, wer schon ein Passwort gesetzt hat.
// INN-64: bei jeder Kundin ihre hochgeladenen Grundrisse mit Datum, der neueste oben, zum Öffnen.
// INN-65: bei jeder Kundin „Unterlagen“ bereitstellen, öffnen und entfernen.
// INN-66: bei jeder Kundin den „Projektstand“ wählen und speichern.
// INN-67: bei jeder Kundin den „Beratungstermin“ eintragen, ersetzen oder entfernen.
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

type Grundriss = { id: string; user_id: string; dateiname: string; hochgeladen_am: string };
type Unterlage = { id: string; user_id: string; titel: string; bereitgestellt_am: string };

export default async function KundinnenSeite() {
  const supabase = await pruefeAdmin();

  const { data, error } = await supabase
    .from("kundinnen")
    .select("user_id, vorname, nachname, email, aktiv_seit, projektstand, termin_beginn, termin_ort")
    .order("eingeladen_am", { ascending: false })
    .returns<Zeile[]>();
  if (error) console.error("Kund*innen nicht lesbar:", error.code, error.message);
  const kundinnen = data ?? [];

  // Die Regel der Tabelle grundrisse lässt Sofie alle lesen
  const { data: grundrissDaten, error: grundrissFehler } = await supabase
    .from("grundrisse")
    .select("id, user_id, dateiname, hochgeladen_am")
    .order("hochgeladen_am", { ascending: false })
    .returns<Grundriss[]>();
  if (grundrissFehler) console.error("Grundrisse nicht lesbar:", grundrissFehler.code, grundrissFehler.message);
  const grundrisseVon = (userId: string) => (grundrissDaten ?? []).filter((g) => g.user_id === userId);

  // INN-65: Die Regel der Tabelle unterlagen lässt Sofie alle lesen
  const { data: unterlagenDaten, error: unterlagenFehler } = await supabase
    .from("unterlagen")
    .select("id, user_id, titel, bereitgestellt_am")
    .order("bereitgestellt_am", { ascending: false })
    .returns<Unterlage[]>();
  if (unterlagenFehler) console.error("Unterlagen nicht lesbar:", unterlagenFehler.code, unterlagenFehler.message);
  const unterlagenVon = (userId: string) =>
    (unterlagenDaten ?? [])
      .filter((u) => u.user_id === userId)
      .map((u) => ({ id: u.id, titel: u.titel, datum: hochgeladenAm(u.bereitgestellt_am) }));

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-12">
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
          <ul className="mt-3 space-y-3">
            {kundinnen.map((k) => (
              <li key={k.user_id}>
                <article className="bg-surface p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-body leading-snug">
                        {k.vorname} {k.nachname}
                      </h3>
                      <p className="mt-1 truncate text-sm text-muted">{k.email}</p>
                    </div>
                    <p className={`shrink-0 text-sm ${k.aktiv_seit ? "text-foreground" : "text-muted"}`}>
                      {k.aktiv_seit ? "aktiv" : "eingeladen"}
                    </p>
                  </div>
                  <h4 className="mt-4 text-sm text-muted">Projektstand</h4>
                  <ProjektstandVerwaltung kundinId={k.user_id} stand={k.projektstand} />
                  <h4 className="mt-4 text-sm text-muted">Beratungstermin</h4>
                  <TerminVerwaltung
                    kundinId={k.user_id}
                    beginn={k.termin_beginn}
                    ort={k.termin_ort}
                    vorbei={Boolean(k.termin_beginn) && !kommenderTermin(k)}
                  />
                  <h4 className="mt-4 text-sm text-muted">Grundriss</h4>
                  {grundrissFehler ? (
                    <p className="mt-1 text-sm leading-snug">Die Grundrisse konnten gerade nicht geladen werden.</p>
                  ) : grundrisseVon(k.user_id).length === 0 ? (
                    <p className="mt-1 text-sm leading-snug">Noch kein Grundriss hochgeladen.</p>
                  ) : (
                    <ul className="mt-1 divide-y divide-line border-t border-line">
                      {grundrisseVon(k.user_id).map((g) => (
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
                  <h4 className="mt-6 text-sm text-muted">Unterlagen</h4>
                  <UnterlagenVerwaltung
                    kundinId={k.user_id}
                    unterlagen={unterlagenVon(k.user_id)}
                    fehler={Boolean(unterlagenFehler)}
                  />
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
