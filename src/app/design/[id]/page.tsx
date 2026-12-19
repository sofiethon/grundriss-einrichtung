import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Vergleich from "@/components/Vergleich";
import { findeDesign } from "@/lib/design";

// Geteiltes Design (INN-23): /design/[id] – Foto und KI-Bild mit Regler, KI-Hinweis, Weg zur Wohnung und zur Beratung.
// Nur sichtbare Designs. Ausgeblendet oder erfunden: ein Satz und ein Link zur Website, kein Bild, keine Fehlerseite.
// Die Seite soll nicht in Suchmaschinen auftauchen (noindex). Das Vorschaubild für Chat-Programme kommt aus opengraph-image.tsx.

type Props = PageProps<"/design/[id]">;

const BESCHREIBUNG = "KI-Visualisierung – so könnte es aussehen.";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { id } = await props.params;
  const design = await findeDesign(id);
  const robots = { index: false, follow: false };
  if (!design) return { title: "Kein Design", robots };

  const titel = `${design.raum} im Stil ${design.stilName} · so.tho`;
  return {
    title: { absolute: titel },
    description: BESCHREIBUNG,
    robots,
    openGraph: { title: titel, description: BESCHREIBUNG, type: "website", locale: "de_AT", siteName: "so.tho" },
    twitter: { card: "summary_large_image", title: titel, description: BESCHREIBUNG },
  };
}

export default async function DesignSeite(props: Props) {
  const { id } = await props.params;
  const design = await findeDesign(id);

  if (!design) {
    return (
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
        <h1 className="text-subtitle-mobile leading-snug">Dieses Design gibt es nicht mehr.</h1>
        <Link
          href="/"
          className="mt-8 inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
        >
          Zur Website
          <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-8">
      <h1 className={`${design.wunsch ? "" : "mb-4 "}text-subtitle-mobile leading-snug`}>
        {design.raum} · {design.stilName}
      </h1>
      {/* Eigener Wunsch (INN-30) unter dem Stilnamen */}
      {design.wunsch && <p className="mt-1 mb-4 text-small leading-snug text-muted">Wunsch: „{design.wunsch}“</p>}

      {/* Das Bild in voller Breite im Seitenverhältnis des Fotos (3 : 2), mit Vorher/Nachher-Regler */}
      <div className="relative aspect-[3/2] overflow-hidden bg-surface">
        <Vergleich foto={design.foto.datei} raum={design.raum} kiBild={design.bild} stilName={design.stilName} />
      </div>

      <p className="mt-3 text-small leading-snug text-muted">
        KI-Visualisierung – so könnte es aussehen.
        {/* Ohne Grundriss (neue Wohnung, INN-27) endet der Hinweis hier */}
        {design.wohnung.grundriss && (
          <>
            {" "}
            <Link href={`/wohnung/${design.wohnung.id}#grundriss-titel`} className="underline underline-offset-2">
              Verbindliche Maße stehen im Grundriss.
            </Link>
          </>
        )}
      </p>

      <div className="mt-8 flex flex-col gap-3">
        <Link
          href={`/wohnung/${design.wohnung.id}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 border border-foreground px-5 text-body leading-none hover:bg-foreground hover:text-background"
        >
          Diese Wohnung ansehen
          <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
        </Link>
        {/* Mit Stil: Beratung zu diesem Stil (INN-24). Nach „Raum leeren“ bleibt die Beratung ohne Design. */}
        <Link
          href={design.stil === "leer" ? "/beratung" : `/beratung?design=${design.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-foreground px-5 text-body leading-none text-background"
        >
          {design.stil === "leer" ? "Beratung buchen" : "Beratung zu diesem Stil buchen"}
        </Link>
      </div>
    </main>
  );
}
