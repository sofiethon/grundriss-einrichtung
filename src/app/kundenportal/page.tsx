import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { abmelden } from "@/app/anmelden/actions";
import GrundrissHochladen from "@/components/GrundrissHochladen";
import { hochgeladenAm } from "@/lib/grundriss-hochladen";
import { kundinZugang } from "@/lib/kundinnen";

// /kundenportal (INN-63): nur für eingeladene Kund*innen.
// „Ihr Grundriss“ (INN-64): hochladen und die eigenen Grundrisse sehen, der neueste oben. Unterlagen kommen mit INN-65.
export const metadata: Metadata = {
  title: "Kundenportal",
  robots: { index: false, follow: false },
};

type Grundriss = { id: string; dateiname: string; hochgeladen_am: string };

export default async function KundenportalSeite() {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");
  if (!zugang.kundin.aktiv_seit) redirect("/kundenportal/passwort");

  // Die Regel der Tabelle grundrisse lässt eine Kundin nur ihre eigenen lesen
  const { data, error } = await zugang.supabase
    .from("grundrisse")
    .select("id, dateiname, hochgeladen_am")
    .eq("user_id", zugang.kundin.user_id)
    .order("hochgeladen_am", { ascending: false })
    .returns<Grundriss[]>();
  if (error) console.error("Grundrisse nicht lesbar:", error.code, error.message);
  const grundrisse = data ?? [];

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Willkommen, {zugang.kundin.vorname}.</h1>
      <p className="mt-4 text-body leading-snug">
        Laden Sie hier Ihren Grundriss hoch, damit ich Ihre Wohnung einrichten kann.{" "}
        <Link href="/" className="underline underline-offset-2">
          Zur Website
        </Link>
      </p>

      <section aria-labelledby="grundriss-titel" className="mt-8">
        <h2 id="grundriss-titel" className="mb-4 text-lead">
          Ihr Grundriss
        </h2>
        <GrundrissHochladen userId={zugang.kundin.user_id} />

        {error ? (
          <p className="mt-4 text-body leading-snug">
            Ihre Grundrisse konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.
          </p>
        ) : grundrisse.length === 0 ? (
          <p className="mt-4 text-body leading-snug text-muted">
            Sie haben noch keinen Grundriss hochgeladen.{" "}
            <a href="#grundriss-datei" className="text-foreground underline underline-offset-2">
              Datei auswählen
            </a>
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {grundrisse.map((g) => (
              <li key={g.id}>
                <article className="flex items-center justify-between gap-4 bg-surface py-2 pr-2 pl-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-body leading-snug">{g.dateiname}</h3>
                    <p className="mt-1 text-sm text-muted">{hochgeladenAm(g.hochgeladen_am)}</p>
                  </div>
                  <a
                    href={`/kundenportal/grundriss/${g.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 shrink-0 items-center px-3 text-sm underline underline-offset-2"
                  >
                    Öffnen
                  </a>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={abmelden} className="mt-10">
        <button
          type="submit"
          className="min-h-11 rounded-full border border-foreground px-8 text-body text-foreground"
        >
          Abmelden
        </button>
      </form>
    </main>
  );
}
