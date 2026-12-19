"use client";

import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import Grundriss from "@/components/Grundriss";
import Hinweis from "@/components/Hinweis3D";
import type { Ausweichgrund } from "@/components/Rundblick";
import RundblickLaedt from "@/components/RundblickLaedt";
import type { Wohnung } from "@/lib/wohnung";
import { modellTop7 } from "@/lib/wohnung-3d";

// three.js wird erst geladen, wenn jemand auf „3D“ tippt – die Seite öffnet sich so schnell wie vorher.
const Grundriss3D = lazy(() => import("@/components/Grundriss3D"));
const Rundblick = lazy(() => import("@/components/Rundblick"));

type Ansicht = "2d" | "3d";
type Art3D = "rundblick" | "modell";

// Länger als 10 s ab dem Tipp auf „3D“ oder „Rundblick“ → einfaches Modell (Entscheidung Sofie, 19.12.)
const ZEITGRENZE_MS = 10_000;

const AUSWEICH_TEXT: Record<Ausweichgrund, string> = {
  langsam: "Der Rundblick lädt gerade zu langsam. Hier sehen Sie das einfache Modell.",
  fehlt: "Der Rundblick ist gerade nicht verfügbar. Hier sehen Sie das einfache Modell.",
};

// Grundriss mit Umschalter „2D / 3D“ (INN-12); in 3D die Wahl „Rundblick / Modell“ (INN-13).
// Ohne 3D-Modell (jede Wohnung außer Top 7, INN-26) nur der Grundriss, kein Umschalter.
export default function WohnungAnsicht({ wohnung, mit3D }: { wohnung: Wohnung; mit3D: boolean }) {
  if (!mit3D) return <Grundriss wohnung={wohnung} />;
  return <MitUmschalter wohnung={wohnung} />;
}

function MitUmschalter({ wohnung }: { wohnung: Wohnung }) {
  // Erst ein Raum mit Rundblick (Wohnzimmer); ohne Eintrag in den Daten gibt es keine Wahl
  const rundblick = modellTop7.rundblicke[0] ?? null;
  const [ansicht, setAnsicht] = useState<Ansicht>("2d");
  const [art, setArt] = useState<Art3D>(rundblick ? "rundblick" : "modell");
  const [ausweich, setAusweich] = useState<Ausweichgrund | null>(null);
  // Zählt hoch bei jedem neuen Versuch, den Rundblick zu laden – startet die Zeitgrenze neu
  const [versuch, setVersuch] = useState(0);
  const [bereit, setBereit] = useState(false);
  const zu2D = () => setAnsicht("2d");
  const rundblickOffen = ansicht === "3d" && art === "rundblick" && !!rundblick;

  // Zeitgrenze: Programmteil und Bild zusammen höchstens 10 s
  useEffect(() => {
    if (!rundblickOffen || bereit) return;
    const uhr = setTimeout(() => {
      setArt("modell");
      setAusweich("langsam");
    }, ZEITGRENZE_MS);
    return () => clearTimeout(uhr);
  }, [rundblickOffen, bereit, versuch]);

  function zu3D() {
    setAnsicht("3d");
    setArt(rundblick ? "rundblick" : "modell");
    setAusweich(null);
    setBereit(false);
    setVersuch((v) => v + 1);
  }
  function waehle(neu: Art3D) {
    setArt(neu);
    setAusweich(null);
    setBereit(false);
    setVersuch((v) => v + 1);
  }

  return (
    <>
      <div role="group" aria-label="Ansicht" className="mb-4 flex self-start rounded-full bg-surface p-1">
        <UmschaltKnopf aktiv={ansicht === "2d"} onClick={zu2D}>
          2D
        </UmschaltKnopf>
        <UmschaltKnopf aktiv={ansicht === "3d"} onClick={zu3D}>
          3D
        </UmschaltKnopf>
      </div>

      {ansicht === "3d" && rundblick && (
        <div role="group" aria-label="3D-Ansicht" className="mb-4 flex gap-2">
          <ArtKnopf aktiv={art === "rundblick"} onClick={() => waehle("rundblick")}>
            Rundblick
          </ArtKnopf>
          <ArtKnopf aktiv={art === "modell"} onClick={() => waehle("modell")}>
            Modell
          </ArtKnopf>
        </div>
      )}

      {ansicht === "2d" ? (
        <Grundriss wohnung={wohnung} />
      ) : (
        <Fehlergrenze
          key={art}
          fallback={<Hinweis text="Die 3D-Ansicht lässt sich gerade nicht laden." onZurueck={zu2D} />}
        >
          {art === "rundblick" && rundblick ? (
            <Suspense fallback={<RundblickLaedt anteil={null} onZurueck={zu2D} />}>
              <Rundblick
                wohnung={wohnung}
                rundblick={rundblick}
                onZurueck={zu2D}
                onAusweichen={(grund) => {
                  setArt("modell");
                  setAusweich(grund);
                }}
                onBereit={() => setBereit(true)}
              />
            </Suspense>
          ) : (
            <>
              {ausweich && (
                <p role="status" className="mb-4 rounded-xl bg-surface px-4 py-3 text-base leading-snug text-foreground">
                  {AUSWEICH_TEXT[ausweich]}
                </p>
              )}
              <Suspense fallback={<Hinweis text="3D-Ansicht wird geladen …" onZurueck={zu2D} />}>
                <Grundriss3D wohnung={wohnung} onZurueck={zu2D} />
              </Suspense>
            </>
          )}
        </Fehlergrenze>
      )}
    </>
  );
}

function UmschaltKnopf({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktiv}
      onClick={onClick}
      className={`min-h-11 min-w-16 rounded-full px-5 text-body ${aktiv ? "bg-foreground text-background" : ""}`}
    >
      {children}
    </button>
  );
}

// Kleinere Wahl unter „2D / 3D“, im Look der Raumwahl im Redesign (INN-22)
function ArtKnopf({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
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

// Fängt Fehler beim Laden der 3D-Ansicht ab (z. B. keine Verbindung), damit die Seite nicht leer wird.
class Fehlergrenze extends Component<{ fallback: ReactNode; children: ReactNode }, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError() {
    return { fehler: true };
  }
  render() {
    return this.state.fehler ? this.props.fallback : this.props.children;
  }
}
