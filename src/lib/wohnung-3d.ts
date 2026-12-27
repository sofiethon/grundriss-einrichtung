import top3 from "@/data/wohnung-top-3-3d.json";
import top7 from "@/data/wohnung-top-7-3d.json";
import top12 from "@/data/wohnung-top-12-3d.json";
import top15 from "@/data/wohnung-top-15-3d.json";
import top21 from "@/data/wohnung-top-21-3d.json";

// Räumliches Arbeitsmodell einer Wohnung (INN-12), in Einheiten des Plans (1 Einheit = 1 cm).
// Abgelesen aus dem 2D-Grundriss, damit Wände und Möbel in 3D genau dort stehen, wo sie in 2D stehen.

/** Eckiger Körper: linke obere Ecke (x, y) im Plan, Breite b und Tiefe t wie gezeichnet */
export type Quader = { form: "quader"; x: number; y: number; b: number; t: number; h?: number };
/** Runder Körper: Mittelpunkt (x, y) und Radius r im Plan */
export type Zylinder = { form: "zylinder"; x: number; y: number; r: number; h?: number };
export type Teil = Quader | Zylinder;

export type Wand = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dicke: number;
  /** Türöffnungen als [von, bis] entlang der Wand (x bei waagrechten, y bei senkrechten Wänden) */
  oeffnungen: number[][];
};

export type Modell3D = {
  wandhoehe_cm: number;
  boden: { x: number; y: number; b: number; t: number };
  waende: Wand[];
  /** Teile je Möbelstück, Schlüssel = id aus der Tabelle moebel (z. B. „moebel-sofa“) */
  moebel: Record<string, Teil[]>;
};

/** 3D-Modelle als feste Dateien je Wohnung (Schlüssel = slug). Wohnungen ohne Modell zeigen keinen Umschalter „2D / 3D“. */
const MODELLE: Record<string, Modell3D> = {
  "top-3": top3 as Modell3D,
  "top-7": top7 as Modell3D,
  "top-12-3-zimmer-78-m2": top12 as Modell3D,
  "top-15": top15 as Modell3D,
  "top-21": top21 as Modell3D,
};

export function modell3D(slug: string): Modell3D | null {
  return Object.hasOwn(MODELLE, slug) ? MODELLE[slug] : null;
}

export function hatModell3D(slug: string) {
  return modell3D(slug) !== null;
}
