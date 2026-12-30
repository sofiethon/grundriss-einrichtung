import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ProjektKarte from "@/components/ProjektKarte";
import { PORTFOLIOS } from "@/lib/portfolios";
import { ladeProjekte } from "@/lib/wohnung-daten";

// /referenzen/aktuell und /referenzen/projekte: je ein Portfolio auf eigener Seite.

type Props = PageProps<"/referenzen/[portfolio]">;

async function finde(props: Props) {
  const { portfolio } = await props.params;
  return PORTFOLIOS.find((p) => p.slug === portfolio);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const portfolio = await finde(props);
  return { title: portfolio?.titel ?? "Seite nicht gefunden" };
}

export default async function PortfolioSeite(props: Props) {
  const portfolio = await finde(props);
  if (!portfolio) notFound();
  const alle = await ladeProjekte();
  const projekte = alle === "fehler" ? [] : alle.filter((p) => p.inseriert === portfolio.inseriert);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-12">
      <Link href="/#referenzen" className="inline-flex min-h-11 items-center gap-2 text-body text-muted hover:text-foreground">
        <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.25} />
        Referenzen
      </Link>
      <h1 className="titel-buendig mt-4 text-title-mobile sm:text-subtitle">{portfolio.titel}</h1>
      <p className="mt-3 max-w-xl text-body leading-snug text-muted">{portfolio.satz}</p>

      {projekte.length === 0 ? (
        <div className="mt-6">
          <p className="text-body leading-snug">
            {alle === "fehler"
              ? "Die Wohnungen lassen sich gerade nicht laden. Bitte versuchen Sie es später noch einmal."
              : portfolio.leer}
          </p>
          <Link href="/beratung" className="mt-2 inline-flex min-h-11 items-center gap-2 text-body underline underline-offset-4">
            Beratung buchen
            <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-3">
          {projekte.map((p, i) => (
            <li key={p.slug}>
              <ProjektKarte projekt={p} erste={i === 0} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
