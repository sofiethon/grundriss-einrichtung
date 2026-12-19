"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import Vergleich from "@/components/Vergleich";
import { designAusblenden, designLoeschen, designZeigen, type AktionsErgebnis } from "@/app/admin/designs/actions";
import { stilName, type RedesignAntwort, type Stil } from "@/lib/redesign";
import type { DesignKarte, FotoReihe, Nutzung, WohnungGruppe } from "@/lib/designs-verwaltung";

// Designs prüfen (INN-29): je Wohnung und Foto alle KI-Bilder im Raster wie die Fotos in INN-27.
// Tippen öffnet die Großansicht mit dem Regler aus INN-22. Neue Bilder entstehen über POST /api/redesign –
// dort prüft der Server selbst, ob Sofie angemeldet ist (dann gilt nur die Tagesgrenze).

const KACHEL_GROESSE = "(max-width: 448px) 50vw, 208px";

const TEXT = {
  fehler: "Das hat gerade nicht geklappt. Bitte versuchen Sie es noch einmal.",
  laeuft: "Das Bild wird erzeugt … das dauert etwa 20 Sekunden.",
  pausiert: "Das Erzeugen neuer Bilder ist gerade ausgeschaltet.",
  // Die 5er-Grenze gilt für Sofie nicht – kommt sie trotzdem, ist die Anmeldung abgelaufen
  abgemeldet: "Ihre Anmeldung ist abgelaufen. Bitte laden Sie die Seite neu und melden Sie sich wieder an.",
  nichtGeklappt: "hat nicht geklappt",
} as const;

type Lauf = {
  /** Gerade in Arbeit: das wievielte von wie vielen */
  aktuell: number;
  gesamt: number;
  erzeugt: number;
  laeuft: boolean;
  /** Stile, die gerade entstehen oder gescheitert sind – sie stehen als leere Kachel in der Reihe */
  stile: Partial<Record<Stil, "laeuft" | "fehler">>;
  meldung: string | null;
};

type Offen = { fotoId: string; designId: string };

async function erzeugen(fotoId: string, stil: Stil): Promise<RedesignAntwort["status"]> {
  try {
    const antwort = await fetch("/api/redesign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ foto_id: fotoId, stil }),
    });
    const inhalt = (await antwort.json()) as RedesignAntwort;
    return inhalt.status;
  } catch {
    return "fehler";
  }
}

function grenzeText(grenze: number, erzeugt: number, gesamt: number) {
  return `Für heute ist die Grenze von ${grenze} Bildern erreicht. ${erzeugt} von ${gesamt} erzeugt.`;
}

export default function DesignsVerwaltung({
  wohnungen,
  nutzung,
}: {
  wohnungen: WohnungGruppe[];
  nutzung: Nutzung | null;
}) {
  const router = useRouter();
  const [laeufe, setLaeufe] = useState<Record<string, Lauf>>({});
  const [offen, setOffen] = useState<Offen | null>(null);
  const irgendeinLauf = Object.values(laeufe).some((l) => l.laeuft);

  const alleFotos = wohnungen.flatMap((w) => w.fotos);
  const offenesFoto = offen ? alleFotos.find((f) => f.id === offen.fotoId) : undefined;
  const offenesDesign = offen ? offenesFoto?.designs.find((d) => d.id === offen.designId) : undefined;

  function lauf(fotoId: string, aendern: (l: Lauf) => Lauf) {
    setLaeufe((alt) => ({ ...alt, [fotoId]: aendern(alt[fotoId]) }));
  }

  /** „Fehlende Stile erzeugen“: nacheinander, ein Fehler hält die übrigen nicht auf, die Tagesgrenze schon */
  async function fehlendeErzeugen(foto: FotoReihe) {
    const liste = [...foto.fehlend];
    const gesamt = liste.length;
    let erzeugt = 0;
    setLaeufe((alt) => ({
      ...alt,
      [foto.id]: { aktuell: 0, gesamt, erzeugt: 0, laeuft: true, stile: {}, meldung: null },
    }));

    for (const [i, stil] of liste.entries()) {
      lauf(foto.id, (l) => ({ ...l, aktuell: i + 1, stile: { ...l.stile, [stil]: "laeuft" } }));
      const status = await erzeugen(foto.id, stil);

      if (status === "neu" || status === "fertig") {
        erzeugt += 1;
        lauf(foto.id, (l) => {
          const stile = { ...l.stile };
          delete stile[stil];
          return { ...l, erzeugt, stile };
        });
        router.refresh();
        continue;
      }
      if (status === "limit_tag" || status === "limit_besucher" || status === "pausiert") {
        const meldung =
          status === "pausiert"
            ? `${TEXT.pausiert} ${erzeugt} von ${gesamt} erzeugt.`
            : status === "limit_besucher"
              ? `${TEXT.abgemeldet} ${erzeugt} von ${gesamt} erzeugt.`
              : grenzeText(nutzung?.grenzeTag ?? 30, erzeugt, gesamt);
        lauf(foto.id, (l) => {
          const stile = { ...l.stile };
          delete stile[stil];
          return { ...l, laeuft: false, stile, meldung };
        });
        router.refresh();
        return;
      }
      // fehler, zeit, abgelehnt: an diesem Stil „hat nicht geklappt“, weiter mit dem nächsten
      lauf(foto.id, (l) => ({ ...l, stile: { ...l.stile, [stil]: "fehler" } }));
    }
    lauf(foto.id, (l) => ({ ...l, laeuft: false, meldung: `${erzeugt} von ${gesamt} erzeugt.` }));
    router.refresh();
  }

  if (wohnungen.length === 0) {
    return (
      <p className="mt-6 text-body leading-snug">
        Noch keine Wohnungen.{" "}
        <Link href="/admin/wohnungen/neu" className="underline underline-offset-2">
          Legen Sie eine Wohnung an.
        </Link>
      </p>
    );
  }

  return (
    <>
      <Zahlen nutzung={nutzung} />

      <ul className="mt-8 flex flex-col gap-12">
        {wohnungen.map((w, wi) => (
          <li key={w.slug}>
            <article aria-labelledby={`wohnung-${w.slug}`}>
              <h2 id={`wohnung-${w.slug}`} className="text-subtitle-mobile leading-snug">
                {w.titel}
              </h2>
              {!w.veroeffentlicht && (
                <p className="mt-2 text-small leading-snug text-muted">
                  Entwurf – neue Bilder entstehen erst, wenn die Wohnung veröffentlicht ist.
                </p>
              )}
              {w.fotos.length === 0 ? (
                <p className="mt-4 text-body leading-snug">
                  Diese Wohnung hat noch kein Foto fürs Redesign.{" "}
                  <Link href={`/admin/wohnungen/${w.slug}`} className="underline underline-offset-2">
                    Fotos bearbeiten
                  </Link>
                </p>
              ) : (
                <ul className="mt-6 flex flex-col gap-10">
                  {w.fotos.map((f, i) => (
                    <li key={f.id}>
                      <FotoBereich
                        foto={f}
                        nr={i + 1}
                        erstes={wi === 0 && i === 0}
                        lauf={laeufe[f.id]}
                        gesperrt={irgendeinLauf}
                        onOeffnen={(d) => setOffen({ fotoId: f.id, designId: d.id })}
                        onFehlende={() => fehlendeErzeugen(f)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </li>
        ))}
      </ul>

      {offen && offenesFoto && (
        <Grossansicht
          key={offen.designId}
          foto={offenesFoto}
          design={offenesDesign}
          gesperrt={irgendeinLauf}
          onSchliessen={() => setOffen(null)}
          onNeu={(id) => setOffen({ fotoId: offenesFoto.id, designId: id })}
        />
      )}
    </>
  );
}

/** „Heute: 7 von 30 neuen Bildern · letzte 30 Tage: 112“ – die Zahl von heute wird rot, sobald die Grenze erreicht ist */
function Zahlen({ nutzung }: { nutzung: Nutzung | null }) {
  if (!nutzung) {
    return <p className="mt-4 text-body leading-snug text-muted">Die Zahlen der Nutzung sind gerade nicht abrufbar.</p>;
  }
  const voll = nutzung.heute >= nutzung.grenzeTag;
  return (
    <p className="mt-4 text-body leading-snug" aria-live="polite">
      <span className={voll ? "text-accent" : undefined}>
        Heute: {nutzung.heute} von {nutzung.grenzeTag} neuen Bildern
      </span>{" "}
      · letzte 30 Tage: {nutzung.dreissigTage}
    </p>
  );
}

function FotoBereich({
  foto,
  nr,
  erstes,
  lauf,
  gesperrt,
  onOeffnen,
  onFehlende,
}: {
  foto: FotoReihe;
  nr: number;
  /** Erstes Foto der Seite: Bilder sofort laden (erstes sichtbares Bild) */
  erstes: boolean;
  lauf: Lauf | undefined;
  gesperrt: boolean;
  onOeffnen: (d: DesignKarte) => void;
  onFehlende: () => void;
}) {
  // Stile, die gerade entstehen oder gescheitert sind und noch kein sichtbares Bild haben
  const offeneStile = Object.entries(lauf?.stile ?? {}).filter(
    ([stil]) => !foto.designs.some((d) => d.sichtbar && d.stil === stil && !d.wunsch),
  ) as [Stil, "laeuft" | "fehler"][];
  const sichtbare = foto.designs.filter((d) => d.sichtbar);
  const ausgeblendete = foto.designs.filter((d) => !d.sichtbar);

  return (
    <section aria-labelledby={`foto-${foto.id}`}>
      <div className="flex items-center gap-3">
        <div className="relative aspect-[3/2] w-16 shrink-0 overflow-hidden bg-surface">
          <Image src={foto.datei} alt="" fill sizes="64px" preload={erstes} className="object-cover" />
        </div>
        <h3 id={`foto-${foto.id}`} className="text-body leading-snug">
          {foto.raum} · Foto {nr}
        </h3>
      </div>

      {foto.designs.length === 0 && offeneStile.length === 0 ? (
        <p className="mt-4 text-body leading-snug text-muted">Noch keine Bilder zu diesem Foto.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6">
          {sichtbare.map((d, i) => (
            <li key={d.id}>
              <DesignKachel design={d} preload={erstes && i < 2} onOeffnen={() => onOeffnen(d)} />
            </li>
          ))}
          {offeneStile.map(([stil, zustand]) => (
            <li key={`offen-${stil}`}>
              <div className="flex aspect-[3/2] items-center justify-center bg-surface px-3 text-center text-small leading-snug text-muted">
                {zustand === "laeuft" ? "wird erzeugt …" : TEXT.nichtGeklappt}
              </div>
              <p className="mt-2 text-small leading-snug">{stilName(stil)}</p>
            </li>
          ))}
          {ausgeblendete.map((d) => (
            <li key={d.id}>
              <DesignKachel design={d} onOeffnen={() => onOeffnen(d)} />
            </li>
          ))}
        </ul>
      )}

      {foto.kannErzeugen && (foto.fehlend.length > 0 || lauf) && (
        <div className="mt-5">
          {foto.fehlend.length > 0 && (
            <button
              type="button"
              onClick={onFehlende}
              disabled={gesperrt}
              className="min-h-11 rounded-full bg-foreground px-6 text-body text-background disabled:opacity-60"
            >
              {lauf?.laeuft ? `${lauf.aktuell} von ${lauf.gesamt} …` : "Fehlende Stile erzeugen"}
            </button>
          )}
          <p className="mt-3 text-body leading-snug" aria-live="polite">
            {lauf?.meldung ?? (foto.fehlend.length === 0 ? "Alle 8 Stile haben ein Bild." : "")}
          </p>
        </div>
      )}
    </section>
  );
}

function DesignKachel({
  design,
  preload = false,
  onOeffnen,
}: {
  design: DesignKarte;
  preload?: boolean;
  onOeffnen: () => void;
}) {
  const [laeuft, starten] = useTransition();
  const [meldung, setMeldung] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        onClick={onOeffnen}
        aria-label={`${design.stilName}${design.sichtbar ? "" : ", ausgeblendet"} groß ansehen`}
        className="relative block aspect-[3/2] w-full overflow-hidden bg-surface"
      >
        <Image
          src={design.bild}
          alt=""
          fill
          sizes={KACHEL_GROESSE}
          preload={preload}
          className={`object-cover ${design.sichtbar ? "" : "opacity-40"}`}
        />
        {!design.sichtbar && (
          <span className="absolute top-2 left-2 bg-background px-2 py-1 text-small text-foreground">ausgeblendet</span>
        )}
      </button>
      <p className="mt-2 text-small leading-snug">{design.stilName}</p>
      {design.wunsch && <p className="mt-1 text-small leading-snug text-muted">„{design.wunsch}“</p>}
      {!design.sichtbar && (
        <>
          <button
            type="button"
            disabled={laeuft}
            onClick={() =>
              starten(async () => {
                const ergebnis = await designZeigen(design.id);
                setMeldung(ergebnis.ok ? null : ergebnis.meldung);
              })
            }
            className="mt-2 min-h-11 text-body underline underline-offset-2 disabled:opacity-60"
          >
            {laeuft ? "Einen Moment …" : "Wieder zeigen"}
          </button>
          {meldung && (
            <p role="alert" className="mt-1 text-small leading-snug">
              {meldung}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Grossansicht({
  foto,
  design,
  gesperrt,
  onSchliessen,
  onNeu,
}: {
  foto: FotoReihe;
  /** Fehlt kurz, solange die Seite ein gerade erzeugtes Bild noch nachlädt */
  design: DesignKarte | undefined;
  gesperrt: boolean;
  onSchliessen: () => void;
  onNeu: (id: string) => void;
}) {
  const router = useRouter();
  const [laeuft, starten] = useTransition();
  const [erzeugt, setErzeugt] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [loeschenFragen, setLoeschenFragen] = useState(false);
  const schliessen = useRef<HTMLButtonElement>(null);
  const beschaeftigt = laeuft || erzeugt;

  useEffect(() => {
    schliessen.current?.focus();
    const taste = (e: KeyboardEvent) => e.key === "Escape" && !beschaeftigt && onSchliessen();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [beschaeftigt, onSchliessen]);

  function ausfuehren(aktion: () => Promise<AktionsErgebnis>, danach?: () => void) {
    setMeldung(null);
    starten(async () => {
      const ergebnis = await aktion();
      if (!ergebnis.ok) setMeldung(ergebnis.meldung);
      else danach?.();
    });
  }

  /** „Neu erzeugen“: blendet das Bild aus und erzeugt sofort ein neues im selben Stil */
  async function neuErzeugen(d: DesignKarte) {
    setMeldung(null);
    setErzeugt(true);
    const aus = await designAusblenden(d.id);
    if (!aus.ok) {
      setErzeugt(false);
      setMeldung(aus.meldung);
      return;
    }
    try {
      const antwort = await fetch("/api/redesign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foto_id: foto.id, stil: d.stil }),
      });
      const inhalt = (await antwort.json()) as RedesignAntwort;
      router.refresh();
      if (inhalt.status === "neu" || inhalt.status === "fertig") {
        onNeu(inhalt.id);
        return;
      }
      setMeldung(
        inhalt.status === "limit_besucher"
          ? `${TEXT.abgemeldet} Das alte Bild ist ausgeblendet; Sie können es wieder zeigen.`
          : inhalt.status === "limit_tag"
          ? "Für heute ist die Grenze erreicht. Das alte Bild ist ausgeblendet; Sie können es wieder zeigen."
          : inhalt.status === "pausiert"
            ? `${TEXT.pausiert} Das alte Bild ist ausgeblendet; Sie können es wieder zeigen.`
            : "Das neue Bild hat nicht geklappt. Das alte ist ausgeblendet; Sie können es wieder zeigen.",
      );
    } catch {
      router.refresh();
      setMeldung("Das neue Bild hat nicht geklappt. Das alte ist ausgeblendet; Sie können es wieder zeigen.");
    } finally {
      setErzeugt(false);
    }
  }

  const titel = design ? `${foto.raum} · ${design.stilName}` : foto.raum;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="grossansicht-titel"
      className="fixed inset-0 z-50 overflow-y-auto bg-background"
    >
      <div className="mx-auto w-full max-w-md px-4 pt-4 pb-10">
        <div className="flex items-center justify-between gap-3">
          <h2 id="grossansicht-titel" className="min-w-0 truncate text-subtitle-mobile leading-snug">
            {titel}
          </h2>
          <button
            ref={schliessen}
            type="button"
            onClick={onSchliessen}
            disabled={beschaeftigt}
            aria-label="Großansicht schließen"
            className="flex size-11 shrink-0 items-center justify-center disabled:opacity-60"
          >
            <X aria-hidden="true" size={24} strokeWidth={1.25} />
          </button>
        </div>

        {design ? (
          <>
            <div className={`relative mt-4 aspect-[3/2] overflow-hidden bg-surface ${design.sichtbar ? "" : "opacity-60"}`}>
              <Vergleich foto={foto.datei} raum={foto.raum} kiBild={design.bild} stilName={design.stilName} />
            </div>
            <p className="mt-3 text-small leading-snug text-muted">
              {design.sichtbar ? "Sichtbar auf der Website." : "Ausgeblendet – niemand sieht dieses Bild auf der Website."}
            </p>

            {erzeugt ? (
              <p className="mt-6 text-body leading-snug" aria-live="polite">
                {TEXT.laeuft}
              </p>
            ) : design.sichtbar ? (
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  disabled={beschaeftigt}
                  onClick={() => ausfuehren(() => designAusblenden(design.id), onSchliessen)}
                  className="min-h-11 border border-foreground px-5 text-body hover:bg-foreground hover:text-background disabled:opacity-60"
                >
                  {laeuft ? "Einen Moment …" : "Ausblenden"}
                </button>
                {foto.kannErzeugen && !design.wunsch && (
                  <button
                    type="button"
                    disabled={beschaeftigt || gesperrt}
                    onClick={() => neuErzeugen(design)}
                    className="min-h-11 rounded-full bg-foreground px-5 text-body text-background disabled:opacity-60"
                  >
                    Neu erzeugen
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  disabled={beschaeftigt}
                  onClick={() => ausfuehren(() => designZeigen(design.id))}
                  className="min-h-11 rounded-full bg-foreground px-5 text-body text-background disabled:opacity-60"
                >
                  {laeuft && !loeschenFragen ? "Einen Moment …" : "Wieder zeigen"}
                </button>
                {loeschenFragen ? (
                  <div className="flex flex-col gap-3 border border-line p-4">
                    <p className="text-body leading-snug">Das Bild wird für immer gelöscht. Wirklich löschen?</p>
                    <button
                      type="button"
                      disabled={beschaeftigt}
                      onClick={() => ausfuehren(() => designLoeschen(design.id), onSchliessen)}
                      className="min-h-11 border border-foreground px-5 text-body hover:bg-foreground hover:text-background disabled:opacity-60"
                    >
                      {laeuft ? "Wird gelöscht …" : "Ja, endgültig löschen"}
                    </button>
                    <button
                      type="button"
                      disabled={beschaeftigt}
                      onClick={() => setLoeschenFragen(false)}
                      className="min-h-11 text-body underline underline-offset-2"
                    >
                      Abbrechen
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={beschaeftigt}
                    onClick={() => setLoeschenFragen(true)}
                    className="min-h-11 border border-foreground px-5 text-body hover:bg-foreground hover:text-background disabled:opacity-60"
                  >
                    Endgültig löschen
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="mt-6 text-body leading-snug" aria-live="polite">
            Das neue Bild wird geladen …
          </p>
        )}

        {meldung && (
          <p role="alert" className="mt-4 text-body leading-snug">
            {meldung}
          </p>
        )}
      </div>
    </div>
  );
}
