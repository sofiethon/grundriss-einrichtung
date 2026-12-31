import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { pruefeAdmin } from "@/lib/admin";
import { wohnungName } from "@/lib/design";
import { istStil, stilName } from "@/lib/redesign";
import { alsErledigtMarkieren } from "./actions";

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
  // Nur sichtbare Designs kommen mit (Regel „Sichtbare Designs lesen“) – ausgeblendet: kein Bild
  designs: { id: string; bild_pfad: string; wunsch: string | null } | null;
};

export default async function AnfragenSeite() {
  const supabase = await pruefeAdmin();

  const [{ data, error }, { data: wohnungen }] = await Promise.all([
    supabase
      .from("beratungsanfragen")
      .select("id, termin, name, email, telefon, wohnung, raum, stil, erledigt, designs(id, bild_pfad, wunsch)")
      .order("erstellt_am", { ascending: false })
      .returns<Zeile[]>(),
    // Titel der Wohnungen aus der Datenbank (INN-26) – als Admin auch unveröffentlichte
    supabase.from("wohnungen").select("slug, titel").returns<{ slug: string; titel: string }[]>(),
  ]);
  const titel = new Map((wohnungen ?? []).map((w) => [w.slug, w.titel]));

  if (error) console.error("Anfragen nicht lesbar:", error.code, error.message);
  const anfragen = data ?? [];
  const offen = anfragen.filter((a) => !a.erledigt);
  const erledigt = anfragen.filter((a) => a.erledigt);
  const bildUrl = (pfad: string) => supabase.storage.from("designs").getPublicUrl(pfad).data.publicUrl;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      <h1 className="titel-buendig text-title-mobile">Anfragen</h1>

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
                <AnfrageKarte anfrage={a} bildUrl={bildUrl} wohnungTitel={titel.get(a.wohnung)} ebene="h2" />
              </li>
            ))}
          </ul>

          {erledigt.length > 0 && (
            <section className="mt-10">
              <h2 className="border-b border-line pb-2 text-small text-muted">Erledigt</h2>
              <ul className="mt-3 space-y-3 opacity-50">
                {erledigt.map((a) => (
                  <li key={a.id}>
                    <AnfrageKarte anfrage={a} bildUrl={bildUrl} wohnungTitel={titel.get(a.wohnung)} ebene="h3" />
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
}: {
  anfrage: Zeile;
  bildUrl: (pfad: string) => string;
  wohnungTitel: string | undefined;
  /** Überschrift ohne Lücke: offene Karten unter „Anfragen“ (h1) → h2, erledigte unter „Erledigt“ (h2) → h3 */
  ebene: "h2" | "h3";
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
          {!a.erledigt && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
          {!a.erledigt && <span className="sr-only">Offen: </span>}
          {a.termin}
        </Titel>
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
      </div>

      {!a.erledigt && (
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
