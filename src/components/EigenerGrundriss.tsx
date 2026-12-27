"use client";

import Image from "next/image";
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowLeft, ImageUp, Undo2 } from "lucide-react";
import Hinweis from "@/components/Hinweis3D";
import Fehlergrenze from "@/components/Fehlergrenze";
import {
  abstand,
  geradeZiehen,
  LAENGE_MAX,
  LAENGE_MIN,
  laengeLesen,
  modellAusZeichnung,
  naechsteEcke,
  naechsteWand,
  punktAuf,
  type P,
  type Strecke,
  type Tuer,
} from "@/lib/eigener-grundriss";
import type { Modell3D } from "@/lib/wohnung-3d";

// three.js erst laden, wenn jemand „In 3D ansehen“ antippt
const Grundriss3D = lazy(() => import("@/components/Grundriss3D"));

const MAX_BYTES = 5 * 1024 * 1024;
const ERLAUBT = ["image/jpeg", "image/png"];
const DATEI_FEHLER = "Bitte wählen Sie ein Bild im Format JPG oder PNG mit höchstens 5 MB.";
const LAENGE_FEHLER = `Bitte tragen Sie eine Länge zwischen ${LAENGE_MIN} und ${LAENGE_MAX} cm ein.`;
/** Fangradius am Bildschirm (px): so nah an einer Ecke rastet der Tipp dort ein, so nah an einer Wand zählt er für eine Tür */
const FANG_PX = 22;
/** Mehr Bewegung als das zwischen Antippen und Loslassen ist Scrollen, kein Tipp */
const TIPP_PX = 10;

type Modus = "waende" | "tueren" | "massstab";
type Bild = { url: string; breite: number; hoehe: number };
/** Was gerade gezeichnet ist – jeder Schritt legt den Stand davor ab, damit „Rückgängig“ ihn zurückholt */
type Zeichnung = {
  waende: Strecke[];
  tueren: Tuer[];
  massstab: Strecke | null;
  /** Erster Tipp, auf den der zweite noch fehlt */
  offen: { modus: "waende" | "massstab"; p: P } | { modus: "tueren"; wand: number; t: number } | null;
};
const LEER: Zeichnung = { waende: [], tueren: [], massstab: null, offen: null };

const ANLEITUNG: Record<Modus, [string, string]> = {
  waende: [
    "Tippen Sie auf eine Ecke, dann auf die nächste. Zwei Tipps ergeben eine Wand.",
    "Tippen Sie auf das Ende der Wand.",
  ],
  tueren: ["Tippen Sie auf eine Wand, wo die Tür beginnt.", "Tippen Sie auf dieselbe Wand, wo die Tür endet."],
  massstab: [
    "Tippen Sie auf den Anfang einer Strecke, deren Länge Sie kennen, zum Beispiel eine Wand.",
    "Tippen Sie auf das Ende der Strecke.",
  ],
};

export default function EigenerGrundriss() {
  const [bild, setBild] = useState<Bild | null>(null);
  const [dateiFehler, setDateiFehler] = useState<string | null>(null);
  const [modus, setModus] = useState<Modus>("waende");
  const [zeichnung, setZeichnung] = useState<Zeichnung>(LEER);
  const [verlauf, setVerlauf] = useState<Zeichnung[]>([]);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laenge, setLaenge] = useState("");
  const [laengeFehler, setLaengeFehler] = useState<string | null>(null);
  const [massstabFehler, setMassstabFehler] = useState(false);
  const [modell, setModell] = useState<Modell3D | null>(null);
  const [angezeigtBreite, setAngezeigtBreite] = useState(1);
  const flaecheRef = useRef<HTMLDivElement>(null);
  const druckRef = useRef<{ x: number; y: number } | null>(null);
  const urlRef = useRef<string | null>(null);

  // Bildadresse beim Verlassen der Seite wieder freigeben
  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  // Angezeigte Breite merken, damit Punkte und Linien am Bildschirm gleich groß bleiben
  useEffect(() => {
    const el = flaecheRef.current;
    if (!el) return;
    const beobachter = new ResizeObserver(() => setAngezeigtBreite(el.clientWidth || 1));
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [bild, modell]);

  function dateiGewaehlt(datei: File | undefined) {
    if (!datei) return;
    if (!ERLAUBT.includes(datei.type) || datei.size > MAX_BYTES) {
      setDateiFehler(DATEI_FEHLER);
      return;
    }
    const url = URL.createObjectURL(datei);
    const probe = new window.Image();
    probe.onload = () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setBild({ url, breite: probe.naturalWidth, hoehe: probe.naturalHeight });
      setDateiFehler(null);
      setZeichnung(LEER);
      setVerlauf([]);
      setMeldung(null);
      setModus("waende");
      setModell(null);
      setMassstabFehler(false);
      setLaengeFehler(null);
    };
    // Endung stimmt, aber das Bild lässt sich nicht lesen
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setDateiFehler(DATEI_FEHLER);
    };
    probe.src = url;
  }

  function aendern(neu: Zeichnung) {
    setVerlauf((v) => [...v, zeichnung]);
    setZeichnung(neu);
    setMeldung(null);
  }

  function rueckgaengig() {
    const vorher = verlauf.at(-1);
    if (!vorher) return;
    setVerlauf((v) => v.slice(0, -1));
    setZeichnung(vorher);
    setMeldung(null);
  }

  function modusWaehlen(neu: Modus) {
    setModus(neu);
    setMeldung(null);
    // Ein halb gesetzter Schritt gilt nicht für den neuen Modus
    if (zeichnung.offen) setZeichnung({ ...zeichnung, offen: null });
  }

  function gedrueckt(e: PointerEvent<HTMLDivElement>) {
    druckRef.current = { x: e.clientX, y: e.clientY };
  }

  /** Angetippte Stelle → Bildpunkte im Originalbild */
  function angetippt(e: PointerEvent<HTMLDivElement>) {
    const start = druckRef.current;
    druckRef.current = null;
    if (!bild || !start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > TIPP_PX) return;
    const r = e.currentTarget.getBoundingClientRect();
    const skala = bild.breite / r.width;
    const p = {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * bild.breite,
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * bild.hoehe,
    };
    const fang = FANG_PX * skala;
    const { waende, tueren, offen } = zeichnung;

    if (modus === "waende") {
      const ecke = naechsteEcke(p, waende, fang);
      if (!offen || offen.modus !== "waende") {
        aendern({ ...zeichnung, offen: { modus: "waende", p: ecke ?? p } });
        return;
      }
      const ende = ecke ?? geradeZiehen(offen.p, p);
      if (abstand(offen.p, ende) < fang) {
        setMeldung("Die beiden Ecken liegen zu nah beieinander. Tippen Sie auf das andere Ende der Wand.");
        return;
      }
      aendern({ ...zeichnung, waende: [...waende, { a: offen.p, b: ende }], offen: null });
      return;
    }

    if (modus === "tueren") {
      if (waende.length === 0) {
        setMeldung("Zeichnen Sie zuerst eine Wand, dann können Sie darauf eine Tür markieren.");
        return;
      }
      const treffer = naechsteWand(p, waende);
      if (!treffer || treffer.d > fang) {
        setMeldung("Bitte tippen Sie direkt auf eine Wand.");
        return;
      }
      if (!offen || offen.modus !== "tueren") {
        aendern({ ...zeichnung, offen: { modus: "tueren", wand: treffer.wand, t: treffer.t } });
        return;
      }
      if (treffer.wand !== offen.wand) {
        setMeldung("Bitte tippen Sie beide Enden der Tür auf dieselbe Wand.");
        return;
      }
      const w = waende[offen.wand];
      if (abstand(punktAuf(w, offen.t), punktAuf(w, treffer.t)) < fang) {
        setMeldung("Die Tür ist zu schmal. Tippen Sie auf das andere Ende der Tür.");
        return;
      }
      const [von, bis] = [offen.t, treffer.t].sort((a, b) => a - b);
      aendern({ ...zeichnung, tueren: [...tueren, { wand: offen.wand, von, bis }], offen: null });
      return;
    }

    // Maßstab: eine Strecke; eine neue ersetzt die alte
    const ecke = naechsteEcke(p, waende, fang) ?? p;
    if (!offen || offen.modus !== "massstab") {
      aendern({ ...zeichnung, offen: { modus: "massstab", p: ecke } });
      return;
    }
    if (abstand(offen.p, ecke) < fang) {
      setMeldung("Die beiden Punkte liegen zu nah beieinander. Tippen Sie auf das Ende der Strecke.");
      return;
    }
    aendern({ ...zeichnung, massstab: { a: offen.p, b: ecke }, offen: null });
    setMassstabFehler(false);
  }

  function in3D() {
    const { waende, tueren, massstab } = zeichnung;
    if (waende.length === 0) return;
    const cm = laengeLesen(laenge);
    setLaengeFehler(cm === null ? LAENGE_FEHLER : null);
    setMassstabFehler(!massstab);
    if (cm === null || !massstab) return;
    setModell(modellAusZeichnung(waende, tueren, massstab, cm));
    window.scrollTo({ top: 0 });
  }

  // ---- 3D ----
  if (modell) {
    const zurueck = () => setModell(null);
    const m = (cm: number) => (cm / 100).toLocaleString("de-AT", { maximumFractionDigits: 1 });
    return (
      <section aria-label="Ihr Grundriss in 3D" className="mt-6">
        <button
          type="button"
          onClick={zurueck}
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-body underline underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.25} />
          Zurück zum Bild
        </button>
        <Fehlergrenze
          fallback={<Hinweis text="Die 3D-Ansicht lässt sich gerade nicht laden." onZurueck={zurueck} zurueckText="Zurück zum Bild" />}
        >
          <Suspense fallback={<Hinweis text="3D-Ansicht wird geladen …" onZurueck={zurueck} zurueckText="Zurück zum Bild" />}>
            <Grundriss3D modell={modell} onZurueck={zurueck} zurueckText="Zurück zum Bild" />
          </Suspense>
        </Fehlergrenze>
        <p className="mt-2 text-sm text-muted">
          Ihr Modell ist etwa {m(modell.boden.b)} m breit und {m(modell.boden.t)} m tief.
        </p>
      </section>
    );
  }

  // ---- Bild wählen ----
  const dateiFeld = (
    <>
      <label
        htmlFor="grundriss-bild"
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-6 text-body ${
          bild ? "bg-surface text-foreground" : "bg-foreground text-background"
        }`}
      >
        <ImageUp aria-hidden="true" size={20} strokeWidth={1.5} />
        {bild ? "Anderes Bild wählen" : "Bild wählen"}
      </label>
      <input
        id="grundriss-bild"
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        aria-describedby={dateiFehler ? "datei-fehler" : undefined}
        onChange={(e) => {
          dateiGewaehlt(e.target.files?.[0]);
          e.target.value = ""; // dieselbe Datei noch einmal wählen können
        }}
      />
      {dateiFehler && (
        <p id="datei-fehler" role="alert" className="mt-3 text-base leading-snug text-accent">
          {dateiFehler}
        </p>
      )}
    </>
  );

  if (!bild) {
    return (
      <div className="mt-6">
        <p className="mb-4 text-base leading-snug">JPG oder PNG, höchstens 5 MB.</p>
        {dateiFeld}
      </div>
    );
  }

  const { waende, tueren, massstab, offen } = zeichnung;
  const s = bild.breite / angezeigtBreite; // Bildpunkte je Bildschirm-Pixel
  const anleitung = meldung ?? ANLEITUNG[modus][offen && offen.modus === modus ? 1 : 0];
  const offenerPunkt = offen && offen.modus !== "tueren" ? offen.p : offen ? punktAuf(waende[offen.wand], offen.t) : null;

  return (
    <div className="mt-6">
      <div role="group" aria-label="Was Sie zeichnen" className="flex gap-2">
        <ModusKnopf aktiv={modus === "waende"} onClick={() => modusWaehlen("waende")}>
          Wände
        </ModusKnopf>
        <ModusKnopf aktiv={modus === "tueren"} onClick={() => modusWaehlen("tueren")}>
          Türen
        </ModusKnopf>
        <ModusKnopf aktiv={modus === "massstab"} onClick={() => modusWaehlen("massstab")}>
          Maßstab
        </ModusKnopf>
        <button
          type="button"
          onClick={rueckgaengig}
          disabled={verlauf.length === 0}
          aria-label="Letzten Schritt zurücknehmen"
          className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-surface disabled:opacity-40"
        >
          <Undo2 aria-hidden="true" size={20} strokeWidth={1.5} />
        </button>
      </div>

      <p role="status" className="mt-3 min-h-10 text-base leading-snug">
        {anleitung}
      </p>

      <div
        ref={flaecheRef}
        className="relative mt-2 w-full cursor-crosshair touch-manipulation overflow-hidden rounded-xl bg-surface select-none"
        style={{ aspectRatio: `${bild.breite} / ${bild.hoehe}` }}
        onPointerDown={gedrueckt}
        onPointerUp={angetippt}
      >
        <Image
          src={bild.url}
          alt="Ihr Grundriss"
          fill
          unoptimized
          sizes="(max-width: 448px) 100vw, 416px"
          className="pointer-events-none object-contain"
          draggable={false}
        />
        <svg
          viewBox={`0 0 ${bild.breite} ${bild.hoehe}`}
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden="true"
        >
          {waende.map((w, i) => (
            <line key={`w${i}`} x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} className="stroke-foreground" strokeWidth={4 * s} strokeLinecap="round" />
          ))}
          {tueren.map((t, i) => {
            const a = punktAuf(waende[t.wand], t.von);
            const b = punktAuf(waende[t.wand], t.bis);
            return <line key={`t${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-accent" strokeWidth={8 * s} />;
          })}
          {massstab && (
            <line
              x1={massstab.a.x}
              y1={massstab.a.y}
              x2={massstab.b.x}
              y2={massstab.b.y}
              className="stroke-accent"
              strokeWidth={3 * s}
              strokeDasharray={`${8 * s} ${6 * s}`}
            />
          )}
          {waende.flatMap((w, i) => [
            <circle key={`a${i}`} cx={w.a.x} cy={w.a.y} r={5 * s} className="fill-foreground" />,
            <circle key={`b${i}`} cx={w.b.x} cy={w.b.y} r={5 * s} className="fill-foreground" />,
          ])}
          {offenerPunkt && (
            <circle cx={offenerPunkt.x} cy={offenerPunkt.y} r={8 * s} className="fill-accent stroke-background" strokeWidth={2 * s} />
          )}
        </svg>
      </div>

      <p className="mt-2 text-sm text-muted">
        {waende.length === 1 ? "1 Wand" : `${waende.length} Wände`}, {tueren.length === 1 ? "1 Tür" : `${tueren.length} Türen`}
        {massstab ? ", Maßstab gesetzt." : ", noch kein Maßstab."}
      </p>

      <div className="mt-6">
        <label htmlFor="laenge" className="text-small text-muted">
          Länge der Maßstab-Strecke in cm
        </label>
        <input
          id="laenge"
          inputMode="decimal"
          autoComplete="off"
          placeholder="zum Beispiel 420"
          value={laenge}
          onChange={(e) => {
            setLaenge(e.target.value);
            setLaengeFehler(null);
          }}
          aria-invalid={!!laengeFehler}
          aria-describedby={laengeFehler ? "laenge-fehler" : undefined}
          className="mt-2 h-14 w-full rounded-full bg-surface px-6 text-body placeholder:text-muted"
        />
        {laengeFehler && (
          <p id="laenge-fehler" role="alert" className="mt-2 px-6 text-base leading-snug text-accent">
            {laengeFehler}
          </p>
        )}
        {massstabFehler && (
          <p role="alert" className="mt-2 px-6 text-base leading-snug text-accent">
            Bitte markieren Sie unter „Maßstab“ eine Strecke, deren Länge Sie kennen.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={in3D}
        disabled={waende.length === 0}
        aria-describedby={waende.length === 0 ? "fehlt-3d" : undefined}
        className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-foreground px-6 text-body text-background disabled:opacity-40"
      >
        In 3D ansehen
      </button>
      {waende.length === 0 && (
        <p id="fehlt-3d" className="mt-2 text-base leading-snug text-muted">
          Zeichnen Sie zuerst mindestens eine Wand nach.
        </p>
      )}

      <div className="mt-8">{dateiFeld}</div>
    </div>
  );
}

function ModusKnopf({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktiv}
      onClick={onClick}
      className={`flex min-h-11 items-center rounded-full px-4 text-small ${
        aktiv ? "bg-foreground text-background" : "bg-surface text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
