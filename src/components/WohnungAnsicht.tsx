"use client";

import { Component, lazy, Suspense, useState, type CSSProperties, type ReactNode } from "react";
import Grundriss from "@/components/Grundriss";
import Hinweis from "@/components/Hinweis3D";
import type { Wohnung } from "@/lib/wohnung";

// three.js wird erst geladen, wenn jemand auf „3D“ tippt – die Seite öffnet sich so schnell wie vorher.
const Grundriss3D = lazy(() => import("@/components/Grundriss3D"));

type Ansicht = "2d" | "3d";

// Grundriss mit Umschalter „2D / 3D“ (INN-12).
// Ohne 3D-Modell (jede Wohnung außer Top 7, INN-26) nur der Grundriss, kein Umschalter.
export default function WohnungAnsicht({ wohnung, mit3D }: { wohnung: Wohnung; mit3D: boolean }) {
  if (!mit3D)
    return (
      <Passend wohnung={wohnung}>
        <Grundriss wohnung={wohnung} />
      </Passend>
    );
  return <MitUmschalter wohnung={wohnung} />;
}

// Ab Tablet-Breite: Plan nur so breit, dass er unter der Foto-Oberkante ganz auf den Bildschirm passt.
// Höhe unter der Oberkante = (100svh - 5rem + Fotohöhe) / 2 (Rechnung wie in der Wohnungsseite),
// davon gehen Überschrift und Hinweistext ab (mit Umschalter darunter mehr). Mindestens 14rem.
function Passend({ wohnung, children }: { wohnung: Wohnung; children: ReactNode }) {
  return (
    <div
      className="md:max-w-[max(14rem,calc(((100svh-5rem+min(105%,100svh-22rem))/2-var(--abzug))*var(--format)))] md:[--abzug:var(--abzug-md)] lg:[--abzug:var(--abzug-lg)]"
      style={
        {
          "--format": wohnung.grundriss_breite / wohnung.grundriss_hoehe,
          "--abzug-md": "10.5rem",
          "--abzug-lg": "6.5rem",
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

function MitUmschalter({ wohnung }: { wohnung: Wohnung }) {
  const [ansicht, setAnsicht] = useState<Ansicht>("2d");
  const zu2D = () => setAnsicht("2d");

  return (
    <div className="flex flex-col lg:relative">
      {/* Ab breiten Bildschirmen rechts neben der Überschrift, damit mehr Höhe für den Plan bleibt */}
      <div
        role="group"
        aria-label="Ansicht"
        className="mb-4 flex self-start rounded-full bg-surface p-1 lg:absolute lg:right-0 lg:bottom-full lg:mb-0"
      >
        <UmschaltKnopf aktiv={ansicht === "2d"} onClick={zu2D}>
          2D
        </UmschaltKnopf>
        <UmschaltKnopf aktiv={ansicht === "3d"} onClick={() => setAnsicht("3d")}>
          3D
        </UmschaltKnopf>
      </div>

      <Passend wohnung={wohnung}>
        {ansicht === "2d" ? (
          <Grundriss wohnung={wohnung} />
        ) : (
          <Fehlergrenze fallback={<Hinweis text="Die 3D-Ansicht lässt sich gerade nicht laden." onZurueck={zu2D} />}>
            <Suspense fallback={<Hinweis text="3D-Ansicht wird geladen …" onZurueck={zu2D} />}>
              <Grundriss3D wohnung={wohnung} onZurueck={zu2D} />
            </Suspense>
          </Fehlergrenze>
        )}
      </Passend>
    </div>
  );
}

function UmschaltKnopf({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktiv}
      onClick={onClick}
      className={`min-h-11 min-w-16 rounded-full px-5 text-body ${aktiv ? "bg-accent text-background" : ""}`}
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
