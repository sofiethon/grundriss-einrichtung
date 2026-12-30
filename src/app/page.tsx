import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import ProjektKarte from "@/components/ProjektKarte";
import website from "@/data/website.json";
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
      {/* Aufmacher (INN-2, neuer Aufbau): Interior-Bild im Hintergrund, Headline, Slogan und Knopf darauf.
          Sobald er oben verschwunden ist, bleibt der Kopf-Balken fixiert (FixierterKopf). */}
      <div
        id="kopf-fixieren-ab"
        className="relative isolate flex min-h-[32rem] w-full flex-col justify-end overflow-hidden bg-foreground px-5 py-8 text-background sm:min-h-[36rem] sm:justify-center sm:px-12"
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
        <h1 lang="en" className="mt-5 -ml-[0.04em] font-display text-title font-medium sm:text-heading">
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
        {/* Knopf zu den Referenzen (INN-62) – springt auf derselben Seite nach unten */}
        <a
          href="#referenzen"
          className="mt-8 inline-flex h-12 items-center gap-3 self-start bg-accent px-6 text-body leading-none whitespace-nowrap text-background hover:opacity-90"
        >
          Zu den Projekten
          <ArrowDown size={18} strokeWidth={1.25} />
        </a>
      </div>

      <section id="dienstleistungen" aria-labelledby="dienstleistungen-titel" className="mt-24 scroll-mt-24 sm:mt-32">
        <h2 id="dienstleistungen-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Dienstleistungen
        </h2>
        {/* Am Handy untereinander, ab Tablet-Breite als Raster 2 × 2 */}
        <ul className="mt-6 grid sm:grid-cols-2 sm:gap-x-10">
          {website.dienstleistungen.map((d) => (
            <li key={d.name} className="border-t border-line py-5">
              <h3 className="text-body">{d.name}</h3>
              <p className="mt-2 text-body leading-snug text-muted">{d.satz}</p>
            </li>
          ))}
        </ul>

        {/* Zur Beratung (INN-3) – gleicher Knopf wie „Zu den Projekten“.
            Die Abschlusslinie des Abschnitts liegt unter dem Knopf (20 px Luft wie bei den Referenzen). */}
        <div className="border-b border-line pt-3 pb-5">
          <Link
            href="/beratung"
            className="inline-flex h-11 items-center gap-2 bg-accent text-background px-4 text-body leading-none whitespace-nowrap hover:opacity-90"
          >
            Beratung buchen
            <ArrowRight size={18} strokeWidth={1.25} />
          </Link>
        </div>
      </section>

      <section id="referenzen" aria-labelledby="referenzen-titel" className="mt-16 scroll-mt-24">
        <h2 id="referenzen-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Referenzen
        </h2>
        {/* Jede veröffentlichte Wohnung als Karte (INN-62); Linie unten wie nach den Dienstleistungen */}
        {projekte === "fehler" ? (
          <p className="mt-6 border-b border-line pb-5 text-body leading-snug text-muted">
            Die Projekte lassen sich gerade nicht laden. Bitte versuchen Sie es später noch einmal.
          </p>
        ) : projekte.length === 0 ? (
          <div className="mt-6 border-b border-line pb-5">
            <p className="text-body leading-snug text-muted">Hier stehen bald meine ersten Projekte.</p>
            <Link
              href="/beratung"
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-body underline underline-offset-4 hover:no-underline"
            >
              Beratung buchen
              <ArrowRight size={18} strokeWidth={1.25} />
            </Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-6 border-b border-line pb-5 sm:grid-cols-3">
            {projekte.map((p) => (
              <li key={p.slug}>
                <ProjektKarte projekt={p} />
              </li>
            ))}
          </ul>
        )}

        <p className="mt-5 text-body leading-snug text-muted">
          Ihre eigene Wohnung neu einrichten: Öffnen Sie den Link auf meiner Visitenkarte.
        </p>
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
