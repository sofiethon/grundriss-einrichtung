import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Redesign from "@/components/Redesign";
import { verbrauchHeute } from "@/lib/kostenbremse";
import { istStil, LEEREN, RAUM_NAMEN } from "@/lib/redesign";
import { vorratFuerFoto } from "@/lib/vorrat";
import { WohnungMelden } from "@/lib/aktuelle-wohnung";
import { istRedesignFoto } from "@/lib/wohnung";
import { findeWohnung } from "@/lib/wohnung-daten";

// Redesign-Bildschirm (INN-22): /wohnung/top-7/redesign?foto=top-7-wohnzimmer&stil=japandi
// Nur Fotos veröffentlichter Wohnungen aus der Datenbank (INN-26), die fürs Redesign taugen. Der Stil in der Adresse sorgt dafür,
// dass „Zurück“ und Neuladen dasselbe Bild zeigen.

type Props = PageProps<"/wohnung/[wohnung]/redesign">;

async function finde(props: Props) {
  const { wohnung: id } = await props.params;
  const { foto: fotoId, stil } = await props.searchParams;
  const wohnung = await findeWohnung(id);
  const foto = wohnung?.fotos.find((f) => f.id === fotoId);
  return { wohnung, foto: foto && istRedesignFoto(foto) ? foto : null, stil };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { foto } = await finde(props);
  return { title: foto ? `${RAUM_NAMEN[foto.raumtyp]} neu einrichten` : "Kein Redesign" };
}

export default async function RedesignSeite(props: Props) {
  const { wohnung, foto, stil } = await finde(props);
  if (!wohnung) notFound();

  if (!foto) {
    return (
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
        <WohnungMelden slug={wohnung.id} titel={wohnung.titel} />
        <h1 className="text-subtitle-mobile leading-snug">Für dieses Foto gibt es kein Redesign.</h1>
        <Link
          href={`/wohnung/${wohnung.id}`}
          className="mt-8 inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
        >
          Zur Wohnung
          <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
        </Link>
      </main>
    );
  }

  const [vorrat, zaehler] = await Promise.all([vorratFuerFoto(foto.id), verbrauchHeute(await headers())]);
  const eingerichtet = foto.zustand === "eingerichtet";
  // Stil aus der Adresse nur, wenn es ihn gibt und er zum Foto passt („Raum leeren“ nur bei eingerichteten Fotos)
  const startStil = istStil(stil) && (stil !== LEEREN || eingerichtet) ? stil : null;

  // Kleine Pillen zum Wechseln, wenn die Wohnung mehrere Fotos mit Redesign hat
  const raeume = wohnung.fotos.filter(istRedesignFoto).map((f) => ({ id: f.id, name: RAUM_NAMEN[f.raumtyp] }));

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-8">
      <WohnungMelden slug={wohnung.id} titel={wohnung.titel} />
      <h1 className="sr-only">{RAUM_NAMEN[foto.raumtyp]} neu einrichten</h1>
      <Redesign
        key={foto.id}
        wohnungId={wohnung.id}
        foto={{ id: foto.id, datei: foto.datei, raum: RAUM_NAMEN[foto.raumtyp], eingerichtet }}
        raeume={raeume.length > 1 ? raeume : []}
        vorrat={vorrat}
        startStil={startStil}
        zaehler={zaehler}
        mitGrundriss={!!wohnung.grundriss}
      />
    </main>
  );
}
