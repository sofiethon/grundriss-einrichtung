import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import GrundrissHochladen from "@/components/GrundrissHochladen";
import KundenportalReiter from "@/components/KundenportalReiter";
import Schrittleiste from "@/components/Schrittleiste";
import { hochgeladenAm } from "@/lib/grundriss-hochladen";
import { kundinTermine } from "@/lib/freie-termine";
import { terminBeantworten } from "./actions";
import { bereichAusAdresse, bereichHref, type Bereich } from "@/lib/kundenportal-bereiche";
import { kundinZugang } from "@/lib/kundinnen";
import { alleTermine, TERMIN_DAUER_MS, terminText } from "@/lib/termin";

// /kundenportal (INN-63): nur für eingeladene Kund*innen.
// Vier Reiter (INN-69), es ist immer nur einer offen; nach dem Anmelden „Termine“:
// „Ihre Termine“ (INN-67): alle kommenden Termine (Apple-Kalender und Admin), je mit „In meinen Kalender“.
// „Ihr Projektstand“ (INN-66): Schrittleiste Anfrage → Beratung → Entwurf → Einkauf → Fertig.
// „Meine Unterlagen“ (INN-65): was Sofie bereitstellt, mit Titel und Datum, die neueste oben.
// „Ihr Grundriss“ (INN-64): hochladen und die eigenen Grundrisse sehen, der neueste oben.
// „Abmelden“ steht oben rechts im Kopf (HeaderTitel), die Seite ist so breit wie der Kopf.
export const metadata: Metadata = {
  title: "Kundenportal",
  robots: { index: false, follow: false },
};

type Zugang = NonNullable<Awaited<ReturnType<typeof kundinZugang>>>;
type Grundriss = { id: string; dateiname: string; hochgeladen_am: string };
type Unterlage = { id: string; titel: string; bereitgestellt_am: string };

export default async function KundenportalSeite(props: PageProps<"/kundenportal">) {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");
  if (!zugang.kundin.aktiv_seit) redirect("/kundenportal/passwort");

  const { bereich: gesucht, antwort } = await props.searchParams;
  const bereich = bereichAusAdresse(gesucht);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Willkommen, {zugang.kundin.vorname}.</h1>
      <p className="mt-4 text-body leading-snug">
        Hier finden Sie alles, was ich Ihnen bereitstelle, und laden Ihren Grundriss hoch.{" "}
        <Link href="/" className="underline underline-offset-2">
          Zur Website
        </Link>
      </p>

      <KundenportalReiter aktiv={bereich} />

      <div className="mt-8">
        {antwort === "fehler" && (
          <p role="status" className="mb-4 bg-surface p-4 text-base">
            Ihre Antwort konnte nicht gespeichert werden. Bitte versuchen Sie es noch einmal.
          </p>
        )}
        <BereichInhalt bereich={bereich} zugang={zugang} />
      </div>
    </main>
  );
}

function BereichInhalt({ bereich, zugang }: { bereich: Bereich; zugang: Zugang }) {
  switch (bereich) {
    case "termin":
      return <Termine zugang={zugang} />;
    case "projektstand":
      return (
        <section aria-labelledby="projektstand-titel">
          <h2 id="projektstand-titel" className="mb-3 text-lead">
            Ihr Projektstand
          </h2>
          <Schrittleiste stand={zugang.kundin.projektstand} />
        </section>
      );
    case "unterlagen":
      return <Unterlagen zugang={zugang} />;
    case "grundriss":
      return <Grundrisse zugang={zugang} />;
  }
}

async function Termine({ zugang }: { zugang: Zugang }) {
  const { kundin } = zugang;
  // Die Regel der Tabelle termin_antworten lässt eine Kundin nur ihre eigenen Antworten lesen
  const { data: antworten } = await zugang.supabase
    .from("termin_antworten")
    .select("beginn, angenommen")
    .eq("user_id", kundin.user_id)
    .returns<{ beginn: string; angenommen: boolean }[]>();
  const antwortZu = new Map((antworten ?? []).map((a) => [new Date(a.beginn).getTime(), a.angenommen]));
  const ausKalender = await kundinTermine(kundin.email, TERMIN_DAUER_MS);
  const termine = alleTermine(kundin, ausKalender ?? []);
  return (
    <section aria-labelledby="termin-titel">
      <h2 id="termin-titel" className="mb-3 text-lead">
        Ihre Termine
      </h2>
      {ausKalender === null && (
        <p className="mb-3 text-body leading-snug">
          Ihre Termine konnten gerade nicht vollständig geladen werden. Bitte laden Sie die Seite neu.
        </p>
      )}
      {termine.length > 0 ? (
        <ul className="space-y-3">
          {termine.map((t) => {
            const angenommen = antwortZu.get(new Date(t.beginn).getTime());
            return (
            <li key={t.beginn}>
              <article className="bg-surface p-4">
                <h3 className="text-body leading-snug">{terminText(t.beginn)}</h3>
                {t.ort && <p className="mt-2 text-body leading-snug text-muted">{t.ort}</p>}
                <p className="mt-3 text-base">
                  {angenommen === undefined
                    ? "Passt Ihnen dieser Termin?"
                    : angenommen
                      ? "Sie haben diesen Termin angenommen."
                      : "Sie haben angegeben, dass dieser Termin nicht passt. Ich melde mich bei Ihnen."}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {angenommen !== true && (
                    <form action={terminBeantworten.bind(null, t.beginn, true)}>
                      <button type="submit" className="min-h-11 rounded-full bg-foreground px-6 text-body text-background">
                        Annehmen
                      </button>
                    </form>
                  )}
                  {angenommen !== false && (
                    <form action={terminBeantworten.bind(null, t.beginn, false)}>
                      <button type="submit" className="min-h-11 rounded-full border border-foreground px-6 text-body">
                        Passt nicht
                      </button>
                    </form>
                  )}
                </div>
                <a
                  href={`/kundenportal/termin?beginn=${encodeURIComponent(t.beginn)}`}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-body text-background"
                >
                  <CalendarPlus size={18} strokeWidth={1.5} aria-hidden="true" />
                  In meinen Kalender
                </a>
              </article>
            </li>
            );
          })}
        </ul>
      ) : (
        ausKalender !== null && (
          <p className="text-body leading-snug text-muted">
            Sobald wir einen Termin vereinbart haben, finden Sie ihn hier.{" "}
            <Link href={bereichHref("unterlagen")} scroll={false} className="text-foreground underline underline-offset-2">
              Meine Unterlagen
            </Link>
          </p>
        )
      )}
    </section>
  );
}

async function Unterlagen({ zugang }: { zugang: Zugang }) {
  // Die Regel der Tabelle unterlagen lässt eine Kundin nur ihre eigenen lesen
  const { data, error } = await zugang.supabase
    .from("unterlagen")
    .select("id, titel, bereitgestellt_am")
    .eq("user_id", zugang.kundin.user_id)
    .order("bereitgestellt_am", { ascending: false })
    .returns<Unterlage[]>();
  if (error) console.error("Unterlagen nicht lesbar:", error.code, error.message);
  const unterlagen = data ?? [];

  return (
    <section aria-labelledby="unterlagen-titel">
      <h2 id="unterlagen-titel" className="mb-4 text-lead">
        Meine Unterlagen
      </h2>
      {error ? (
        <p className="text-body leading-snug">
          Ihre Unterlagen konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.
        </p>
      ) : unterlagen.length === 0 ? (
        <p className="text-body leading-snug text-muted">
          Hier erscheinen Ihre Unterlagen, sobald ich sie Ihnen bereitstelle.{" "}
          <Link href={bereichHref("grundriss")} scroll={false} className="text-foreground underline underline-offset-2">
            Ihr Grundriss
          </Link>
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
  );
}

async function Grundrisse({ zugang }: { zugang: Zugang }) {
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
    <section aria-labelledby="grundriss-titel">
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
  );
}
