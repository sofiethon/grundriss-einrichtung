import type { Metadata } from "next";
import EigenerGrundriss from "@/components/EigenerGrundriss";

export const metadata: Metadata = {
  title: "Eigenen Grundriss ansehen",
};

// /eigener-grundriss (INN-13): Käufer*innen laden ein Bild ihres Grundrisses, zeichnen die Wände nach
// und sehen die Wohnung als einfaches 3D-Modell. Nichts wird gespeichert – das Bild bleibt im Browser.
export default function EigenerGrundrissSeite() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6 pb-10">
      <h1 className="titel-buendig text-title-mobile">Eigener Grundriss</h1>
      <p className="mt-3 text-base leading-snug text-muted">
        Laden Sie ein Bild Ihres Grundrisses, zeichnen Sie die Wände nach und sehen Sie Ihre Wohnung in 3D. Das Bild
        bleibt auf Ihrem Gerät.
      </p>
      <EigenerGrundriss />
    </main>
  );
}
