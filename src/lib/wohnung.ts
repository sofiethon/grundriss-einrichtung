import top7 from "@/data/wohnung-top-7.json";

// Eine Wohnung aus den Beispieldaten (beispieldaten/produkt-1/wohnung.json),
// gekürzt auf das, was die Wohnungsseite braucht. Koordinaten in Einheiten des Plans.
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

/** Raumfoto mit festem Namen (id) – das Redesign (INN-21, INN-22) greift über diesen Namen darauf zu. */
export type Foto = {
  id: string;
  datei: string;
  raum: string;
  zustand: "leer" | "eingerichtet";
  /** Taugt das Foto fürs Redesign? Küche und Flur nicht – dort stehen feste Einbauten. */
  redesign: boolean;
  /** Erst INN-21 füllt diese beiden Felder; die Seite zeigt sie nicht an. */
  raumtyp?: "living-room" | "dining-area" | "bedroom" | null;
  keep?: string | null;
};

export type Wohnung = {
  id: string;
  titel: string;
  zimmer: number;
  flaeche_m2: number;
  adresse: string;
  /** Beispielwohnung mit KI-Fotos: Unter den Fotos steht dann ein Hinweis. */
  beispiel: boolean;
  fotos: Foto[];
  grundriss: string;
  grundriss_breite: number;
  grundriss_hoehe: number;
  raeume: Raum[];
  moebel: Moebel[];
};

export const wohnungTop7 = top7 as Wohnung;

// Alle Wohnungen, die die App kennt – Schlüssel ist der letzte Teil der Adresse (/wohnung/top-7).
// Bis INN-26 feste Dateien im Projekt, danach aus der Datenbank.
const wohnungen: Record<string, Wohnung> = { [wohnungTop7.id]: wohnungTop7 };

export const wohnungIds = Object.keys(wohnungen);

export function findeWohnung(id: string): Wohnung | null {
  return Object.hasOwn(wohnungen, id) ? wohnungen[id] : null;
}

/** „/wohnung/top-7“ (auch „/wohnung/top-7/redesign“) → Wohnung Top 7; jede andere Adresse → null (für Kopf und Fuß) */
export function wohnungAusPfad(pfad: string): Wohnung | null {
  const treffer = /^\/wohnung\/([^/]+)(\/redesign)?$/.exec(pfad);
  return treffer ? findeWohnung(decodeURIComponent(treffer[1])) : null;
}

/** Ein Foto, das fürs Redesign taugt und alles hat, was die KI braucht (INN-21) */
export type RedesignFoto = Foto & { raumtyp: NonNullable<Foto["raumtyp"]>; keep: string };

export function istRedesignFoto(foto: Foto): foto is RedesignFoto {
  return foto.redesign && !!foto.raumtyp && !!foto.keep;
}

/** Sucht ein Redesign-Foto über seinen Namen in allen Wohnungen – nur Fotos aus den eigenen Daten. */
export function findeRedesignFoto(fotoId: string): { wohnung: Wohnung; foto: RedesignFoto } | null {
  for (const wohnung of Object.values(wohnungen)) {
    const foto = wohnung.fotos.find((f) => f.id === fotoId);
    if (foto) return istRedesignFoto(foto) ? { wohnung, foto } : null;
  }
  return null;
}

/** 28.8 → „28,8 m²“ */
export function flaeche(m2: number) {
  return `${m2.toLocaleString("de-AT")} m²`;
}

/** Breite × Tiefe × Höhe → „240 × 95 × 82 cm“ */
export function masse(m: Moebel) {
  return `${m.breite_cm} × ${m.tiefe_cm} × ${m.hoehe_cm} cm`;
}
