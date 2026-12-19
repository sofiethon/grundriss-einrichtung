"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { MoebelAnzeige } from "@/components/Grundriss";
import RundblickLaedt from "@/components/RundblickLaedt";
import type { Wohnung } from "@/lib/wohnung";
import type { Rundblick as RundblickDaten } from "@/lib/wohnung-3d";

// Rundblick (INN-13): Rundum-Bild eines Raums auf Augenhöhe, gerendert in Rhino/Enscape.
// Mit einem Finger umsehen, mit zwei Fingern vergrößern. Die Nummern rechnet die App aus
// Standpunkt und Lage der Möbel im Plan – dieselbe Anzeige wie im 2D-Grundriss.

const CM = 0.01; // Plan-Einheit (cm) → Meter in der Szene
const NEIGUNG_MAX = 80; // Grad nach oben / unten
const FOV_MIN = 40;
const FOV_MAX = 85;
const TIPP_WEG_PX = 8; // weniger Weg und …
const TIPP_ZEIT_MS = 300; // … kürzer als das gilt als Tippen, sonst als Ziehen

export type Ausweichgrund = "langsam" | "fehlt";

type Ladezustand = { art: "laedt"; anteil: number | null } | { art: "fertig"; textur: THREE.Texture };

export default function Rundblick({
  wohnung,
  rundblick,
  onZurueck,
  onAusweichen,
  onBereit,
}: {
  wohnung: Wohnung;
  rundblick: RundblickDaten;
  onZurueck: () => void;
  onAusweichen: (grund: Ausweichgrund) => void;
  /** Bild ist da – die Zeitgrenze von 10 s (in WohnungAnsicht) gilt nicht mehr */
  onBereit: () => void;
}) {
  const [laden, setLaden] = useState<Ladezustand>({ art: "laedt", anteil: null });
  const [aktivNr, setAktivNr] = useState<number | null>(null);
  const behaelterRef = useRef<HTMLDivElement>(null);
  const leinwandRef = useRef<HTMLDivElement>(null);
  const nummerRefs = useRef(new Map<number, HTMLLIElement>());
  const gezogenRef = useRef(false);
  const aktivRef = useRef<number | null>(null);
  const zeichnenRef = useRef<() => void>(() => {});
  // Ausweichen nur über eine Ref aufrufen, damit ein neuer Funktionswert das Laden nicht neu startet
  const ausweichenRef = useRef(onAusweichen);
  const bereitRef = useRef(onBereit);
  useEffect(() => {
    ausweichenRef.current = onAusweichen;
    bereitRef.current = onBereit;
  });

  const moebel = wohnung.moebel.filter((m) => m.raum === rundblick.raum);
  const aktiv = moebel.find((m) => m.nr === aktivNr) ?? null;

  // Bild laden, mit Fortschritt. Die Zeitgrenze zählt WohnungAnsicht ab dem Tipp auf „3D“;
  // läuft sie ab, verschwindet diese Ansicht, und das Laden wird hier abgebrochen.
  useEffect(() => {
    const abbruch = new AbortController();
    let adresse: string | null = null;

    (async () => {
      try {
        const antwort = await fetch(rundblick.bild, { signal: abbruch.signal });
        if (!antwort.ok || !antwort.body) throw new Error(`HTTP ${antwort.status}`);
        const gesamt = Number(antwort.headers.get("content-length")) || 0;
        const leser = antwort.body.getReader();
        const teile: Uint8Array<ArrayBuffer>[] = [];
        let geladen = 0;
        for (;;) {
          const { done, value } = await leser.read();
          if (done) break;
          teile.push(value);
          geladen += value.length;
          if (gesamt) setLaden({ art: "laedt", anteil: Math.min(geladen / gesamt, 1) });
        }
        adresse = URL.createObjectURL(new Blob(teile, { type: "image/jpeg" }));
        const textur = await new THREE.TextureLoader().loadAsync(adresse);
        if (abbruch.signal.aborted) {
          textur.dispose();
          throw new Error("abgebrochen");
        }
        textur.colorSpace = THREE.SRGBColorSpace;
        bereitRef.current();
        setLaden({ art: "fertig", textur });
      } catch {
        // Abgebrochen heißt: Ansicht wurde verlassen oder ist zu langsam – darum kümmert sich WohnungAnsicht
        if (!abbruch.signal.aborted) ausweichenRef.current("fehlt");
      } finally {
        if (adresse) URL.revokeObjectURL(adresse);
      }
    })();

    return () => abbruch.abort();
  }, [rundblick.bild]);

  // Szene aufbauen, sobald das Bild da ist
  const textur = laden.art === "fertig" ? laden.textur : null;
  useEffect(() => {
    const behaelter = behaelterRef.current;
    const leinwand = leinwandRef.current;
    if (!textur || !behaelter || !leinwand) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      queueMicrotask(() => ausweichenRef.current("fehlt"));
      return;
    }
    if (renderer.capabilities.maxTextureSize < (textur.image as HTMLImageElement).width) {
      renderer.dispose();
      queueMicrotask(() => ausweichenRef.current("fehlt"));
      return;
    }
    // Schärfer zur Decke und zum Boden hin, wo das Rundum-Bild stark gestaucht ist
    textur.anisotropy = renderer.capabilities.getMaxAnisotropy();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className = "block size-full";
    renderer.domElement.setAttribute("aria-hidden", "true");
    leinwand.append(renderer.domElement);

    // Standpunkt liegt im Ursprung; x = Plan nach rechts, z = Plan nach unten, y = nach oben
    const szene = new THREE.Scene();
    const kugelGeo = new THREE.SphereGeometry(50, 64, 32);
    kugelGeo.scale(-1, 1, 1); // Innenseite der Kugel zeigen
    const kugelMat = new THREE.MeshBasicMaterial({ map: textur });
    const kugel = new THREE.Mesh(kugelGeo, kugelMat);
    // Die Bildmitte zeigt ohne Drehung nach −x; so drehen, dass sie in blick_grad zeigt
    kugel.rotation.y = -THREE.MathUtils.degToRad(rundblick.blick_grad + 90);
    szene.add(kugel);

    const kamera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
    let gier = rundblick.blick_grad; // Grad, im Uhrzeigersinn von „Plan oben“
    let neigung = 0;
    const ziel = new THREE.Vector3();
    function ausrichten() {
      const g = THREE.MathUtils.degToRad(gier);
      const n = THREE.MathUtils.degToRad(neigung);
      ziel.set(Math.sin(g) * Math.cos(n), Math.sin(n), -Math.cos(g) * Math.cos(n));
      kamera.lookAt(ziel);
    }

    // Nummern an der Stelle des 2D-Pins, auf Höhe der Oberkante
    const v = new THREE.Vector3();
    function nummernSetzen() {
      const b = behaelter!.clientWidth;
      const h = behaelter!.clientHeight;
      for (const m of moebel) {
        const el = nummerRefs.current.get(m.nr);
        if (!el) continue;
        v.set((m.pin.x - rundblick.x) * CM, (m.hoehe_cm - rundblick.kamerahoehe_cm) * CM, (m.pin.y - rundblick.y) * CM);
        const entfernung = v.length();
        v.project(kamera);
        const sx = ((v.x + 1) / 2) * b;
        const sy = ((1 - v.y) / 2) * h;
        const sichtbar = v.z < 1 && sx >= 0 && sx <= b && sy >= 0 && sy <= h;
        el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
        el.style.visibility = sichtbar ? "visible" : "hidden";
        el.style.zIndex = String(m.nr === aktivRef.current ? 20000 : Math.round(10000 - entfernung * 100));
      }
    }

    let geplant = false;
    function zeichnen() {
      if (geplant) return;
      geplant = true;
      requestAnimationFrame(() => {
        geplant = false;
        ausrichten();
        renderer.render(szene, kamera);
        nummernSetzen();
      });
    }
    zeichnenRef.current = zeichnen;

    function groesse() {
      const b = behaelter!.clientWidth;
      const h = behaelter!.clientHeight;
      if (!b || !h) return;
      renderer.setSize(b, h, false);
      kamera.aspect = b / h;
      kamera.updateProjectionMatrix();
      zeichnen();
    }

    // Zeiger: ein Finger zum Umsehen, zwei Finger zum Vergrößern; kurzer Tipp ins Bild schließt die Anzeige
    const zeiger = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, zeit: 0 };
    let pinchAbstand = 0;
    let pinchFov = kamera.fov;

    function abstand() {
      const [a, b] = [...zeiger.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    }
    function onDown(e: PointerEvent) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (zeiger.size === 1) {
        start = { x: e.clientX, y: e.clientY, zeit: performance.now() };
        gezogenRef.current = false;
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      } else if (zeiger.size === 2) {
        gezogenRef.current = true;
        pinchAbstand = abstand();
        pinchFov = kamera.fov;
      }
    }
    function onMove(e: PointerEvent) {
      const alt = zeiger.get(e.pointerId);
      if (!alt) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (zeiger.size >= 2) {
        if (pinchAbstand > 0) {
          kamera.fov = THREE.MathUtils.clamp((pinchFov * pinchAbstand) / abstand(), FOV_MIN, FOV_MAX);
          kamera.updateProjectionMatrix();
          zeichnen();
        }
        return;
      }
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > TIPP_WEG_PX) gezogenRef.current = true;
      if (!gezogenRef.current) return;
      // Das Bild „anfassen“: Ziehen nach rechts dreht den Blick nach links
      const gradProPx = kamera.fov / behaelter!.clientHeight;
      gier = (gier - (e.clientX - alt.x) * gradProPx + 360) % 360;
      neigung = THREE.MathUtils.clamp(neigung + (e.clientY - alt.y) * gradProPx, -NEIGUNG_MAX, NEIGUNG_MAX);
      zeichnen();
    }
    function onUp(e: PointerEvent) {
      if (!zeiger.delete(e.pointerId)) return;
      if (zeiger.size === 1) {
        // Ein Finger bleibt nach dem Vergrößern liegen: von dort weiter umsehen, nicht springen
        pinchAbstand = 0;
        return;
      }
      if (zeiger.size > 0) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const kurz = performance.now() - start.zeit < TIPP_ZEIT_MS;
      const aufNummer = (e.target as Element | null)?.closest?.("button");
      if (e.type === "pointerup" && !gezogenRef.current && kurz && !aufNummer) setAktivNr(null);
    }
    behaelter.addEventListener("pointerdown", onDown);
    const beobachter = new ResizeObserver(groesse);
    beobachter.observe(behaelter);
    groesse();

    return () => {
      beobachter.disconnect();
      behaelter.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      kugelGeo.dispose();
      kugelMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      zeichnenRef.current = () => {};
    };
    // moebel ergibt sich aus wohnung und rundblick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textur, wohnung, rundblick]);

  // Textur freigeben, wenn die Ansicht verlassen wird
  useEffect(() => () => textur?.dispose(), [textur]);

  // Angetippte Nummer nach vorne holen
  useEffect(() => {
    aktivRef.current = aktivNr;
    zeichnenRef.current();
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

  if (laden.art === "laedt") return <RundblickLaedt anteil={laden.anteil} onZurueck={onZurueck} />;

  return (
    <>
      <div
        ref={behaelterRef}
        // isolate: die Nummern bleiben in ihrer eigenen Ebene und liegen nie über der Anzeige
        className="relative isolate aspect-[4/5] w-full touch-none overflow-hidden rounded-xl bg-surface select-none"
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
                  onClick={() => {
                    // Wer über eine Nummer zieht, sieht sich um – das zählt nicht als Tippen
                    if (!gezogenRef.current) setAktivNr(m.nr);
                  }}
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
        Mit einem Finger umsehen, mit zwei Fingern vergrößern. Tippen Sie auf eine Nummer, um Foto und Maße zu sehen.
      </p>

      {aktiv && <div aria-hidden="true" className="h-96" />}

      {aktiv && <MoebelAnzeige moebel={aktiv} onSchliessen={() => setAktivNr(null)} />}
    </>
  );
}
