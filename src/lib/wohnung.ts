// Eine Wohnung, wie die Seiten sie brauchen. Seit INN-26 kommt sie aus der Datenbank (src/lib/wohnung-daten.ts);
// diese Datei enthält nur Typen und kleine Helfer – Browser und Server dürfen sie beide lesen.
// Koordinaten in Einheiten des Plans.
export type Punkt = { x: number; y: number };

export type Raum = {
  name: string;
  /** Darf fehlen – dann steht nur der Name da */
  flaeche_m2: number | null;
  /** Position der Beschriftung im Plan; ohne Position steht der Raum nicht im Plan */
  beschriftung: Punkt | null;
};

export type Moebel = {
  nr: number;
  /** Fester Name (z. B. „moebel-sofa“) – das 3D-Modell von Top 7 findet die Möbel darüber */
  id: string;
  name: string;
  raum: string;
  platz: string;
  breite_cm: number;
  tiefe_cm: number;
  hoehe_cm: number;
  /** Adresse des Fotos im Dateispeicher „wohnungen“ */
  foto: string | null;
  pin: Punkt;
};

/** Raumfoto mit festem Namen (id) – das Redesign (INN-21, INN-22) greift über diesen Namen darauf zu. */
export type Foto = {
  id: string;
  /** Öffentliche Adresse im Dateispeicher „wohnungen“ */
  datei: string;
  /** Pfad im Dateispeicher (z. B. „top-7/wohnzimmer-sofa.jpg“) – nur der Server liest damit das Original */
  pfad: string;
  raum: string;
  zustand: "leer" | "eingerichtet";
  /** Taugt das Foto fürs Redesign? Küche und Flur nicht – dort stehen feste Einbauten. */
  redesign: boolean;
  raumtyp: "living-room" | "dining-area" | "bedroom" | null;
  keep: string | null;
};

export type Wohnung = {
  /** slug aus der Adresse: /wohnung/top-7 */
  id: string;
  titel: string;
  zimmer: number;
  flaeche_m2: number;
  adresse: string | null;
  /** Beispielwohnung mit KI-Fotos: Unter den Fotos steht dann ein Hinweis. */
  beispiel: boolean;
  /** true = aktuell inseriert (mit KI-Redesign), false = bisheriges Projekt (ohne) */
  inseriert: boolean;
  fotos: Foto[];
  grundriss: string | null;
  grundriss_breite: number;
  grundriss_hoehe: number;
  raeume: Raum[];
  moebel: Moebel[];
};

/** Ein Foto, das fürs Redesign taugt und alles hat, was die KI braucht (INN-21) */
export type RedesignFoto = Foto & { raumtyp: NonNullable<Foto["raumtyp"]>; keep: string };

export function istRedesignFoto(foto: Foto): foto is RedesignFoto {
  return foto.redesign && !!foto.raumtyp && !!foto.keep;
}

/** „/wohnung/top-7“ (auch „/wohnung/top-7/redesign“) → „top-7“; jede andere Adresse → null (für Kopf und Fuß) */
export function slugAusPfad(pfad: string): string | null {
  const treffer = /^\/wohnung\/([^/]+)(\/redesign)?$/.exec(pfad);
  return treffer ? decodeURIComponent(treffer[1]) : null;
}

/** 28.8 → „28,8 m²“ */
export function flaeche(m2: number) {
  return `${m2.toLocaleString("de-AT")} m²`;
}

/** Breite × Tiefe × Höhe → „240 × 95 × 82 cm“ */
export function masse(m: Moebel) {
  return `${m.breite_cm} × ${m.tiefe_cm} × ${m.hoehe_cm} cm`;
}
