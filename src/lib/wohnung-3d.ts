import top7 from "@/data/wohnung-top-7-3d.json";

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

/**
 * Rundum-Bild eines Raums (INN-13), gerendert aus Rhino/Enscape von einem festen Standpunkt.
 * x, y im Plan (cm); blick_grad = Richtung der Bildmitte, 0 = Plan nach oben, im Uhrzeigersinn.
 */
export type Rundblick = {
  id: string;
  /** Raumname wie in der Tabelle raeume – nur dessen Möbel bekommen eine Nummer */
  raum: string;
  /** Kleine Fassung, die das Handy lädt (4096 × 2048, höchstens 1,5 MB) */
  bild: string;
  /** Original aus Enscape (8192 × 4096), bleibt im Projekt */
  original: string;
  x: number;
  y: number;
  kamerahoehe_cm: number;
  blick_grad: number;
};

export type Modell3D = {
  wandhoehe_cm: number;
  /** Echte Raumhöhe, nur für den Rundblick (das Modell zeigt Wände auf wandhoehe_cm angeschnitten) */
  raumhoehe_cm: number;
  rundblicke: Rundblick[];
  boden: { x: number; y: number; b: number; t: number };
  waende: Wand[];
  /** Teile je Möbelstück, Schlüssel = id aus der Tabelle moebel (z. B. „moebel-sofa“) */
  moebel: Record<string, Teil[]>;
};

export const modellTop7 = top7 as Modell3D;

/** Das 3D-Modell bleibt eine feste Datei und gilt nur für Top 7 (INN-26). Andere Wohnungen zeigen keinen Umschalter „2D / 3D“. */
export function hatModell3D(slug: string) {
  return slug === "top-7";
}
