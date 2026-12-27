"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MoebelAnzeige } from "@/components/Grundriss";
import Hinweis from "@/components/Hinweis3D";
import type { Moebel } from "@/lib/wohnung";
import type { Modell3D, Teil, Wand } from "@/lib/wohnung-3d";

// 3D-Ansicht einer Wohnung als Arbeitsmodell (INN-12): Boden, Wände auf 1 m angeschnitten,
// Möbel als einfache Körper. Mit einem Finger drehen, mit zwei Fingern vergrößern.
// Nummern wie im 2D-Grundriss; ein Tipp öffnet dieselbe Anzeige und färbt das Möbelstück rot.
// Auch für den selbst nachgezeichneten Grundriss (INN-13): dann ohne Möbel, Wände auch schräg.

const KEINE_MOEBEL: Moebel[] = [];

const CM = 0.01; // Plan-Einheit (cm) → Meter in der Szene

/** Farbe aus den Design-Tokens in globals.css lesen – keine Hex-Werte im Code */
function token(name: string) {
  return new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

function webglMoeglich() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function Grundriss3D({
  modell,
  moebel = KEINE_MOEBEL,
  onZurueck,
  zurueckText,
}: {
  modell: Modell3D;
  moebel?: Moebel[];
  onZurueck: () => void;
  zurueckText?: string;
}) {
  const behaelterRef = useRef<HTMLDivElement>(null);
  const leinwandRef = useRef<HTMLDivElement>(null);
  const nummerRefs = useRef(new Map<number, HTMLLIElement>());
  const faerbenRef = useRef<(nr: number | null) => void>(() => {});
  const aktivRef = useRef<number | null>(null);
  const [aktivNr, setAktivNr] = useState<number | null>(null);
  // Nur im Browser gerendert (erst nach dem Tipp auf „3D“), darum ist document hier da
  const [geht, setGeht] = useState(webglMoeglich);
  const aktiv = moebel.find((m) => m.nr === aktivNr) ?? null;

  // Szene einmal aufbauen
  useEffect(() => {
    const behaelter = behaelterRef.current;
    const leinwand = leinwandRef.current;
    if (!geht || !behaelter || !leinwand) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // Gerät meldet WebGL, kann aber doch nicht zeichnen
      queueMicrotask(() => setGeht(false));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className = "block size-full";
    renderer.domElement.setAttribute("aria-hidden", "true");
    leinwand.append(renderer.domElement);

    const farben = {
      hintergrund: token("--background"),
      boden: token("--surface"),
      wand: token("--foreground"),
      moebel: token("--background"),
      kante: token("--line"),
      aktiv: token("--accent"),
    };

    const szene = new THREE.Scene();
    szene.background = farben.hintergrund;
    szene.add(new THREE.HemisphereLight(0xffffff, farben.boden, 2.2));
    const sonne = new THREE.DirectionalLight(0xffffff, 1.4);
    sonne.position.set(-4, 10, 6);
    szene.add(sonne);

    // Mitte des Plans liegt im Ursprung
    const { boden } = modell;
    const mx = (boden.x + boden.b / 2) * CM;
    const mz = (boden.y + boden.t / 2) * CM;
    const px = (x: number) => x * CM - mx;
    const pz = (y: number) => y * CM - mz;

    const entsorgen: { dispose: () => void }[] = [];
    function koerper(geo: THREE.BufferGeometry, mat: THREE.Material, mitKante = false) {
      const mesh = new THREE.Mesh(geo, mat);
      entsorgen.push(geo);
      if (mitKante) {
        const kGeo = new THREE.EdgesGeometry(geo, 30);
        const kMat = new THREE.LineBasicMaterial({ color: farben.kante });
        mesh.add(new THREE.LineSegments(kGeo, kMat));
        entsorgen.push(kGeo, kMat);
      }
      return mesh;
    }

    // Boden
    const bodenMat = new THREE.MeshLambertMaterial({ color: farben.boden });
    entsorgen.push(bodenMat);
    if (modell.bodenUmriss && modell.bodenUmriss.length >= 3) {
      // Umriss in der Ebene zeichnen und flach auf den Boden legen (Plan-y zeigt in der Szene nach vorne)
      const form = new THREE.Shape(modell.bodenUmriss.map((p) => new THREE.Vector2(px(p.x), -pz(p.y))));
      const bodenMesh = koerper(new THREE.ShapeGeometry(form), bodenMat);
      bodenMesh.rotation.x = -Math.PI / 2;
      szene.add(bodenMesh);
    } else {
      const bodenMesh = koerper(new THREE.BoxGeometry(boden.b * CM, 0.02, boden.t * CM), bodenMat);
      bodenMesh.position.set(0, -0.01, 0);
      szene.add(bodenMesh);
    }

    // Wände, auf 1 m angeschnitten, mit Lücken an den Türen
    const wandMat = new THREE.MeshLambertMaterial({ color: farben.wand });
    entsorgen.push(wandMat);
    const wandH = modell.wandhoehe_cm * CM;
    for (const w of modell.waende) {
      const dx = w.x2 - w.x1;
      const dy = w.y2 - w.y1;
      const wandLaenge = Math.hypot(dx, dy);
      if (wandLaenge === 0) continue;
      const winkel = Math.atan2(dy, dx);
      for (const [t0, t1] of wandStuecke(w)) {
        // Wandstücke um die halbe Dicke verlängern, damit die Ecken geschlossen sind
        const len = (t1 - t0) * wandLaenge * CM;
        const d = w.dicke * CM;
        const mesh = koerper(new THREE.BoxGeometry(len + d, wandH, d), wandMat);
        const tm = (t0 + t1) / 2;
        mesh.position.set(px(w.x1 + dx * tm), wandH / 2, pz(w.y1 + dy * tm));
        mesh.rotation.y = -winkel;
        szene.add(mesh);
      }
    }

    // Möbel als einfache Körper; je Möbelstück ein eigenes Material, damit es rot werden kann
    const moebelMats = new Map<number, THREE.MeshLambertMaterial>();
    for (const m of moebel) {
      const teile = modell.moebel[m.id] ?? [];
      const mat = new THREE.MeshLambertMaterial({ color: farben.moebel });
      entsorgen.push(mat);
      moebelMats.set(m.nr, mat);
      for (const t of teile) {
        const h = (t.h ?? m.hoehe_cm) * CM;
        const mesh = koerper(teilGeometrie(t, h), mat, true);
        const [cx, cy] = t.form === "zylinder" ? [t.x, t.y] : [t.x + t.b / 2, t.y + t.t / 2];
        mesh.position.set(px(cx), h / 2, pz(cy));
        szene.add(mesh);
      }
    }

    // Kamera schräg von oben, Blick wie auf den 2D-Plan (Wohnzimmer hinten, Eingang vorne)
    const kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const radius = Math.hypot(boden.b, boden.t) * CM * 0.5;
    const steuerung = new OrbitControls(kamera, renderer.domElement);
    steuerung.enablePan = false; // Wohnung bleibt in der Mitte, rutscht nie aus dem Bild
    steuerung.minPolarAngle = 0; // ganz von oben ist erlaubt
    steuerung.maxPolarAngle = THREE.MathUtils.degToRad(60); // nie von unten, nie auf Augenhöhe
    steuerung.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

    let erstesMal = true;
    function groesse() {
      const b = behaelter!.clientWidth;
      const h = behaelter!.clientHeight;
      if (!b || !h) return;
      renderer.setSize(b, h, false);
      kamera.aspect = b / h;
      kamera.updateProjectionMatrix();
      // Abstand so, dass die ganze Wohnung ins Bild passt – auch schmal im Hochformat
      const vFov = THREE.MathUtils.degToRad(kamera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * kamera.aspect);
      const abstand = (radius * 0.95) / Math.sin(Math.min(vFov, hFov) / 2);
      steuerung.minDistance = abstand * 0.45;
      steuerung.maxDistance = abstand * 1.2;
      if (erstesMal) {
        const winkel = THREE.MathUtils.degToRad(45);
        kamera.position.set(0, Math.cos(winkel) * abstand, Math.sin(winkel) * abstand);
        steuerung.target.set(0, 0.3, 0);
        erstesMal = false;
      }
      steuerung.update();
      zeichnen();
    }

    // Nummern über jedem Möbelstück mitführen (an der Stelle des 2D-Pins, auf Höhe der Oberkante)
    const v = new THREE.Vector3();
    function nummernSetzen() {
      const b = behaelter!.clientWidth;
      const h = behaelter!.clientHeight;
      for (const m of moebel) {
        const el = nummerRefs.current.get(m.nr);
        if (!el) continue;
        v.set(px(m.pin.x), m.hoehe_cm * CM, pz(m.pin.y));
        const entfernung = v.distanceTo(kamera.position);
        v.project(kamera);
        const sx = ((v.x + 1) / 2) * b;
        const sy = ((1 - v.y) / 2) * h;
        const sichtbar = v.z < 1 && sx >= 0 && sx <= b && sy >= 0 && sy <= h;
        el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
        el.style.visibility = sichtbar ? "visible" : "hidden";
        // Vordere Nummern liegen über hinteren, die angetippte ganz oben
        el.style.zIndex = String(m.nr === aktivRef.current ? 20000 : Math.round(10000 - entfernung * 100));
      }
    }

    function zeichnen() {
      renderer.render(szene, kamera);
      nummernSetzen();
    }

    faerbenRef.current = (nr) => {
      aktivRef.current = nr;
      for (const [n, mat] of moebelMats) mat.color.copy(n === nr ? farben.aktiv : farben.moebel);
      zeichnen();
    };

    steuerung.addEventListener("change", zeichnen);
    const beobachter = new ResizeObserver(groesse);
    beobachter.observe(behaelter);
    groesse();

    return () => {
      beobachter.disconnect();
      steuerung.removeEventListener("change", zeichnen);
      steuerung.dispose();
      for (const e of entsorgen) e.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      faerbenRef.current = () => {};
    };
  }, [modell, moebel, geht]);

  // Angetipptes Möbelstück rot färben
  useEffect(() => {
    faerbenRef.current(aktivNr);
  }, [aktivNr]);

  // Escape schließt die Anzeige
  useEffect(() => {
    if (aktivNr === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAktivNr(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aktivNr]);

  if (!geht) {
    return (
      <Hinweis
        text="Ihr Gerät kann die 3D-Ansicht leider nicht darstellen."
        onZurueck={onZurueck}
        zurueckText={zurueckText}
      />
    );
  }

  return (
    <>
      <div
        ref={behaelterRef}
        className="relative aspect-[4/5] w-full touch-none overflow-hidden rounded-xl bg-background select-none"
      >
        <div ref={leinwandRef} className="absolute inset-0" />
        <ul aria-label="Möbel">
          {moebel.map((m) => {
            const istAktiv = m.nr === aktivNr;
            return (
              <li
                key={m.id}
                ref={(el) => {
                  if (el) nummerRefs.current.set(m.nr, el);
                  else nummerRefs.current.delete(m.nr);
                }}
                className="invisible absolute top-0 left-0"
              >
                <button
                  type="button"
                  onClick={() => setAktivNr(m.nr)}
                  aria-label={`Nr. ${m.nr}: ${m.name}`}
                  aria-expanded={istAktiv}
                  aria-controls="moebel-anzeige"
                  className="flex size-11 items-center justify-center rounded-full"
                >
                  <span
                    aria-hidden="true"
                    className={
                      istAktiv
                        ? "flex size-8 items-center justify-center rounded-full border-2 border-background bg-accent text-small text-background shadow-md"
                        : "flex size-[26px] items-center justify-center rounded-full border-2 border-background bg-foreground text-small text-background"
                    }
                  >
                    {m.nr}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-4 text-sm text-muted">
        Mit einem Finger drehen, mit zwei Fingern vergrößern.
        {moebel.length > 0 && " Tippen Sie auf eine Nummer, um Foto und Maße zu sehen."}
      </p>

      {/* Platz unter dem Modell, damit man bei offener Anzeige bis ganz nach unten scrollen kann */}
      {aktiv && <div aria-hidden="true" className="h-96" />}

      {aktiv && <MoebelAnzeige moebel={aktiv} onSchliessen={() => setAktivNr(null)} />}
    </>
  );
}

/**
 * Wand ohne Türöffnungen in Stücke zerlegen, als Anteile 0…1 von (x1, y1) nach (x2, y2).
 * Öffnungen stehen als [von, bis] auf der Achse, entlang der die Wand vor allem läuft
 * (x bei eher waagrechten, y bei eher senkrechten Wänden) – bei geraden Wänden wie bisher.
 */
function wandStuecke(w: Wand): [number, number][] {
  const waagrecht = Math.abs(w.x2 - w.x1) >= Math.abs(w.y2 - w.y1);
  const a1 = waagrecht ? w.x1 : w.y1;
  const a2 = waagrecht ? w.x2 : w.y2;
  const anteil = (v: number) => Math.min(1, Math.max(0, (v - a1) / (a2 - a1)));
  const luecken = w.oeffnungen
    .map(([von, bis]) => [anteil(von), anteil(bis)].sort((p, q) => p - q) as [number, number])
    .sort((p, q) => p[0] - q[0]);
  const stuecke: [number, number][] = [];
  let pos = 0;
  for (const [von, bis] of luecken) {
    if (von > pos) stuecke.push([pos, von]);
    pos = Math.max(pos, bis);
  }
  if (pos < 1) stuecke.push([pos, 1]);
  return stuecke;
}

function teilGeometrie(t: Teil, h: number): THREE.BufferGeometry {
  if (t.form === "zylinder") return new THREE.CylinderGeometry(t.r * CM, t.r * CM, h, 40);
  return new THREE.BoxGeometry(t.b * CM, h, t.t * CM);
}
