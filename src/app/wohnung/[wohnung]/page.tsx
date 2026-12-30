import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import FotoReihe from "@/components/FotoReihe";
import WohnungAnsicht from "@/components/WohnungAnsicht";
import { WohnungMelden } from "@/lib/aktuelle-wohnung";
import { flaeche } from "@/lib/wohnung";
import { ladeWohnung } from "@/lib/wohnung-daten";
import { hatModell3D } from "@/lib/wohnung-3d";

// Die Wohnungsseite wird aus der Adresse gebaut: /wohnung/top-7 (INN-20).
// Seit INN-26 kommt die Wohnung bei jedem Aufruf aus der Datenbank – nur veröffentlichte.
// Unbekannt oder nicht veröffentlicht: „Diese Wohnung gibt es hier nicht.“ (not-found.tsx).

export async function generateMetadata(props: PageProps<"/wohnung/[wohnung]">): Promise<Metadata> {
  const { wohnung: slug } = await props.params;
  const wohnung = await ladeWohnung(slug);
  if (wohnung === "fehler") return { title: "Wohnung nicht erreichbar" };
  return { title: wohnung ? wohnung.titel : "Wohnung nicht gefunden" };
}

export default async function WohnungSeite(props: PageProps<"/wohnung/[wohnung]">) {
  const { wohnung: slug } = await props.params;
  const wohnung = await ladeWohnung(slug);
  if (wohnung === "fehler") return <NichtErreichbar />;
  if (!wohnung) notFound();

  // Am Handy eine Spalte. Ab Tablet-Breite links die Fotos (bleiben stehen), rechts „Wohnungsdaten“ und „Grundriss“
  // als je ein bildschirmhoher, mittiger Abschnitt, auf dem das Scrollen einrastet (.einrasten in globals.css).
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-4 pb-6 md:max-w-5xl md:py-0">
      <WohnungMelden slug={wohnung.id} titel={wohnung.titel} />
      {/* Der Titel steht sichtbar im Kopf neben dem Logo; hier nur für Screenreader */}
      <h1 className="sr-only">Wohnung {wohnung.titel}</h1>

      {/* 5rem = Höhe des Kopfs, der oben stehen bleibt: Die Abschnitte füllen den Platz darunter */}
      <div className={`md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-x-10 einrasten`}>
        <div className="md:sticky md:top-20 md:flex md:h-[calc(100svh-5rem)] md:flex-col md:justify-center md:self-start">
          <FotoReihe wohnungId={wohnung.id} fotos={wohnung.fotos} beispiel={wohnung.beispiel} mitRedesign={wohnung.inseriert} />
        </div>

        <div className="min-w-0">
          {/* Eckdaten als ruhige Liste mit Trennlinien */}
          {/* Oberkante wie beim Foto: Es ist mittig und so hoch wie min(105 % dieser Spalte, 100svh - 22rem) –
              105 % = 1.4 (Spaltenverhältnis) × 3/4 (Fotoformat), 22rem wie in FotoReihe */}
          <section
            aria-labelledby="eckdaten-titel"
            className="mt-8 md:mt-0 md:min-h-[calc(100svh-5rem)] md:snap-start md:pt-[calc((100svh-5rem-min(105%,100svh-22rem))/2)]"
          >
            {/* -3px: Luft über den Buchstaben, damit die Schrift selbst mit dem Foto abschließt */}
            <h2 id="eckdaten-titel" className="mb-4 text-subtitle-mobile md:-mt-[3px]">
              Wohnungsdaten
            </h2>
            <ul className="border-b border-line text-body">
              <li className="flex justify-between gap-4 border-t border-line py-3">
                <span>{wohnung.zimmer} Zimmer</span>
                <span>{flaeche(wohnung.flaeche_m2)}</span>
              </li>
              {wohnung.adresse && <li className="border-t border-line py-3 leading-snug">{wohnung.adresse}</li>}
            </ul>
            {wohnung.raeume.length > 0 && (
              <ul aria-label="Räume" className="mt-6 border-b border-line text-body">
                {wohnung.raeume.map((raum) => (
                  <li key={raum.name} className="flex justify-between gap-4 border-t border-line py-3">
                    <span>{raum.name}</span>
                    {raum.flaeche_m2 !== null && <span className="text-muted">{flaeche(raum.flaeche_m2)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {wohnung.grundriss && (
            <section
              aria-labelledby="grundriss-titel"
              className="mt-10 md:mt-0 md:min-h-[calc(100svh-5rem)] md:snap-start md:pt-[calc((100svh-5rem-min(105%,100svh-22rem))/2)]"
            >
              <h2 id="grundriss-titel" className="mb-4 text-subtitle-mobile md:-mt-[3px]">
                Grundriss mit Maßen
              </h2>
              <WohnungAnsicht wohnung={wohnung} mit3D={hatModell3D(wohnung.id)} />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

// Datenbank nicht erreichbar: ein Satz statt einer weißen Seite (festgelegt 12.12.)
function NichtErreichbar() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="text-subtitle-mobile leading-snug">
        Die Wohnung kann gerade nicht geladen werden. Bitte versuchen Sie es gleich noch einmal.
      </h1>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center gap-2 bg-accent text-background px-4 text-body leading-none whitespace-nowrap hover:opacity-90"
      >
        Zur Website
        <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
      </Link>
    </main>
  );
}
