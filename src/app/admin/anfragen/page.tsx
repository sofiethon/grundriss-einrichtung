import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import TermineUebersicht from "@/components/verwaltung/TermineUebersicht";
import { pruefeAdmin } from "@/lib/admin";
import { wohnungName } from "@/lib/design";
import { freieTermine } from "@/lib/freie-termine";
import { istStil, stilName } from "@/lib/redesign";
import { alsErledigtMarkieren, mailErneutSenden, stornieren, verschieben } from "./actions";

// /admin/anfragen (INN-25): alle Beratungsanfragen, offene oben, erledigte blasser darunter – jeweils neueste zuerst.
export const metadata: Metadata = {
  title: "Anfragen",
  robots: { index: false, follow: false },
};

type Zeile = {
  id: string;
  termin: string;
  name: string;
  /** Leer bei Anfragen aus der Zeit vor dem E-Mail-Feld */
  email: string | null;
  telefon: string;
  wohnung: string;
  raum: string | null;
  stil: string | null;
  erledigt: boolean;
  storniert: boolean;
  verschoben_von: string | null;
  // Nur sichtbare Designs kommen mit (Regel „Sichtbare Designs lesen“) – ausgeblendet: kein Bild
  designs: { id: string; bild_pfad: string; wunsch: string | null } | null;
};

const MELDUNGEN: Record<string, string> = {
  storniert: "Der Termin ist storniert.",
  verschoben: "Der Termin ist verschoben.",
  kalender: "Der Kalender ist gerade nicht lesbar. Es wurde nichts geändert.",
  "kein-termin": "Diesen Termin gibt es nicht mehr. Es wurde nichts verschickt.",
  "nicht-frei": "Diese Zeit ist nicht mehr frei. Es wurde nichts geändert.",
  "nicht-gespeichert": "Die Änderung konnte nicht gespeichert werden. Bitte laden Sie die Seite neu.",
};
const MAIL_MELDUNGEN: Record<string, string> = {
  gesendet: "Die E-Mail ist verschickt.",
  "ohne-email": "Es ist keine E-Mail-Adresse hinterlegt – bitte rufen Sie an.",
  fehler: "Die E-Mail konnte nicht verschickt werden – bitte informieren Sie die Person selbst.",
};

export default async function AnfragenSeite(props: PageProps<"/admin/anfragen">) {
  const supabase = await pruefeAdmin();
  const { meldung, mail } = await props.searchParams;
  const hinweis = [MELDUNGEN[String(meldung)], MAIL_MELDUNGEN[String(mail)]].filter(Boolean).join(" ");

  const [{ data, error }, { data: wohnungen }, frei] = await Promise.all([
    supabase
      .from("beratungsanfragen")
      .select("id, termin, name, email, telefon, wohnung, raum, stil, erledigt, storniert, verschoben_von, designs(id, bild_pfad, wunsch)")
      .order("erstellt_am", { ascending: false })
      .returns<Zeile[]>(),
    // Titel der Wohnungen aus der Datenbank (INN-26) – als Admin auch unveröffentlichte
    supabase.from("wohnungen").select("slug, titel").returns<{ slug: string; titel: string }[]>(),
    freieTermine(),
  ]);
  const titel = new Map((wohnungen ?? []).map((w) => [w.slug, w.titel]));

  if (error) console.error("Anfragen nicht lesbar:", error.code, error.message);
  const anfragen = data ?? [];
  const offen = anfragen.filter((a) => !a.erledigt && !a.storniert);
  const erledigt = anfragen.filter((a) => a.erledigt && !a.storniert);
  const storniert = anfragen.filter((a) => a.storniert);
  const bildUrl = (pfad: string) => supabase.storage.from("designs").getPublicUrl(pfad).data.publicUrl;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      <h1 className="titel-buendig text-title-mobile">Anfragen</h1>
      {hinweis && (
        <p role="status" className="mt-4 bg-surface p-4 text-base">
          {hinweis}
        </p>
      )}

      <TermineUebersicht supabase={supabase} />

      <h2 className="mt-10 border-b border-line pb-2 text-small text-muted">Buchungsanfragen</h2>

      {error ? (
        <p className="mt-6 text-body leading-snug">Die Anfragen konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.</p>
      ) : anfragen.length === 0 ? (
        <p className="mt-6 text-body leading-snug">
          Noch keine Anfragen.{" "}
          <Link href="/wohnung/top-7" className="underline underline-offset-2">
            Zur Wohnung
          </Link>
        </p>
      ) : (
        <>
          <ul className="mt-6 space-y-3">
            {offen.map((a) => (
              <li key={a.id}>
                <AnfrageKarte anfrage={a} bildUrl={bildUrl} wohnungTitel={titel.get(a.wohnung)} ebene="h3" frei={frei} />
              </li>
            ))}
          </ul>

          {erledigt.length > 0 && (
            <section className="mt-10">
              <h2 className="border-b border-line pb-2 text-small text-muted">Erledigt</h2>
              <ul className="mt-3 space-y-3 opacity-50">
                {erledigt.map((a) => (
                  <li key={a.id}>
                    <AnfrageKarte anfrage={a} bildUrl={bildUrl} wohnungTitel={titel.get(a.wohnung)} ebene="h3" frei={frei} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {storniert.length > 0 && (
            <section className="mt-10">
              <h2 className="border-b border-line pb-2 text-small text-muted">Storniert</h2>
              <ul className="mt-3 space-y-3 opacity-50">
                {storniert.map((a) => (
                  <li key={a.id}>
                    <AnfrageKarte anfrage={a} bildUrl={bildUrl} wohnungTitel={titel.get(a.wohnung)} ebene="h3" frei={frei} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function AnfrageKarte({
  anfrage: a,
  bildUrl,
  wohnungTitel,
  ebene: Titel,
  frei,
}: {
  anfrage: Zeile;
  bildUrl: (pfad: string) => string;
  wohnungTitel: string | undefined;
  /** Überschrift ohne Lücke: alle Karten stehen unter einer h2 */
  ebene: "h3";
  /** Freie Zeiten aus dem Kalender – null, wenn er gerade nicht lesbar ist */
  frei: string[] | null;
}) {
  // „Wohnzimmer · Japandi · Top 7“ – nur bei Anfragen aus einem Design
  const designZeile =
    a.raum && a.stil && istStil(a.stil)
      ? [a.raum, stilName(a.stil), wohnungTitel ? wohnungName({ titel: wohnungTitel }) : null].filter(Boolean).join(" · ")
      : null;

  return (
    <article className="flex gap-3 bg-surface p-4">
      <div className="min-w-0 flex-1">
        <Titel className="flex items-center gap-2 text-body leading-snug">
          {!a.erledigt && !a.storniert && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
          {!a.erledigt && !a.storniert && <span className="sr-only">Offen: </span>}
          {a.termin}
        </Titel>
        {a.verschoben_von && <p className="mt-1 text-sm text-muted">Verschoben, vorher {a.verschoben_von}</p>}
        <p className="mt-2 truncate text-base">{a.name}</p>
        {a.email && (
          <a href={`mailto:${a.email}`} className="flex min-h-11 items-center text-base break-all underline underline-offset-2">
            {a.email}
          </a>
        )}
        <a href={`tel:${a.telefon.replace(/[^0-9+]/g, "")}`} className="inline-flex min-h-11 items-center text-base underline underline-offset-2">
          {a.telefon}
        </a>

        {designZeile && <p className="mt-1 text-sm text-muted">{designZeile}</p>}
        {/* Eigener Wunsch (INN-30) unter dem Stilnamen – kommt über das Design */}
        {a.designs?.wunsch && <p className="mt-1 text-sm leading-snug">Wunsch: „{a.designs.wunsch}“</p>}
        {a.designs && (
          <Link
            href={`/design/${a.designs.id}`}
            className="relative mt-3 block aspect-[3/2] w-24 overflow-hidden bg-background"
            aria-label={`Design ansehen: ${designZeile ?? "Design"}`}
          >
            <Image src={bildUrl(a.designs.bild_pfad)} alt="" fill sizes="96px" className="object-cover" />
          </Link>
        )}

        {a.email && (a.storniert || a.verschoben_von) && (
          <form action={mailErneutSenden.bind(null, a.id)}>
            <button type="submit" className="min-h-11 text-sm underline underline-offset-2">
              E-Mail erneut senden
            </button>
          </form>
        )}

        {!a.storniert && (
          <div className="mt-2 flex flex-col items-start">
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-2">
                Verschieben
              </summary>
              {frei?.length ? (
                <form action={verschieben.bind(null, a.id)} className="flex flex-wrap gap-2 pb-2">
                  <label className="sr-only" htmlFor={`termin-${a.id}`}>
                    Neuer Termin
                  </label>
                  <select
                    id={`termin-${a.id}`}
                    name="termin"
                    required
                    defaultValue=""
                    className="min-h-11 rounded-full bg-background px-4 text-base"
                  >
                    <option value="" disabled>
                      Neuen Termin wählen
                    </option>
                    {frei.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <button type="submit" className="min-h-11 rounded-full bg-accent px-4 text-sm text-background">
                    Verschieben und E-Mail senden
                  </button>
                </form>
              ) : (
                <p className="pb-2 text-sm text-muted">
                  {frei ? "Im Kalender ist gerade keine Zeit frei." : "Der Kalender ist gerade nicht lesbar."}
                </p>
              )}
            </details>
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-2">
                Stornieren
              </summary>
              <form action={stornieren.bind(null, a.id, false)} className="pb-2">
                <button type="submit" className="min-h-11 rounded-full border border-foreground px-4 text-sm">
                  Stornieren ohne E-Mail (z. B. Spam)
                </button>
              </form>
              <form action={stornieren.bind(null, a.id, true)} className="pb-2">
                <button type="submit" className="min-h-11 rounded-full bg-accent px-4 text-sm text-background">
                  Ja, stornieren und E-Mail senden
                </button>
              </form>
            </details>
          </div>
        )}
      </div>

      {!a.erledigt && !a.storniert && (
        <form action={alsErledigtMarkieren.bind(null, a.id)} className="shrink-0">
          <button
            type="submit"
            className="min-h-11 rounded-full border border-foreground px-4 text-sm hover:bg-foreground hover:text-background"
          >
            Erledigt
          </button>
        </form>
      )}
    </article>
  );
}
