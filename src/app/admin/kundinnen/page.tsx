import type { Metadata } from "next";
import EinladeFormular from "@/components/verwaltung/EinladeFormular";
import { pruefeAdmin } from "@/lib/admin";

// /admin/kundinnen (INN-63): Kund*innen einladen und sehen, wer schon ein Passwort gesetzt hat.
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
};

export default async function KundinnenSeite() {
  const supabase = await pruefeAdmin();

  const { data, error } = await supabase
    .from("kundinnen")
    .select("user_id, vorname, nachname, email, aktiv_seit")
    .order("eingeladen_am", { ascending: false })
    .returns<Zeile[]>();
  if (error) console.error("Kund*innen nicht lesbar:", error.code, error.message);
  const kundinnen = data ?? [];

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
                <article className="flex items-start justify-between gap-4 bg-surface p-4">
                  <div className="min-w-0">
                    <h3 className="text-body leading-snug">
                      {k.vorname} {k.nachname}
                    </h3>
                    <p className="mt-1 truncate text-sm text-muted">{k.email}</p>
                  </div>
                  <p className={`shrink-0 text-sm ${k.aktiv_seit ? "text-foreground" : "text-muted"}`}>
                    {k.aktiv_seit ? "aktiv" : "eingeladen"}
                  </p>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
