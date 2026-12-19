"use client";

import Image from "next/image";
import { startTransition, useActionState, useEffect, useEffectEvent, useRef, useState, useTransition, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Move, Plus, Trash2, X } from "lucide-react";
import type { FormZustand } from "@/app/admin/wohnungen/actions";
import { grundrissSpeichern, moebelLoeschen, moebelSpeichern, pinVersetzen } from "@/app/admin/wohnungen/grundriss-actions";
import { FELD_KLASSE, FeldMeldung, Rueckmeldung, SpeichernKnopf } from "@/components/verwaltung/Feld";
import { browserClient } from "@/lib/supabase/browser";
import { GRUNDRISS_MAX_BYTES, GRUNDRISS_TYPEN, MELDUNG, MOEBEL_MELDUNG } from "@/lib/wohnung-verwaltung";

// Abschnitt „Grundriss & Möbel“ (INN-28).
// Der Browser liest Breite und Höhe des Plans aus dem Bild und lädt es direkt in den Dateispeicher „wohnungen“.
// Pins: Die angetippte Stelle wird in Prozent des Plans gemessen und in Plan-Einheiten umgerechnet –
// so sitzt der Pin am Handy und am Desktop an derselben Stelle.

export type VerwaltungsMoebel = {
  id: string;
  nr: number;
  name: string;
  raum: string;
  platz: string;
  breite_cm: number;
  tiefe_cm: number;
  hoehe_cm: number;
  /** Kennung des gewählten Fotos dieser Wohnung, "" = kein Foto */
  foto: string;
  pin: { x: number; y: number };
};

type Plan = { datei: string; breite: number; hoehe: number } | null;

/** Was gerade offen ist: nichts, „Stelle antippen“ (neu oder versetzen) oder das Formular */
type Modus =
  | { art: "ansehen" }
  | { art: "setzen" }
  | { art: "versetzen"; moebel: VerwaltungsMoebel }
  | { art: "formular"; moebel: VerwaltungsMoebel | null; pin: { x: number; y: number } };

const BUCKET = "wohnungen";
const AUSWAHL = "h-14 w-full rounded-full bg-surface px-6 text-body";

/** Breite und Höhe des Plans: bei SVG aus der viewBox oder width/height, sonst aus dem Bild selbst */
async function planGroesse(datei: File): Promise<{ breite: number; hoehe: number } | null> {
  const gueltig = (b: number, h: number) => (b > 0 && h > 0 && Number.isFinite(b) && Number.isFinite(h) ? { breite: b, hoehe: h } : null);

  if (datei.type === "image/svg+xml") {
    const text = await datei.text();
    const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
    if (svg.nodeName.toLowerCase() !== "svg") return null;
    const viewBox = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
    if (viewBox?.length === 4) {
      const g = gueltig(viewBox[2], viewBox[3]);
      if (g) return g;
    }
    const g = gueltig(parseFloat(svg.getAttribute("width") ?? ""), parseFloat(svg.getAttribute("height") ?? ""));
    if (g) return g;
  } else {
    try {
      const bild = await createImageBitmap(datei);
      const g = gueltig(bild.width, bild.height);
      bild.close();
      if (g) return g;
    } catch {
      // weiter mit Image
    }
  }

  const adresse = URL.createObjectURL(datei);
  try {
    const bild = new window.Image();
    bild.src = adresse;
    await bild.decode();
    return gueltig(bild.naturalWidth, bild.naturalHeight);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

export default function GrundrissVerwaltung({
  slug,
  plan,
  moebel,
  raeume,
  fotos,
}: {
  slug: string;
  plan: Plan;
  moebel: VerwaltungsMoebel[];
  raeume: string[];
  fotos: { id: string; raum: string; nr: number }[];
}) {
  const router = useRouter();
  const [modus, setModus] = useState<Modus>({ art: "ansehen" });
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laedt, startLaden] = useTransition();
  // Nach dem Ersetzen hat der Plan dieselbe Adresse – die Zahl zwingt den Browser, ihn neu zu laden
  const [version, setVersion] = useState(0);
  const dateiwahl = useRef<HTMLInputElement>(null);

  // Escape bricht „Stelle antippen“ ab bzw. schließt das Formular
  useEffect(() => {
    if (modus.art === "ansehen") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setModus({ art: "ansehen" });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modus.art]);

  function grundrissGewaehlt(datei: File | undefined) {
    if (dateiwahl.current) dateiwahl.current.value = "";
    if (!datei) return;
    setMeldung(null);
    const endung = GRUNDRISS_TYPEN[datei.type as keyof typeof GRUNDRISS_TYPEN];
    if (!endung) return setMeldung(MOEBEL_MELDUNG.grundrissTyp);
    if (datei.size > GRUNDRISS_MAX_BYTES) return setMeldung(MOEBEL_MELDUNG.grundrissGross);

    startLaden(async () => {
      const groesse = await planGroesse(datei);
      if (!groesse) return setMeldung(MOEBEL_MELDUNG.grundrissGroesse);
      const { error } = await browserClient()
        .storage.from(BUCKET)
        .upload(`${slug}/grundriss.${endung}`, datei, { contentType: datei.type, upsert: true, cacheControl: "60" });
      if (error) {
        console.error("Grundriss nicht hochgeladen:", error.message);
        return setMeldung(MELDUNG.hochladen);
      }
      const { ok } = await grundrissSpeichern(slug, { endung, ...groesse });
      if (!ok) return setMeldung(MELDUNG.fehler);
      setVersion(Date.now());
      setMeldung("Grundriss gespeichert.");
      router.refresh();
    });
  }

  /** Angetippte Stelle → Plan-Einheiten */
  function stelleAngetippt(e: PointerEvent<HTMLDivElement>) {
    if (!plan || (modus.art !== "setzen" && modus.art !== "versetzen")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const anteil = (wert: number) => Math.min(1, Math.max(0, wert));
    const pin = {
      x: Math.round(anteil((e.clientX - r.left) / r.width) * plan.breite * 10) / 10,
      y: Math.round(anteil((e.clientY - r.top) / r.height) * plan.hoehe * 10) / 10,
    };

    if (modus.art === "setzen") {
      setModus({ art: "formular", moebel: null, pin });
      return;
    }
    const versetzt = modus.moebel;
    setModus({ art: "ansehen" });
    startLaden(async () => {
      const { ok } = await pinVersetzen(slug, versetzt.id, pin);
      setMeldung(ok ? `Pin Nr. ${versetzt.nr} versetzt.` : MELDUNG.fehler);
      if (ok) router.refresh();
    });
  }

  async function loeschen(m: VerwaltungsMoebel) {
    if (!window.confirm("Möbelstück wirklich löschen?")) return;
    setModus({ art: "ansehen" });
    startLaden(async () => {
      const { ok } = await moebelLoeschen(slug, m.id);
      setMeldung(ok ? `Nr. ${m.nr} gelöscht.` : MELDUNG.fehler);
      if (ok) router.refresh();
    });
  }

  const antippen = modus.art === "setzen" || modus.art === "versetzen";
  const offen = modus.art === "formular" ? modus : null;
  const gewaehltId = offen?.moebel?.id ?? (modus.art === "versetzen" ? modus.moebel.id : null);
  const links = (x: number) => `${(x / plan!.breite) * 100}%`;
  const oben = (y: number) => `${(y / plan!.hoehe) * 100}%`;
  const planAdresse = plan ? (version ? `${plan.datei}?v=${version}` : plan.datei) : null;

  return (
    <div>
      {!plan ? (
        <p className="mb-4 text-body leading-snug">
          Noch kein Grundriss. Laden Sie ihn als PNG, JPG oder SVG hoch (höchstens 5 MB).
        </p>
      ) : (
        <>
          {antippen ? (
            <div role="status" className="mb-3 flex min-h-14 items-center justify-between gap-3 rounded-full bg-surface pr-1.5 pl-6">
              <p className="text-sm leading-snug">
                {modus.art === "versetzen"
                  ? `Tippen Sie auf die neue Stelle für Nr. ${modus.moebel.nr}.`
                  : "Tippen Sie auf die Stelle des Möbelstücks."}
              </p>
              <button
                type="button"
                onClick={() => setModus({ art: "ansehen" })}
                className="min-h-11 shrink-0 rounded-full px-4 text-sm underline underline-offset-2"
              >
                Abbrechen
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMeldung(null);
                setModus({ art: "setzen" });
              }}
              disabled={laedt || moebel.length >= 99}
              className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-body text-background disabled:opacity-60"
            >
              <Plus aria-hidden="true" size={20} strokeWidth={1.5} />
              Möbelstück hinzufügen
            </button>
          )}

          <div
            className={`relative w-full touch-manipulation ${antippen ? "cursor-crosshair outline-2 outline-offset-2 outline-foreground outline-dashed" : ""}`}
            style={{ aspectRatio: `${plan.breite} / ${plan.hoehe}` }}
            onPointerUp={stelleAngetippt}
          >
            <Image
              src={planAdresse!}
              alt="Grundriss"
              fill
              unoptimized
              sizes="(max-width: 448px) 100vw, 416px"
              className="pointer-events-none select-none"
              draggable={false}
            />
            <ul aria-label="Möbel im Plan">
              {moebel.map((m) => {
                const istGewaehlt = m.id === gewaehltId;
                return (
                  <li
                    key={m.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 ${antippen ? "pointer-events-none" : ""}`}
                    style={{ left: links(m.pin.x), top: oben(m.pin.y), zIndex: istGewaehlt ? 2 : 1 }}
                  >
                    <button
                      type="button"
                      onClick={() => setModus({ art: "formular", moebel: m, pin: m.pin })}
                      aria-label={`Nr. ${m.nr}: ${m.name} bearbeiten`}
                      className="flex size-11 items-center justify-center rounded-full"
                    >
                      <PinPunkt nr={m.nr} aktiv={istGewaehlt} />
                    </button>
                  </li>
                );
              })}
              {offen && !offen.moebel && (
                <li
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: links(offen.pin.x), top: oben(offen.pin.y), zIndex: 3 }}
                >
                  <span className="flex size-11 items-center justify-center">
                    <PinPunkt nr={Math.max(0, ...moebel.map((m) => m.nr)) + 1} aktiv />
                  </span>
                </li>
              )}
            </ul>
          </div>

          <h3 className="mt-6 mb-2 text-body">Möbel</h3>
          {moebel.length === 0 ? (
            <p className="text-body leading-snug">Noch keine Möbel. Tippen Sie auf „Möbelstück hinzufügen“.</p>
          ) : (
            <ul className="border-b border-line">
              {moebel.map((m) => (
                <li key={m.id} className="border-t border-line">
                  <button
                    type="button"
                    onClick={() => setModus({ art: "formular", moebel: m, pin: m.pin })}
                    className="flex min-h-11 w-full items-center py-2 text-left text-sm leading-snug"
                  >
                    {m.nr} · {m.name} · {m.breite_cm} × {m.tiefe_cm} × {m.hoehe_cm} cm
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <label
        className={`mt-6 flex min-h-14 cursor-pointer items-center justify-between rounded-full bg-surface pr-1.5 pl-6 text-body ${laedt ? "opacity-60" : ""}`}
      >
        {laedt ? "Wird gespeichert …" : plan ? "Grundriss ersetzen" : "Grundriss hochladen"}
        <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background">
          <ImagePlus aria-hidden="true" size={20} strokeWidth={1.5} />
        </span>
        <input
          ref={dateiwahl}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,.svg"
          disabled={laedt}
          className="sr-only"
          onChange={(e) => grundrissGewaehlt(e.target.files?.[0])}
        />
      </label>
      {plan && <p className="mt-2 px-6 text-sm leading-snug text-muted">Pins bleiben an derselben Stelle des Bildes.</p>}

      <div className="mt-3">
        {meldung && (meldung.endsWith("gespeichert.") || meldung.endsWith("versetzt.") || meldung.endsWith("gelöscht.") ? (
          <Rueckmeldung text={meldung} />
        ) : (
          <FeldMeldung text={meldung} />
        ))}
      </div>

      {/* Platz unter dem Plan, damit man bei offenem Formular bis ganz nach unten scrollen kann */}
      {offen && <div aria-hidden="true" className="h-[70vh]" />}

      {offen && (
        <MoebelFormular
          // Neuer Schlüssel je Möbelstück bzw. neuer Stelle: das Formular beginnt leer bzw. mit den Werten des Möbelstücks
          key={offen.moebel ? `m-${offen.moebel.id}` : `neu-${offen.pin.x}-${offen.pin.y}`}
          slug={slug}
          moebel={offen.moebel}
          pin={offen.pin}
          raeume={raeume}
          fotos={fotos}
          onSchliessen={() => setModus({ art: "ansehen" })}
          onGespeichert={(text) => {
            setModus({ art: "ansehen" });
            setMeldung(text);
          }}
          onVersetzen={(m) => {
            setMeldung(null);
            setModus({ art: "versetzen", moebel: m });
          }}
          onLoeschen={loeschen}
        />
      )}
    </div>
  );
}

function PinPunkt({ nr, aktiv }: { nr: number; aktiv: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        aktiv
          ? "flex size-8 items-center justify-center rounded-full border-2 border-background bg-accent text-small text-background shadow-md"
          : "flex size-[26px] items-center justify-center rounded-full border-2 border-background bg-foreground text-small text-background"
      }
    >
      {nr}
    </span>
  );
}

/** Formular zum Möbelstück – gleitet von unten herein wie die Anzeige zum Möbelstück auf der öffentlichen Seite */
function MoebelFormular({
  slug,
  moebel,
  pin,
  raeume,
  fotos,
  onSchliessen,
  onGespeichert,
  onVersetzen,
  onLoeschen,
}: {
  slug: string;
  moebel: VerwaltungsMoebel | null;
  pin: { x: number; y: number };
  raeume: string[];
  fotos: { id: string; raum: string; nr: number }[];
  onSchliessen: () => void;
  onGespeichert: (text: string) => void;
  onVersetzen: (m: VerwaltungsMoebel) => void;
  onLoeschen: (m: VerwaltungsMoebel) => void;
}) {
  const start: FormZustand = {
    fehler: {},
    meldung: null,
    werte: moebel
      ? {
          name: moebel.name,
          raum: moebel.raum,
          platz: moebel.platz,
          breite_cm: String(moebel.breite_cm),
          tiefe_cm: String(moebel.tiefe_cm),
          hoehe_cm: String(moebel.hoehe_cm),
          foto: moebel.foto,
        }
      : {},
  };
  const [zustand, absenden, laeuft] = useActionState<FormZustand, FormData>(
    moebelSpeichern.bind(null, slug, moebel?.id ?? null),
    start,
  );
  const erstesFeld = useRef<HTMLInputElement>(null);

  // Gespeichert: Formular schließen, die Seite lädt die Möbel neu (revalidatePath in der Aktion)
  const gespeichert = useEffectEvent(() =>
    onGespeichert(moebel ? `Nr. ${moebel.nr} gespeichert.` : "Möbelstück gespeichert."),
  );
  useEffect(() => {
    if (zustand.meldung === MELDUNG.gespeichert) gespeichert();
  }, [zustand]);

  useEffect(() => {
    erstesFeld.current?.focus({ preventScroll: true });
  }, []);

  const w = zustand.werte;
  const f = zustand.fehler;
  const fehlerId = (feld: string) => (f[feld] ? `moebel-${feld}-meldung` : undefined);
  const massFehler = f.breite_cm || f.tiefe_cm || f.hoehe_cm;

  return (
    <section
      aria-labelledby="moebel-formular-titel"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background px-4 pt-3 pb-6 shadow-[0_-4px_24px_rgb(23_23_23/0.12)]"
    >
      <div className="flex items-center justify-between">
        <h3 id="moebel-formular-titel" className="text-subtitle-mobile leading-tight">
          {moebel ? `Nr. ${moebel.nr} bearbeiten` : "Neues Möbelstück"}
        </h3>
        <button
          type="button"
          onClick={onSchliessen}
          aria-label="Formular schließen"
          className="flex size-11 items-center justify-center rounded-full bg-surface"
        >
          <X aria-hidden="true" size={20} strokeWidth={1.5} />
        </button>
      </div>

      <form
        noValidate
        className="mt-4 space-y-4"
        // Selbst absenden statt action={…}: So leert React das Formular nach einer Meldung nicht – alle Eingaben bleiben stehen
        onSubmit={(e) => {
          e.preventDefault();
          const daten = new FormData(e.currentTarget);
          startTransition(() => absenden(daten));
        }}
      >
        <input type="hidden" name="pin_x" value={pin.x} />
        <input type="hidden" name="pin_y" value={pin.y} />

        <div>
          <label htmlFor="moebel-name" className="mb-2 block px-6 text-sm text-muted">
            Name
          </label>
          <input
            ref={erstesFeld}
            id="moebel-name"
            name="name"
            defaultValue={w.name ?? ""}
            maxLength={80}
            placeholder="z. B. Sofa „Lund“, dreisitzig"
            aria-invalid={f.name ? true : undefined}
            aria-describedby={fehlerId("name")}
            className={FELD_KLASSE}
          />
          <FeldMeldung id="moebel-name-meldung" text={f.name} />
        </div>

        <div>
          <label htmlFor="moebel-raum" className="mb-2 block px-6 text-sm text-muted">
            Raum
          </label>
          <select
            id="moebel-raum"
            name="raum"
            defaultValue={w.raum ?? ""}
            aria-invalid={f.raum ? true : undefined}
            aria-describedby={fehlerId("raum")}
            className={AUSWAHL}
          >
            <option value="">Bitte wählen</option>
            {raeume.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {raeume.length === 0 && (
            <p className="mt-2 px-6 text-sm leading-snug text-muted">Legen Sie zuerst unter „Räume“ Räume an.</p>
          )}
          <FeldMeldung id="moebel-raum-meldung" text={f.raum} />
        </div>

        <div>
          <label htmlFor="moebel-platz" className="mb-2 block px-6 text-sm text-muted">
            Platz
          </label>
          <input
            id="moebel-platz"
            name="platz"
            defaultValue={w.platz ?? ""}
            maxLength={80}
            placeholder="z. B. an der langen Wand"
            aria-invalid={f.platz ? true : undefined}
            aria-describedby={fehlerId("platz")}
            className={FELD_KLASSE}
          />
          <FeldMeldung id="moebel-platz-meldung" text={f.platz} />
        </div>

        <fieldset>
          <legend className="mb-2 px-6 text-sm text-muted">Maße: Breite × Tiefe × Höhe</legend>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["breite_cm", "Breite"],
                ["tiefe_cm", "Tiefe"],
                ["hoehe_cm", "Höhe"],
              ] as const
            ).map(([feld, label]) => (
              <div key={feld} className="relative">
                <label htmlFor={`moebel-${feld}`} className="sr-only">
                  {label} in cm
                </label>
                <input
                  id={`moebel-${feld}`}
                  name={feld}
                  defaultValue={w[feld] ?? ""}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  placeholder={label}
                  aria-invalid={f[feld] ? true : undefined}
                  aria-describedby={massFehler ? "moebel-mass-meldung" : undefined}
                  className="h-14 w-full rounded-full bg-surface pr-10 pl-4 text-body placeholder:text-sm placeholder:text-muted"
                />
                <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted">
                  cm
                </span>
              </div>
            ))}
          </div>
          <FeldMeldung id="moebel-mass-meldung" text={massFehler} />
        </fieldset>

        <div>
          <label htmlFor="moebel-foto" className="mb-2 block px-6 text-sm text-muted">
            Foto
          </label>
          <select
            id="moebel-foto"
            name="foto"
            defaultValue={w.foto ?? ""}
            aria-invalid={f.foto ? true : undefined}
            aria-describedby={fehlerId("foto")}
            className={AUSWAHL}
          >
            <option value="">Kein Foto</option>
            {fotos.map((foto) => (
              <option key={foto.id} value={foto.id}>
                Foto {foto.nr} · {foto.raum}
              </option>
            ))}
          </select>
          <FeldMeldung id="moebel-foto-meldung" text={f.foto} />
        </div>

        {zustand.meldung && zustand.meldung !== MELDUNG.gespeichert && <FeldMeldung text={zustand.meldung} />}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <SpeichernKnopf laeuft={laeuft} />
          {moebel && (
            <>
              <button
                type="button"
                onClick={() => onVersetzen(moebel)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-body"
              >
                <Move aria-hidden="true" size={18} strokeWidth={1.5} />
                Pin versetzen
              </button>
              <button
                type="button"
                onClick={() => onLoeschen(moebel)}
                className="inline-flex min-h-11 items-center gap-2 px-2 text-body text-muted hover:text-foreground"
              >
                <Trash2 aria-hidden="true" size={18} strokeWidth={1.5} />
                Löschen
              </button>
            </>
          )}
        </div>
      </form>
    </section>
  );
}
