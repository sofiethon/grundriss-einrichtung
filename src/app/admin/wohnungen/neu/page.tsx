import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import EckdatenFormular from "@/components/verwaltung/EckdatenFormular";
import { pruefeAdmin } from "@/lib/admin";

// /admin/wohnungen/neu (INN-27): erst die Eckdaten. Nach dem Speichern geht es weiter mit Räumen, Fotos und Veröffentlichen.
export const metadata: Metadata = {
  title: "Neue Wohnung",
  robots: { index: false, follow: false },
};

export default async function NeueWohnungSeite() {
  await pruefeAdmin();
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-12">
      <Link href="/admin/wohnungen" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-foreground">
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.25} />
        Alle Wohnungen
      </Link>
      <h1 className="titel-buendig mt-2 text-title-mobile">Neue Wohnung</h1>
      <section aria-labelledby="eckdaten" className="mt-6">
        <h2 id="eckdaten" className="mb-4 text-subtitle-mobile">
          Eckdaten
        </h2>
        <EckdatenFormular slug={null} start={{ titel: "", adresse: "", zimmer: "", flaeche_m2: "" }} />
      </section>
    </main>
  );
}
