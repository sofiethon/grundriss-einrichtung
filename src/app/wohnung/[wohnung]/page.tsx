import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FotoReihe from "@/components/FotoReihe";
import WohnungAnsicht from "@/components/WohnungAnsicht";
import { findeWohnung, flaeche, wohnungIds } from "@/lib/wohnung";

// Die Wohnungsseite wird aus der Adresse gebaut: /wohnung/top-7 (INN-20).
// Alle bekannten Wohnungen werden beim Build fertig erzeugt; eine unbekannte zeigt „Nicht gefunden“.
export function generateStaticParams() {
  return wohnungIds.map((wohnung) => ({ wohnung }));
}

export async function generateMetadata(props: PageProps<"/wohnung/[wohnung]">): Promise<Metadata> {
  const { wohnung: id } = await props.params;
  const wohnung = findeWohnung(id);
  return { title: wohnung ? wohnung.titel : "Wohnung nicht gefunden" };
}

export default async function WohnungSeite(props: PageProps<"/wohnung/[wohnung]">) {
  const { wohnung: id } = await props.params;
  const wohnung = findeWohnung(id);
  if (!wohnung) notFound();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-6">
      {/* Der Titel steht sichtbar im Kopf neben dem Logo; hier nur für Screenreader */}
      <h1 className="sr-only">Wohnung {wohnung.titel}</h1>

      <FotoReihe wohnungId={wohnung.id} fotos={wohnung.fotos} beispiel={wohnung.beispiel} />

      {/* Eckdaten als ruhige Liste mit Trennlinien */}
      <section aria-labelledby="eckdaten-titel" className="mt-8">
        <h2 id="eckdaten-titel" className="sr-only">
          Eckdaten
        </h2>
        <ul className="border-b border-line text-body">
          <li className="flex justify-between gap-4 border-t border-line py-3">
            <span>{wohnung.zimmer} Zimmer</span>
            <span>{flaeche(wohnung.flaeche_m2)}</span>
          </li>
          <li className="border-t border-line py-3 leading-snug">{wohnung.adresse}</li>
        </ul>
        <ul aria-label="Räume" className="mt-6 border-b border-line text-body">
          {wohnung.raeume.map((raum) => (
            <li key={raum.name} className="flex justify-between gap-4 border-t border-line py-3">
              <span>{raum.name}</span>
              <span className="text-muted">{flaeche(raum.flaeche_m2)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="grundriss-titel" className="mt-10 flex flex-col">
        <h2 id="grundriss-titel" className="mb-4 text-subtitle-mobile">
          Grundriss mit Maßen
        </h2>
        <WohnungAnsicht wohnung={wohnung} />
      </section>
    </main>
  );
}
