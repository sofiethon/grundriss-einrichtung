import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ReferenzPaar from "@/components/ReferenzPaar";
import website from "@/data/website.json";

export const metadata: Metadata = {
  title: website.angebot,
};

// Meine Website: Aufbau wie Figma „Main“ (Bild, Menü, Headline), darunter Dienstleistungen,
// Referenzen und „Über mich“ wie Figma „Main-About“.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-12">
      {/* Großes Interior-Bild aus Figma; festes Seitenverhältnis wie im Entwurf (392 × 286) */}
      {/* Sobald dieses Bild oben verschwunden ist, bleibt der Kopf-Balken fixiert (FixierterKopf) */}
      <div
        id="kopf-fixieren-ab"
        className="relative aspect-[392/286] w-full overflow-hidden bg-surface sm:aspect-[16/7]"
      >
        <Image
          src="/website/interior.jpg"
          alt=""
          fill
          preload
          sizes="(min-width: 1024px) 992px, 100vw"
          className="object-cover"
        />
      </div>

      {/* Abstände in Stufen: Headline + Untertitel als Block, deutlich Luft zu Knopf/Menü, noch mehr zu den Abschnitten */}
      <h1 className="mt-10 -ml-[0.04em] font-display text-subtitle font-medium sm:mt-14 sm:text-title">
        {/* Jede Zeile der Headline beginnt neu: „Leere Räume,“ / „virtuell eingerichtet.“ */}
        {website.headline.map((zeile) => (
          // Leerzeichen am Zeilenende: unsichtbar, aber Screenreader lesen „Räume, virtuell“ getrennt
          <span key={zeile} className="block">
            {zeile}{" "}
          </span>
        ))}
      </h1>
      <p className="mt-5 text-body leading-snug text-muted">{website.angebot}</p>

      {/* Knöpfe zum Grundriss – das Menü sitzt im Kopf-Balken */}
      <div className="mt-10 flex flex-wrap gap-3 sm:mt-12">
        <Link
          href="/wohnung/top-7"
          className="inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
        >
          Grundriss von Top 7 öffnen
          <ArrowRight size={18} strokeWidth={1.25} />
        </Link>
        {/* Eigenen Grundriss hochladen und in 3D ansehen (INN-13) */}
        <Link
          href="/eigener-grundriss"
          className="inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
        >
          Eigenen Grundriss ansehen
          <ArrowRight size={18} strokeWidth={1.25} />
        </Link>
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

        {/* Zur Beratung (INN-3) – gleicher Knopf wie „Grundriss von Top 7 öffnen“.
            Die Abschlusslinie des Abschnitts liegt unter dem Knopf (20 px Luft wie bei den Referenzen). */}
        <div className="border-b border-line pt-3 pb-5">
          <Link
            href="/beratung"
            className="inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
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
        {/* Linie unten wie nach den Dienstleistungen (20 px unter dem letzten Text) */}
        <ul className="mt-6 grid gap-6 border-b border-line pb-5 sm:grid-cols-3">
          {/* Bildpaare mit Regler (INN-31) zuerst, über die ganze Breite */}
          {website.referenzPaare.map((p) => (
            <li key={p.leer} className="sm:col-span-3">
              <ReferenzPaar titel={p.titel} leer={p.leer} eingerichtet={p.eingerichtet} />
            </li>
          ))}
          {/* Referenzen ohne Paar: Karte mit einem Foto wie bisher */}
          {website.referenzen.map((r) => (
            <li key={r.foto}>
              <article>
                {/* Fester Rahmen 3:2 mit Hintergrundfläche: Die Seite springt nicht, wenn das Foto spät lädt */}
                <div className="relative aspect-[3/2] overflow-hidden bg-surface">
                  <Image
                    src={r.foto}
                    alt=""
                    fill
                    sizes="(min-width: 640px) 320px, 100vw"
                    className="object-cover"
                  />
                </div>
                <h3 className="mt-3 text-body leading-snug">{r.text}</h3>
              </article>
            </li>
          ))}
        </ul>

        {/* Hinweis unter den Referenzen (INN-31); der Link zeigt eine Beispielwohnung */}
        <p className="mt-5 text-body leading-snug text-muted">
          Ihre eigene Wohnung neu einrichten: Öffnen Sie den Link auf meiner Visitenkarte.
        </p>
        <Link
          href="/wohnung/top-7"
          className="mt-2 inline-flex min-h-11 items-center gap-2 text-body underline underline-offset-4 hover:no-underline"
        >
          Beispiel ansehen: Top 7
          <ArrowRight size={18} strokeWidth={1.25} />
        </Link>
      </section>

      <section id="ueber-mich" aria-labelledby="ueber-mich-titel" className="mt-16 scroll-mt-24">
        <h2 id="ueber-mich-titel" className="titel-buendig text-title-mobile sm:text-subtitle">
          Über mich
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
