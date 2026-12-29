import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { pruefeAdmin } from "@/lib/admin";
import { SLUG_MUSTER } from "@/lib/slug";

// /admin/wohnungen/[wohnung]/fertig (INN-27): Bestätigung nach „Veröffentlichen → Speichern“ –
// alles erledigt und gespeichert, weiter zu „Wohnungen“ oder zur öffentlichen Seite.
export const metadata: Metadata = {
  title: "Gespeichert",
  robots: { index: false, follow: false },
};

export default async function FertigSeite(props: PageProps<"/admin/wohnungen/[wohnung]/fertig">) {
  const supabase = await pruefeAdmin();
  const { wohnung: slug } = await props.params;
  if (!SLUG_MUSTER.test(slug)) notFound();

  const { data: w } = await supabase
    .from("wohnungen")
    .select("slug, titel, veroeffentlicht")
    .eq("slug", slug)
    .maybeSingle<{ slug: string; titel: string; veroeffentlicht: boolean }>();
  if (!w) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-10 pb-12">
      <span className="flex size-14 items-center justify-center rounded-full bg-foreground text-background">
        <Check aria-hidden="true" size={28} strokeWidth={1.5} />
      </span>
      <h1 className="titel-buendig mt-6 text-title-mobile">Fertig.</h1>
      <p className="mt-4 text-body leading-snug">
        {w.veroeffentlicht
          ? `${w.titel} ist gespeichert und veröffentlicht. Alle mit dem Link sehen die Wohnung jetzt.`
          : `${w.titel} ist als Entwurf gespeichert. Nur Sie sehen die Wohnung.`}
      </p>

      <div className="mt-10 flex flex-col gap-3">
        <Link
          href="/admin/wohnungen"
          className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-body text-background"
        >
          <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.5} />
          Zurück zu Wohnungen
        </Link>
        {w.veroeffentlicht && (
          <Link
            href={`/wohnung/${w.slug}`}
            className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-surface px-6 text-body"
          >
            Öffentliche Seite ansehen
            <ArrowUpRight aria-hidden="true" size={18} strokeWidth={1.5} />
          </Link>
        )}
        <Link
          href={`/admin/wohnungen/${w.slug}`}
          className="flex min-h-11 items-center justify-center text-sm text-muted underline underline-offset-2"
        >
          Weiter bearbeiten
        </Link>
      </div>
    </main>
  );
}
