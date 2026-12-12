import type { Metadata } from "next";
import WohnungAnsicht from "@/components/WohnungAnsicht";
import { wohnungTop7 } from "@/lib/wohnung";

export const metadata: Metadata = {
  title: wohnungTop7.titel,
};

export default function WohnungTop7() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-6">
      {/* Der Titel steht sichtbar im Kopf neben dem Logo; hier nur für Screenreader */}
      <h1 className="sr-only">Eingerichteter Grundriss: {wohnungTop7.titel}</h1>
      <WohnungAnsicht wohnung={wohnungTop7} />
    </main>
  );
}
