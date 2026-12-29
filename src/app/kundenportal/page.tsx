import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { abmelden } from "@/app/anmelden/actions";
import GrundrissHochladen from "@/components/GrundrissHochladen";
import Schrittleiste from "@/components/Schrittleiste";
import { hochgeladenAm } from "@/lib/grundriss-hochladen";
import { kundinZugang } from "@/lib/kundinnen";
import { kommenderTermin, terminText } from "@/lib/termin";

// /kundenportal (INN-63): nur für eingeladene Kund*innen.
// „Ihr Grundriss“ (INN-64): hochladen und die eigenen Grundrisse sehen, der neueste oben.
// „Meine Unterlagen“ (INN-65): was Sofie bereitstellt, mit Titel und Datum, die neueste oben.
// „Ihr Projektstand“ (INN-66): Schrittleiste Anfrage → Beratung → Entwurf → Einkauf → Fertig.
// „Ihr Beratungstermin“ (INN-67): der nächste Termin mit „In meinen Kalender“.
export const metadata: Metadata = {
  title: "Kundenportal",
  robots: { index: false, follow: false },
};

type Grundriss = { id: string; dateiname: string; hochgeladen_am: string };
type Unterlage = { id: string; titel: string; bereitgestellt_am: string };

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

  // „Meine Unterlagen“ (INN-65): Die Regel der Tabelle unterlagen lässt eine Kundin nur ihre eigenen lesen
  const { data: unterlagenDaten, error: unterlagenFehler } = await zugang.supabase
    .from("unterlagen")
    .select("id, titel, bereitgestellt_am")
    .eq("user_id", zugang.kundin.user_id)
    .order("bereitgestellt_am", { ascending: false })
    .returns<Unterlage[]>();
  if (unterlagenFehler) console.error("Unterlagen nicht lesbar:", unterlagenFehler.code, unterlagenFehler.message);
  const unterlagen = unterlagenDaten ?? [];

  // INN-67: Ein vergangener Termin zählt wie kein Termin
  const termin = kommenderTermin(zugang.kundin);

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Willkommen, {zugang.kundin.vorname}.</h1>
      <p className="mt-4 text-body leading-snug">
        Hier finden Sie alles, was ich Ihnen bereitstelle, und laden Ihren Grundriss hoch.{" "}
        <Link href="/" className="underline underline-offset-2">
          Zur Website
        </Link>
      </p>

      <section aria-labelledby="termin-titel" className="mt-8">
        <h2 id="termin-titel" className="mb-3 text-lead">
          Ihr Beratungstermin
        </h2>
        {termin ? (
          <article className="bg-surface p-4">
            <p className="text-body leading-snug">{terminText(termin.beginn)}</p>
            <p className="mt-2 text-body leading-snug text-muted">{termin.ort}</p>
            <a
              href="/kundenportal/termin"
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-body text-background"
            >
              <CalendarPlus size={18} strokeWidth={1.5} aria-hidden="true" />
              In meinen Kalender
            </a>
          </article>
        ) : (
          <p className="text-body leading-snug text-muted">
            Sobald wir einen Termin vereinbart haben, finden Sie ihn hier.{" "}
            <a href="#unterlagen-titel" className="text-foreground underline underline-offset-2">
              Meine Unterlagen
            </a>
          </p>
        )}
      </section>

      <section aria-labelledby="projektstand-titel" className="mt-10">
        <h2 id="projektstand-titel" className="mb-3 text-lead">
          Ihr Projektstand
        </h2>
        <Schrittleiste stand={zugang.kundin.projektstand} />
      </section>

      <section aria-labelledby="unterlagen-titel" className="mt-10 scroll-mt-6">
        <h2 id="unterlagen-titel" className="mb-4 text-lead">
          Meine Unterlagen
        </h2>
        {unterlagenFehler ? (
          <p className="text-body leading-snug">
            Ihre Unterlagen konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.
          </p>
        ) : unterlagen.length === 0 ? (
          <p className="text-body leading-snug text-muted">
            Hier erscheinen Ihre Unterlagen, sobald ich sie Ihnen bereitstelle.{" "}
            <a href="#grundriss-titel" className="text-foreground underline underline-offset-2">
              Ihr Grundriss
            </a>
          </p>
        ) : (
          <ul className="space-y-3">
            {unterlagen.map((u) => (
              <li key={u.id}>
                <article className="flex items-center justify-between gap-4 bg-surface py-2 pr-2 pl-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-body leading-snug">{u.titel}</h3>
                    <p className="mt-1 text-sm text-muted">{hochgeladenAm(u.bereitgestellt_am)}</p>
                  </div>
                  <a
                    href={`/kundenportal/unterlage/${u.id}`}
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

      <section aria-labelledby="grundriss-titel" className="mt-10 scroll-mt-6">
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
