import type { Modell3D, Wand } from "@/lib/wohnung-3d";

// Rechnen für den selbst nachgezeichneten Grundriss (INN-13). Alles in Bildpunkten des Originalbilds,
// bis modellAusZeichnung mit dem Maßstab in cm umrechnet.

export type P = { x: number; y: number };
export type Strecke = { a: P; b: P };
/** Tür auf einer Wand: Anteile 0…1 von a nach b */
export type Tuer = { wand: number; von: number; bis: number };

export const LAENGE_MIN = 50;
export const LAENGE_MAX = 5000;
/** Feste Wanddicke in cm (Entscheidung im Issue: eine Dicke reicht) */
const WANDDICKE_CM = 12;
/** Wände wie bei Top 7 auf 1 m angeschnitten */
const WANDHOEHE_CM = 100;
/** So viele Grad neben waagrecht/senkrecht wird eine Wand gerade gezogen */
const GERADE_GRAD = 6;

export const abstand = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y);

/** Nächste schon gesetzte Ecke im Umkreis, sonst null */
export function naechsteEcke(p: P, waende: Strecke[], umkreis: number): P | null {
  let beste: P | null = null;
  let besterAbstand = umkreis;
  for (const w of waende) {
    for (const e of [w.a, w.b]) {
      const d = abstand(p, e);
      if (d <= besterAbstand) {
        beste = e;
        besterAbstand = d;
      }
    }
  }
  return beste;
}

/** Fast waagrechte oder senkrechte Wand gerade ziehen (Ende verschieben, Anfang bleibt) */
export function geradeZiehen(a: P, b: P): P {
  const grad = (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
  if (grad <= GERADE_GRAD) return { x: b.x, y: a.y };
  if (grad >= 90 - GERADE_GRAD) return { x: a.x, y: b.y };
  return b;
}

/** Punkt auf die nächste Wand legen: welche Wand, Anteil 0…1 und Abstand */
export function naechsteWand(p: P, waende: Strecke[]) {
  let beste: { wand: number; t: number; d: number } | null = null;
  waende.forEach((w, i) => {
    const dx = w.b.x - w.a.x;
    const dy = w.b.y - w.a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return;
    const t = Math.min(1, Math.max(0, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / l2));
    const d = abstand(p, { x: w.a.x + t * dx, y: w.a.y + t * dy });
    if (!beste || d < beste.d) beste = { wand: i, t, d };
  });
  return beste as { wand: number; t: number; d: number } | null;
}

export const punktAuf = (w: Strecke, t: number): P => ({
  x: w.a.x + (w.b.x - w.a.x) * t,
  y: w.a.y + (w.b.y - w.a.y) * t,
});

/** Länge aus dem Feld prüfen: ganze oder Komma-Zahl zwischen 50 und 5000 cm */
export function laengeLesen(text: string): number | null {
  const zahl = Number(text.trim().replace(",", "."));
  if (!text.trim() || !Number.isFinite(zahl) || zahl < LAENGE_MIN || zahl > LAENGE_MAX) return null;
  return zahl;
}

/** Konvexe Hülle (Andrew) – Boden unter allen Ecken */
function huelle(punkte: P[]): P[] {
  const p = [...punkte].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const kreuz = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const unten: P[] = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  const oben: P[] = [];
  for (const q of [...p].reverse()) {
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop();
    oben.push(q);
  }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)];
}

/**
 * Nachgezeichnete Wände und Türen → dieselbe Datenform wie das Modell von Top 7 (1 Einheit = 1 cm).
 * cm pro Bildpunkt = eingetragene Länge / Länge der Maßstab-Strecke in Bildpunkten.
 */
export function modellAusZeichnung(waende: Strecke[], tueren: Tuer[], massstab: Strecke, laengeCm: number): Modell3D {
  const cmProPunkt = laengeCm / abstand(massstab.a, massstab.b);
  const cm = (p: P): P => ({ x: p.x * cmProPunkt, y: p.y * cmProPunkt });

  const modellWaende: Wand[] = waende.map((w, i) => {
    const a = cm(w.a);
    const b = cm(w.b);
    // Öffnungen auf der Achse, entlang der die Wand vor allem läuft (wie bei Top 7)
    const waagrecht = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    const achse = (t: number) => (waagrecht ? a.x + (b.x - a.x) * t : a.y + (b.y - a.y) * t);
    return {
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      dicke: WANDDICKE_CM,
      oeffnungen: tueren.filter((t) => t.wand === i).map((t) => [achse(t.von), achse(t.bis)]),
    };
  });

  const ecken = waende.flatMap((w) => [cm(w.a), cm(w.b)]);
  const xs = ecken.map((p) => p.x);
  const ys = ecken.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const umriss = huelle(ecken);

  return {
    wandhoehe_cm: WANDHOEHE_CM,
    // Mindestens 1 m, damit eine einzelne Wand nicht in einem Strich-Modell verschwindet
    boden: { x, y, b: Math.max(Math.max(...xs) - x, 100), t: Math.max(Math.max(...ys) - y, 100) },
    bodenUmriss: umriss.length >= 3 ? umriss : undefined,
    waende: modellWaende,
    moebel: {},
  };
}
