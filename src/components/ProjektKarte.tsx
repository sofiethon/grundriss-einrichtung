import Image from "next/image";
import Link from "next/link";
import { flaeche } from "@/lib/wohnung";
import type { Projekt } from "@/lib/wohnung-daten";

// Eine Wohnung in einem der beiden Portfolios (INN-62): Vorschaufoto, Name, Eckdaten.
// Die ganze Karte führt zur Wohnungsseite mit Redesign, Grundriss und 3D.
// Gleicher Look wie die früheren Fotokarten: Rahmen 3 : 2, Text darunter.

export default function ProjektKarte({ projekt, erste }: { projekt: Projekt; erste?: boolean }) {
  // Der Name in der Datenbank enthält die Eckdaten schon („Top 12 · 3 Zimmer · 78 m²“) –
  // fett steht nur der Teil vor dem ersten Punkt, die Eckdaten darunter kommen aus Zimmern und Fläche.
  const name = projekt.titel.split(" · ")[0];
  const eckdaten = `${projekt.zimmer} Zimmer · ${flaeche(projekt.flaeche_m2)}`;

  return (
    <article>
      <Link href={`/wohnung/${projekt.slug}`} className="group block">
        {/* Fester Rahmen 3:2 mit Hintergrundfläche: Die Seite springt nicht, wenn das Foto spät lädt */}
        <div className="relative aspect-[3/2] overflow-hidden bg-surface">
          {projekt.foto && (
            <Image
              src={projekt.foto}
              alt=""
              fill
              preload={erste}
              sizes="(min-width: 640px) 320px, 100vw"
              className="object-cover"
            />
          )}
        </div>
        <h2 className="mt-3 text-body leading-snug group-hover:underline group-hover:underline-offset-4">
          {name}
        </h2>
        <p className="mt-1 text-body leading-snug text-muted">
          {eckdaten}
          {projekt.beispiel && " · Beispiel"}
        </p>
      </Link>
    </article>
  );
}
