import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ChevronDown } from "lucide-react";
import website from "@/data/website.json";
import { PORTFOLIOS } from "@/lib/portfolios";
import { ladeProjekte } from "@/lib/wohnung-daten";

export const metadata: Metadata = {
  title: website.angebot,
};

// Meine Website: Aufbau wie Figma „Main“ (Bild, Menü, Headline), darunter Dienstleistungen,
// Referenzen (meine veröffentlichten Wohnungen, INN-62) und „Über mich“ wie Figma „Main-About“.
export default async function Home() {
  const projekte = await ladeProjekte();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      {/* Aufmacher (INN-2, neuer Aufbau): Interior-Bild im Hintergrund, Headline und Slogan darauf, der Knopf darunter.
          Sobald er oben verschwunden ist, bleibt der Kopf-Balken fixiert (FixierterKopf). */}
      <div
        id="kopf-fixieren-ab"
        className="relative isolate flex min-h-[28rem] w-full flex-col justify-end overflow-hidden bg-foreground px-5 py-8 text-background sm:min-h-[36rem] sm:justify-center sm:px-12"
      >
        <Image
          src="/website/interior-kamin.jpg"
          alt=""
          fill
          preload
          sizes="(min-width: 1024px) 992px, (min-width: 640px) 1100px, 920px"
          className="-z-20 object-cover"
        />
        {/* Abdunkelung, damit die helle Schrift lesbar bleibt: am Handy von unten, sonst von links */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-foreground/85 via-foreground/55 to-foreground/15 sm:bg-linear-to-r"
        />
        <p className="text-small tracking-[0.2em] uppercase">{website.angebot}</p>
        <h1 lang="en" className="mt-5 -ml-[0.04em] font-display text-aufmacher-mobile sm:text-aufmacher">
          {website.headline.map((zeile) => (
            // Leerzeichen am Zeilenende: unsichtbar, aber Screenreader lesen „SoTho Interiors“ getrennt
            <span key={zeile} className="block">
              {zeile}{" "}
            </span>
          ))}
        </h1>
        <p lang="en" className="mt-6 max-w-md text-lead leading-tight">
          {website.slogan}
        </p>
      </div>
      {/* Knopf zu den Referenzen (INN-62) – springt auf derselben Seite nach unten */}
      <a
        href="#referenzen"
        className="mt-4 inline-flex h-12 items-center gap-3 bg-accent px-6 text-body leading-none whitespace-nowrap text-background hover:opacity-90"
      >
        Zu den Projekten
        <ArrowDown size={18} strokeWidth={1.25} />
      </a>

      <section id="dienstleistungen" aria-labelledby="dienstleistungen-titel" className="mt-24 scroll-mt-24 sm:mt-32">
        <h2 id="dienstleistungen-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Dienstleistungen
        </h2>
        {/* Zwei Hauptleistungen untereinander, jede zum Aufklappen (<details> kommt ohne JavaScript aus).
            Im aufgeklappten Teil: Beschreibung, Bestandteile und der Knopf zur Beratung (INN-3). */}
        <ul className="mt-6 border-b border-line">
          {website.dienstleistungen.map((d) => (
            <li key={d.name} className="border-t border-line">
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
                  <h3 className="text-lead leading-tight">{d.name}</h3>
                  <ChevronDown aria-hidden="true" size={24} strokeWidth={1.25} className="shrink-0 group-open:rotate-180" />
                </summary>
                <div className="max-w-xl pb-5">
                  <p className="text-body leading-snug text-muted">{d.satz}</p>
                  {d.hinweis && <p className="mt-2 text-body leading-snug">{d.hinweis}</p>}
                  <ul className="mt-4">
                    {d.leistungen.map((l) => (
                      <li key={l.name} className="border-t border-line py-4">
                        <h4 className="text-body">{l.name}</h4>
                        <p className="mt-1 text-body leading-snug text-muted">{l.satz}</p>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/beratung"
                    className="mt-2 inline-flex h-11 items-center gap-2 bg-accent text-background px-4 text-body leading-none whitespace-nowrap hover:opacity-90"
                  >
                    Beratung buchen
                    <ArrowRight size={18} strokeWidth={1.25} />
                  </Link>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section id="referenzen" aria-labelledby="referenzen-titel" className="mt-16 scroll-mt-24">
        <h2 id="referenzen-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Referenzen
        </h2>
        {/* Zwei Portfolios als Kacheln, jedes führt auf eine eigene Seite. Vorschaubild: erste Wohnung darin. */}
        <ul className="mt-6 grid gap-6 border-b border-line pb-5 sm:grid-cols-2">
          {PORTFOLIOS.map((portfolio) => {
            const foto =
              projekte === "fehler" ? null : projekte.find((p) => p.inseriert === portfolio.inseriert && p.foto)?.foto;
            return (
              <li key={portfolio.slug}>
                <article>
                  <Link href={`/referenzen/${portfolio.slug}`} className="group block">
                    <div className="relative aspect-[3/2] overflow-hidden bg-surface">
                      {foto && (
                        <Image src={foto} alt="" fill sizes="(min-width: 640px) 480px, 100vw" className="object-cover" />
                      )}
                    </div>
                    <h3 className="mt-3 flex items-center gap-2 text-lead leading-tight group-hover:underline group-hover:underline-offset-4">
                      {portfolio.titel}
                      <ArrowRight aria-hidden="true" size={20} strokeWidth={1.25} className="shrink-0" />
                    </h3>
                    <p className="mt-2 text-body leading-snug text-muted">{portfolio.satz}</p>
                  </Link>
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="ueber-mich" aria-labelledby="ueber-mich-titel" className="mt-16 scroll-mt-24">
        <h2 id="ueber-mich-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Über Mich
        </h2>
        <div className="mt-8 grid gap-10 sm:grid-cols-[1fr_minmax(0,20rem)]">
          <div className="max-w-xl">
            {website.ueberMich.abschnitte.map((a) => (
              <div key={a.titel} className="mb-8">
                {/* Gleiche Größe und Farbe wie die Namen der Dienstleistungen */}
                <h3 className="text-body text-foreground">{a.titel}</h3>
                {a.absaetze.map((text) => (
                  <p key={text} className="mt-3 text-body leading-snug text-muted">
                    {text}
                  </p>
                ))}
              </div>
            ))}
          </div>
          {/* Ab Tablet-Breite bleibt das Porträt beim Scrollen stehen, der Text links läuft weiter.
              Fester Abstand zum Kopf-Balken: 80 px Balken + 36 px Luft = 116 px vom oberen Rand. */}
          <div className="sm:sticky sm:top-29 sm:self-start">
            <figure className="w-full">
              <div className="relative aspect-[342/429] overflow-hidden bg-surface">
                <Image
                  src={website.ueberMich.portrait}
                  alt={website.ueberMich.name}
                  fill
                  sizes="(min-width: 640px) 320px, 100vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2 text-small text-muted">
                {website.ueberMich.name}, {website.ueberMich.rolle}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>
    </main>
  );
}
