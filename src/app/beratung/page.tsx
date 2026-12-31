import type { Metadata } from "next";
import BeratungsFormular from "@/components/BeratungsFormular";
import type { DesignKarte } from "@/lib/beratung";
import { designFuerBeratung, wohnungName } from "@/lib/design";
import { freieTermine } from "@/lib/freie-termine";

export const metadata: Metadata = {
  title: "Beratung buchen",
};

// /beratung – Formular aus INN-3. Mit ?design=[id] (INN-24) steht darüber eine Karte mit dem Design.
// Erfundene, ausgeblendete oder „Raum leeren“-Designs: Formular ohne Karte, Anfrage ohne Design.
export default async function Beratung(props: PageProps<"/beratung">) {
  const { design: designId } = await props.searchParams;
  const design = typeof designId === "string" ? await designFuerBeratung(designId) : null;
  const termine = await freieTermine();
  const karte: DesignKarte | null = design && {
    id: design.id,
    bild: design.bild,
    raum: design.raum,
    stilName: design.stilName,
    wohnungName: wohnungName(design.wohnung),
    wohnungId: design.wohnung.id,
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-6 pb-10">
      <h1 className="titel-buendig text-title-mobile">Beratung buchen</h1>
      {/* key: Beim Wechsel zu „Ohne Design anfragen“ beginnt das Formular frisch */}
      <BeratungsFormular key={karte?.id ?? "ohne-design"} design={karte} termine={termine} />
    </main>
  );
}
