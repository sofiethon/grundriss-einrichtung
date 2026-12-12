import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Redesign from "@/components/Redesign";
import { findeWohnung, istRedesignFoto, type Wohnung } from "@/lib/wohnung";

// Redesign-Seite (INN-21): /wohnung/top-7/redesign?foto=top-7-wohnzimmer
// Nur Fotos aus den eigenen Wohnungsdaten, die fürs Redesign taugen; sonst „Nicht gefunden“.

type Props = PageProps<"/wohnung/[wohnung]/redesign">;

async function finde(props: Props) {
  const { wohnung: id } = await props.params;
  const { foto: fotoId } = await props.searchParams;
  const wohnung = findeWohnung(id);
  const foto = wohnung?.fotos.find((f) => f.id === fotoId);
  return wohnung && foto && istRedesignFoto(foto) ? { wohnung, foto } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const treffer = await finde(props);
  return { title: treffer ? `${treffer.foto.raum} neu einrichten` : "Foto nicht gefunden" };
}

export default async function RedesignSeite(props: Props) {
  const treffer = await finde(props);
  if (!treffer) notFound();
  const { wohnung, foto } = treffer;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-8">
      <h1 className="text-subtitle-mobile">{foto.raum} neu einrichten</h1>
      <Redesign
        foto={{ id: foto.id, datei: foto.datei, raum: foto.raum }}
        grundrissLink={grundrissLink(wohnung)}
      />
    </main>
  );
}

function grundrissLink(wohnung: Wohnung) {
  return `/wohnung/${wohnung.id}#grundriss-titel`;
}
