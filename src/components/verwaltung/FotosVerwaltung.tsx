"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { fotoLoeschen, fotosSpeichern } from "@/app/admin/wohnungen/actions";
import { FeldMeldung, Rueckmeldung } from "@/components/verwaltung/Feld";
import { verkleinern } from "@/lib/foto-verkleinern";
import { browserClient } from "@/lib/supabase/browser";
import { MELDUNG, RAUMTYPEN, redesignVorschlag, type FeldFehler, type Raumtyp } from "@/lib/wohnung-verwaltung";

// Abschnitt „Fotos“ (INN-27): Raster mit zwei Spalten. Neue Fotos verkleinert der Browser und lädt sie direkt in den
// Dateispeicher „wohnungen“ (nicht über Next). Raum, Zustand und Redesign speichert der Knopf „Speichern“ für alle Fotos.

export type GespeichertesFoto = {
  id: string;
  datei: string;
  raum: string;
  zustand: "leer" | "eingerichtet";
  redesign: boolean;
  raumtyp: Raumtyp | null;
  keep: string | null;
};

type Kachel = {
  schluessel: string;
  id: string;
  /** laedt = wird hochgeladen; fehler = Hochladen abgebrochen; ungueltig = keine lesbare Bilddatei */
  status: "laedt" | "fehler" | "ungueltig" | "bereit";
  datei: string | null;
  /** Nur bei neuen, noch nicht gespeicherten Fotos: Größe nach dem Verkleinern */
  neu: { breite: number; hoehe: number } | null;
  blob: Blob | null;
  raum: string;
  zustand: "" | "leer" | "eingerichtet";
  redesign: boolean;
  /** Hat Sofie „Redesign anbieten“ selbst umgestellt? Dann schlägt die Raumwahl nichts mehr vor. */
  redesignBeruehrt: boolean;
  raumtyp: "" | Raumtyp;
  keep: string;
  fehler: FeldFehler;
};

const BUCKET = "wohnungen";
const AKZEPTIERT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** Raumtyp aus dem Namen erraten – nur als Vorschlag, wenn noch keiner gewählt ist */
function raumtypVorschlag(raum: string): "" | Raumtyp {
  if (/wohn/i.test(raum)) return "living-room";
  if (/schlaf/i.test(raum)) return "bedroom";
  if (/ess/i.test(raum)) return "dining-area";
  return "";
}

function ausGespeichert(f: GespeichertesFoto): Kachel {
  return {
    schluessel: f.id,
    id: f.id,
    status: "bereit",
    datei: f.datei,
    neu: null,
    blob: null,
    raum: f.raum,
    zustand: f.zustand,
    redesign: f.redesign,
    redesignBeruehrt: true,
    raumtyp: f.raumtyp ?? "",
    keep: f.keep ?? "",
    fehler: {},
  };
}

export default function FotosVerwaltung({
  slug,
  raeume,
  fotos,
  naechsteNummer,
}: {
  slug: string;
  raeume: string[];
  fotos: GespeichertesFoto[];
  naechsteNummer: number;
}) {
  const [kacheln, setKacheln] = useState<Kachel[]>(() => fotos.map(ausGespeichert));
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichert, startSpeichern] = useTransition();
  const nummer = useRef(naechsteNummer);
  const dateiwahl = useRef<HTMLInputElement>(null);

  const aendern = (schluessel: string, neu: Partial<Kachel>) =>
    setKacheln((alle) => alle.map((k) => (k.schluessel === schluessel ? { ...k, ...neu } : k)));

  /** Lädt das verkleinerte Foto hoch. Ist der Name schon belegt (alte, nie gespeicherte Datei), nimmt es den nächsten. */
  async function hochladen(schluessel: string, blob: Blob, breite: number, hoehe: number) {
    const supabase = browserClient();
    for (let versuch = 0; versuch < 5; versuch++) {
      const id = `${slug}-${nummer.current++}`;
      aendern(schluessel, { id, status: "laedt" });
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(`${slug}/${id}.jpg`, blob, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
      if (!error) {
        const datei = supabase.storage.from(BUCKET).getPublicUrl(`${slug}/${id}.jpg`).data.publicUrl;
        aendern(schluessel, { status: "bereit", datei, neu: { breite, hoehe }, blob: null });
        return;
      }
      const belegt = /exist/i.test(error.message) || ("statusCode" in error && String(error.statusCode) === "409");
      if (!belegt) break;
    }
    aendern(schluessel, { status: "fehler", blob, neu: { breite, hoehe } });
  }

  async function dateienGewaehlt(dateien: FileList | null) {
    if (!dateien?.length) return;
    setMeldung(null);
    const neue = Array.from(dateien).map((datei) => ({ datei, schluessel: `neu-${crypto.randomUUID()}` }));
    setKacheln((alle) => [
      ...alle,
      ...neue.map(
        ({ schluessel }): Kachel => ({
          schluessel,
          id: "",
          status: "laedt",
          datei: null,
          neu: null,
          blob: null,
          raum: "",
          zustand: "",
          redesign: true,
          redesignBeruehrt: false,
          raumtyp: "",
          keep: "",
          fehler: {},
        }),
      ),
    ]);
    if (dateiwahl.current) dateiwahl.current.value = "";

    // Nacheinander, damit ein Handy nicht mehrere große Fotos gleichzeitig im Speicher hat
    for (const { datei, schluessel } of neue) {
      const klein = await verkleinern(datei);
      if (!klein) {
        aendern(schluessel, { status: "ungueltig" });
        continue;
      }
      await hochladen(schluessel, klein.blob, klein.breite, klein.hoehe);
    }
  }

  function verschieben(index: number, richtung: -1 | 1) {
    setKacheln((alle) => {
      const ziel = index + richtung;
      if (ziel < 0 || ziel >= alle.length) return alle;
      const neu = [...alle];
      [neu[index], neu[ziel]] = [neu[ziel], neu[index]];
      return neu;
    });
  }

  async function entfernen(k: Kachel) {
    if (k.status === "laedt") return;
    const gespeichert = k.status === "bereit" && !k.neu;
    if (!window.confirm("Foto wirklich löschen? Seine KI-Bilder werden mit gelöscht.")) return;

    if (gespeichert) {
      const { ok } = await fotoLoeschen(slug, k.id);
      if (!ok) {
        setMeldung(MELDUNG.fehler);
        return;
      }
    } else if (k.status === "bereit") {
      // Hochgeladen, aber noch nicht gespeichert: nur die Datei entfernen
      await browserClient().storage.from(BUCKET).remove([`${slug}/${k.id}.jpg`]);
    }
    setKacheln((alle) => alle.filter((x) => x.schluessel !== k.schluessel));
  }

  function speichern() {
    setMeldung(null);
    const bereit = kacheln.filter((k) => k.status === "bereit");
    startSpeichern(async () => {
      const antwort = await fotosSpeichern(
        slug,
        bereit.map((k) => ({
          id: k.id,
          raum: k.raum,
          zustand: k.zustand as "leer" | "eingerichtet",
          redesign: k.redesign,
          raumtyp: k.raumtyp || null,
          keep: k.keep,
          neu: k.neu,
        })),
      );
      const mitFehlern = Object.keys(antwort.fehler).length > 0;
      const gespeichert = !mitFehlern && antwort.meldung === MELDUNG.gespeichert;
      // Gespeicherte Fotos gelten ab jetzt nicht mehr als neu (Löschen nimmt dann auch die KI-Bilder mit)
      setKacheln((alle) =>
        alle.map((k) =>
          k.status === "bereit" ? { ...k, fehler: antwort.fehler[k.id] ?? {}, neu: gespeichert ? null : k.neu } : k,
        ),
      );
      setMeldung(mitFehlern ? "Nichts gespeichert. Bitte ergänzen Sie die markierten Angaben." : antwort.meldung);
    });
  }

  const laedtNoch = kacheln.some((k) => k.status === "laedt");

  return (
    <div>
      {raeume.length === 0 && (
        <p className="mb-4 text-body leading-snug">Legen Sie zuerst unter „Räume“ Räume an und speichern Sie sie.</p>
      )}

      {kacheln.length === 0 ? (
        <p className="text-body leading-snug">Noch keine Fotos. Tippen Sie auf „Fotos hinzufügen“.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6">
          {kacheln.map((k, i) => (
            <li key={k.schluessel}>
              <FotoKachel
                kachel={k}
                nr={i + 1}
                raeume={raeume}
                erstes={i === 0}
                letztes={i === kacheln.length - 1}
                onAendern={(neu) => aendern(k.schluessel, neu)}
                onHoch={() => verschieben(i, -1)}
                onRunter={() => verschieben(i, 1)}
                onEntfernen={() => entfernen(k)}
                onNochmal={() => k.blob && k.neu && hochladen(k.schluessel, k.blob, k.neu.breite, k.neu.hoehe)}
              />
            </li>
          ))}
        </ul>
      )}

      <label className="mt-6 flex min-h-14 cursor-pointer items-center justify-between rounded-full bg-surface pr-1.5 pl-6 text-body">
        Fotos hinzufügen
        <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background">
          <ImagePlus aria-hidden="true" size={20} strokeWidth={1.5} />
        </span>
        <input
          ref={dateiwahl}
          type="file"
          accept={AKZEPTIERT}
          multiple
          className="sr-only"
          onChange={(e) => dateienGewaehlt(e.target.files)}
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={speichern}
          disabled={speichert || laedtNoch}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {speichert ? "Wird gespeichert …" : "Speichern"}
        </button>
        {meldung === MELDUNG.gespeichert && <Rueckmeldung text={meldung} />}
      </div>
      {meldung && meldung !== MELDUNG.gespeichert && (
        <p role="alert" className="mt-3 text-sm leading-snug text-accent">
          {meldung}
        </p>
      )}
    </div>
  );
}

const AUSWAHL = "h-11 w-full rounded-full bg-surface px-4 text-sm";
const RUND = "flex size-11 items-center justify-center rounded-full text-muted hover:text-foreground disabled:opacity-30";

function FotoKachel({
  kachel: k,
  nr,
  raeume,
  erstes,
  letztes,
  onAendern,
  onHoch,
  onRunter,
  onEntfernen,
  onNochmal,
}: {
  kachel: Kachel;
  nr: number;
  raeume: string[];
  erstes: boolean;
  letztes: boolean;
  onAendern: (neu: Partial<Kachel>) => void;
  onHoch: () => void;
  onRunter: () => void;
  onEntfernen: () => void;
  onNochmal: () => void;
}) {
  const id = (feld: string) => `${k.schluessel}-${feld}`;
  const bereit = k.status === "bereit";

  function raumGewaehlt(raum: string) {
    onAendern({
      raum,
      ...(k.redesignBeruehrt ? {} : { redesign: redesignVorschlag(raum) }),
      ...(k.raumtyp ? {} : { raumtyp: raumtypVorschlag(raum) }),
    });
  }

  return (
    <article aria-label={`Foto ${nr}`}>
      <div className="relative aspect-[4/3] overflow-hidden bg-surface">
        {k.datei && bereit && (
          <Image src={k.datei} alt={k.raum || `Foto ${nr}`} fill sizes="(max-width: 448px) 50vw, 210px" className="object-cover" />
        )}
        {k.status === "laedt" && (
          <p role="status" className="absolute inset-0 flex items-center justify-center px-2 text-center text-sm">
            wird hochgeladen …
          </p>
        )}
        {k.status === "fehler" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center text-sm leading-snug">
            <p>{MELDUNG.hochladen}</p>
            <button type="button" onClick={onNochmal} className="min-h-11 underline underline-offset-2">
              Noch einmal versuchen.
            </button>
          </div>
        )}
        {k.status === "ungueltig" && (
          <p role="alert" className="absolute inset-0 flex items-center justify-center px-2 text-center text-sm leading-snug">
            {MELDUNG.dateityp}
          </p>
        )}
      </div>

      <div className="mt-1 flex items-center justify-between">
        <div className="flex">
          <button type="button" aria-label={`Foto ${nr} nach vorne`} disabled={erstes} onClick={onHoch} className={RUND}>
            <ArrowUp aria-hidden="true" size={18} strokeWidth={1.25} />
          </button>
          <button type="button" aria-label={`Foto ${nr} nach hinten`} disabled={letztes} onClick={onRunter} className={RUND}>
            <ArrowDown aria-hidden="true" size={18} strokeWidth={1.25} />
          </button>
        </div>
        <button
          type="button"
          aria-label={`Foto ${nr} löschen`}
          disabled={k.status === "laedt"}
          onClick={onEntfernen}
          className={RUND}
        >
          <Trash2 aria-hidden="true" size={18} strokeWidth={1.25} />
        </button>
      </div>

      {bereit && (
        <div className="space-y-3">
          <div>
            <label htmlFor={id("raum")} className="mb-1 block px-4 text-sm text-muted">
              Raum
            </label>
            <select
              id={id("raum")}
              value={k.raum}
              onChange={(e) => raumGewaehlt(e.target.value)}
              aria-invalid={k.fehler.raum ? true : undefined}
              className={AUSWAHL}
            >
              <option value="">Bitte wählen</option>
              {raeume.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              {/* Raum gelöscht oder umbenannt? Dann steht der alte Name noch zur Auswahl, bis ein anderer gewählt ist */}
              {k.raum && !raeume.includes(k.raum) && <option value={k.raum}>{k.raum}</option>}
            </select>
            <FeldMeldung text={k.fehler.raum} />
          </div>

          <fieldset aria-invalid={k.fehler.zustand ? true : undefined}>
            <legend className="mb-1 px-4 text-sm text-muted">Zustand</legend>
            <div className="flex flex-col">
              {(["leer", "eingerichtet"] as const).map((z) => (
                <label key={z} className="flex min-h-11 items-center gap-2 px-4 text-sm">
                  <input
                    type="radio"
                    name={id("zustand")}
                    value={z}
                    checked={k.zustand === z}
                    onChange={() => onAendern({ zustand: z })}
                    className="size-4 accent-foreground"
                  />
                  {z}
                </label>
              ))}
            </div>
            <FeldMeldung text={k.fehler.zustand} />
          </fieldset>

          <label className="flex min-h-11 items-center justify-between gap-2 px-4 text-sm">
            Redesign anbieten
            <input
              type="checkbox"
              role="switch"
              checked={k.redesign}
              onChange={(e) => onAendern({ redesign: e.target.checked, redesignBeruehrt: true })}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="relative h-6 w-10 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-foreground after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-background after:transition-transform peer-checked:after:translate-x-4"
            />
          </label>

          {k.redesign && (
            <>
              <div>
                <label htmlFor={id("raumtyp")} className="mb-1 block px-4 text-sm text-muted">
                  Raumtyp
                </label>
                <select
                  id={id("raumtyp")}
                  value={k.raumtyp}
                  onChange={(e) => onAendern({ raumtyp: e.target.value as Kachel["raumtyp"] })}
                  aria-invalid={k.fehler.redesign && !k.raumtyp ? true : undefined}
                  className={AUSWAHL}
                >
                  <option value="">Bitte wählen</option>
                  {RAUMTYPEN.map((t) => (
                    <option key={t.wert} value={t.wert}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={id("keep")} className="mb-1 block px-4 text-sm text-muted">
                  Feste Teile (englisch)
                </label>
                <textarea
                  id={id("keep")}
                  value={k.keep}
                  maxLength={400}
                  rows={4}
                  lang="en"
                  placeholder="the window, the radiator, the oak floor, the white walls"
                  onChange={(e) => onAendern({ keep: e.target.value })}
                  aria-invalid={k.fehler.redesign && !k.keep.trim() ? true : undefined}
                  className="w-full rounded-3xl bg-surface px-4 py-3 text-sm leading-snug placeholder:text-muted"
                />
              </div>
              <FeldMeldung text={k.fehler.redesign ?? k.fehler.keep} />
            </>
          )}
        </div>
      )}
    </article>
  );
}
