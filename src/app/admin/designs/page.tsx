import type { Metadata } from "next";
import DesignsVerwaltung from "@/components/verwaltung/DesignsVerwaltung";
import { pruefeAdmin } from "@/lib/admin";
import { ladeDesignUebersicht, ladeNutzung } from "@/lib/designs-verwaltung";

// /admin/designs (INN-29): alle KI-Bilder je Wohnung und Foto, ausblenden, fehlende Stile erzeugen, Zahlen der Nutzung.
// Ohne Anmeldung als Sofie geht es weiter zu /anmelden.
export const metadata: Metadata = {
  title: "Designs",
  robots: { index: false, follow: false },
};

export default async function DesignsSeite() {
  const supabase = await pruefeAdmin();
  const [wohnungen, nutzung] = await Promise.all([ladeDesignUebersicht(supabase), ladeNutzung(supabase)]);

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-12">
      <h1 className="titel-buendig text-title-mobile">Designs</h1>
      {wohnungen === null ? (
        <p className="mt-6 text-body leading-snug">
          Die Designs konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu.
        </p>
      ) : (
        <DesignsVerwaltung wohnungen={wohnungen} nutzung={nutzung} />
      )}
    </main>
  );
}
