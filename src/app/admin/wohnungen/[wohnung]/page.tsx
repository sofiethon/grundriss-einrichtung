import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import EckdatenFormular from "@/components/verwaltung/EckdatenFormular";
import FotosVerwaltung, { type GespeichertesFoto } from "@/components/verwaltung/FotosVerwaltung";
import RaeumeFormular from "@/components/verwaltung/RaeumeFormular";
import VeroeffentlichenFormular from "@/components/verwaltung/VeroeffentlichenFormular";
import { pruefeAdmin } from "@/lib/admin";
import { SLUG_MUSTER } from "@/lib/slug";

// /admin/wohnungen/[wohnung] (INN-27): Abschnitte untereinander mit Trennlinien –
// „Eckdaten“, „Räume“, „Fotos“, „Veröffentlichen“, jeder mit eigenem „Speichern“.
export const metadata: Metadata = {
  title: "Wohnung bearbeiten",
  robots: { index: false, follow: false },
};

type Zeile = {
  slug: string;
  titel: string;
  adresse: string | null;
  zimmer: number;
  flaeche_m2: number;
  veroeffentlicht: boolean;
  fotos_freigabe: boolean;
  raeume: { id: string; name: string; reihenfolge: number }[];
  fotos: (Omit<GespeichertesFoto, "datei"> & { pfad: string; reihenfolge: number })[];
};

export default async function WohnungBearbeitenSeite(props: PageProps<"/admin/wohnungen/[wohnung]">) {
  const supabase = await pruefeAdmin();
  const { wohnung: slug } = await props.params;
  if (!SLUG_MUSTER.test(slug)) notFound();

  const { data: w, error } = await supabase
    .from("wohnungen")
    .select(
      `slug, titel, adresse, zimmer, flaeche_m2, veroeffentlicht, fotos_freigabe,
       raeume (id, name, reihenfolge), fotos (id, raum, pfad, zustand, redesign, raumtyp, keep, reihenfolge)`,
    )
    .eq("slug", slug)
    .order("reihenfolge", { referencedTable: "raeume" })
    .order("reihenfolge", { referencedTable: "fotos" })
    .maybeSingle<Zeile>();
  if (error) console.error("Wohnung nicht lesbar:", error.code, error.message);
  if (!w) notFound();

  const datei = (pfad: string) => supabase.storage.from("wohnungen").getPublicUrl(pfad).data.publicUrl;
  // Nächste freie laufende Nummer für neue Fotos: „top-12-…-3“ → 4
  const nummern = w.fotos.map((f) => Number(/-(\d+)$/.exec(f.id)?.[1] ?? 0));
  const naechsteNummer = Math.max(0, ...nummern) + 1;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-4 pb-12">
      <Link href="/admin/wohnungen" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-foreground">
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.25} />
        Alle Wohnungen
      </Link>
      <h1 className="titel-buendig mt-2 text-title-mobile leading-tight">{w.titel}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span>{w.veroeffentlicht ? "veröffentlicht" : "Entwurf"}</span>
        {w.veroeffentlicht && (
          <Link href={`/wohnung/${w.slug}`} className="inline-flex min-h-11 items-center gap-1 underline underline-offset-2">
            Öffentliche Seite ansehen
            <ArrowUpRight aria-hidden="true" size={14} strokeWidth={1.25} />
          </Link>
        )}
      </p>

      <Abschnitt id="eckdaten" titel="Eckdaten">
        <EckdatenFormular
          slug={w.slug}
          start={{ titel: w.titel, adresse: w.adresse ?? "", zimmer: String(w.zimmer), flaeche_m2: String(w.flaeche_m2).replace(".", ",") }}
        />
      </Abschnitt>

      <Abschnitt id="raeume" titel="Räume">
        <RaeumeFormular slug={w.slug} raeume={w.raeume.map((r) => ({ id: r.id, name: r.name }))} />
      </Abschnitt>

      <Abschnitt id="fotos" titel="Fotos">
        <FotosVerwaltung
          slug={w.slug}
          raeume={w.raeume.map((r) => r.name)}
          fotos={w.fotos.map((f) => ({
            id: f.id,
            datei: datei(f.pfad),
            raum: f.raum,
            zustand: f.zustand,
            redesign: f.redesign,
            raumtyp: f.raumtyp,
            keep: f.keep,
          }))}
          naechsteNummer={naechsteNummer}
        />
      </Abschnitt>

      <Abschnitt id="veroeffentlichen" titel="Veröffentlichen">
        <VeroeffentlichenFormular slug={w.slug} freigabe={w.fotos_freigabe} veroeffentlicht={w.veroeffentlicht} />
      </Abschnitt>
    </main>
  );
}

function Abschnitt({ id, titel, children }: { id: string; titel: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-titel`} className="mt-8 border-t border-line pt-6">
      <h2 id={`${id}-titel`} className="mb-4 text-subtitle-mobile">
        {titel}
      </h2>
      {children}
    </section>
  );
}
