import top7 from "@/data/wohnung-top-7.json";

// Eine Wohnung aus den Beispieldaten (beispieldaten/produkt-1/wohnung.json),
// gekürzt auf das, was der Grundriss braucht. Koordinaten in Einheiten des Plans.
export type Punkt = { x: number; y: number };

export type Raum = {
  name: string;
  flaeche_m2: number;
  beschriftung: Punkt;
};

export type Moebel = {
  nr: number;
  id: string;
  name: string;
  raum: string;
  platz: string;
  breite_cm: number;
  tiefe_cm: number;
  hoehe_cm: number;
  foto: string | null;
  pin: Punkt;
};

export type Wohnung = {
  id: string;
  titel: string;
  grundriss: string;
  grundriss_breite: number;
  grundriss_hoehe: number;
  raeume: Raum[];
  moebel: Moebel[];
};

export const wohnungTop7: Wohnung = top7;

/** 28.8 → „28,8 m²“ */
export function flaeche(m2: number) {
  return `${m2.toLocaleString("de-AT")} m²`;
}

/** Breite × Tiefe × Höhe → „240 × 95 × 82 cm“ */
export function masse(m: Moebel) {
  return `${m.breite_cm} × ${m.tiefe_cm} × ${m.hoehe_cm} cm`;
}
