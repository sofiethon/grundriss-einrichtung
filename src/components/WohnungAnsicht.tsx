"use client";

import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import Grundriss from "@/components/Grundriss";
import Hinweis from "@/components/Hinweis3D";
import type { Wohnung } from "@/lib/wohnung";

// three.js wird erst geladen, wenn jemand auf „3D“ tippt – die Seite öffnet sich so schnell wie vorher.
const Grundriss3D = lazy(() => import("@/components/Grundriss3D"));

type Ansicht = "2d" | "3d";

// Grundriss mit Umschalter „2D / 3D“ (INN-12).
// Ohne 3D-Modell (jede Wohnung außer Top 7, INN-26) nur der Grundriss, kein Umschalter.
export default function WohnungAnsicht({ wohnung, mit3D }: { wohnung: Wohnung; mit3D: boolean }) {
  if (!mit3D) return <Grundriss wohnung={wohnung} />;
  return <MitUmschalter wohnung={wohnung} />;
}

function MitUmschalter({ wohnung }: { wohnung: Wohnung }) {
  const [ansicht, setAnsicht] = useState<Ansicht>("2d");
  const zu2D = () => setAnsicht("2d");

  return (
    <>
      <div role="group" aria-label="Ansicht" className="mb-4 flex self-start rounded-full bg-surface p-1">
        <UmschaltKnopf aktiv={ansicht === "2d"} onClick={zu2D}>
          2D
        </UmschaltKnopf>
        <UmschaltKnopf aktiv={ansicht === "3d"} onClick={() => setAnsicht("3d")}>
          3D
        </UmschaltKnopf>
      </div>

      {ansicht === "2d" ? (
        <Grundriss wohnung={wohnung} />
      ) : (
        <Fehlergrenze fallback={<Hinweis text="Die 3D-Ansicht lässt sich gerade nicht laden." onZurueck={zu2D} />}>
          <Suspense fallback={<Hinweis text="3D-Ansicht wird geladen …" onZurueck={zu2D} />}>
            <Grundriss3D wohnung={wohnung} onZurueck={zu2D} />
          </Suspense>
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
