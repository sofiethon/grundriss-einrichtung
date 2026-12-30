import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { istRedesignFoto, type Foto, type RedesignFoto, type Wohnung } from "@/lib/wohnung";

// Wohnungen aus der Datenbank (INN-26).
// Gelesen wird mit dem Publishable Key und ohne Anmeldung: Die Regeln der Datenbank geben nur heraus,
// was zu einer veröffentlichten Wohnung gehört. Eine unveröffentlichte Wohnung sieht darum aus wie keine.

const BUCKET = "wohnungen";

function lesezugang() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    console.error("Wohnung: NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY fehlt.");
    return null;
  }
  return createClient(url, publishableKey, { auth: { persistSession: false } });
}

type Zugang = NonNullable<ReturnType<typeof lesezugang>>;

/** Öffentliche Adresse einer Datei im Dateispeicher „wohnungen“ */
function adresse(supabase: Zugang, pfad: string) {
  return supabase.storage.from(BUCKET).getPublicUrl(pfad).data.publicUrl;
}

type Zeile = {
  slug: string;
  titel: string;
  adresse: string | null;
  zimmer: number;
  flaeche_m2: number;
  grundriss_pfad: string | null;
  grundriss_breite: number;
  grundriss_hoehe: number;
  beispiel: boolean;
  inseriert: boolean;
  raeume: { name: string; flaeche_m2: number | null; label_x: number | null; label_y: number | null }[];
  fotos: {
    id: string;
    raum: string;
    pfad: string;
    zustand: Foto["zustand"];
    redesign: boolean;
    raumtyp: Foto["raumtyp"];
    keep: string | null;
  }[];
  moebel: {
    id: string;
    nr: number;
    name: string;
    raum: string;
    platz: string | null;
    breite_cm: number;
    tiefe_cm: number;
    hoehe_cm: number;
    foto_pfad: string | null;
    pin_x: number;
    pin_y: number;
  }[];
};

const SPALTEN = `slug, titel, adresse, zimmer, flaeche_m2, grundriss_pfad, grundriss_breite, grundriss_hoehe, beispiel, inseriert,
  raeume (name, flaeche_m2, label_x, label_y, reihenfolge),
  fotos (id, raum, pfad, zustand, redesign, raumtyp, keep, reihenfolge),
  moebel (id, nr, name, raum, platz, breite_cm, tiefe_cm, hoehe_cm, foto_pfad, pin_x, pin_y)`;

function alsWohnung(supabase: Zugang, z: Zeile): Wohnung {
  return {
    id: z.slug,
    titel: z.titel,
    zimmer: z.zimmer,
    flaeche_m2: Number(z.flaeche_m2),
    adresse: z.adresse,
    beispiel: z.beispiel,
    inseriert: z.inseriert,
    grundriss: z.grundriss_pfad ? adresse(supabase, z.grundriss_pfad) : null,
    grundriss_breite: Number(z.grundriss_breite),
    grundriss_hoehe: Number(z.grundriss_hoehe),
    raeume: z.raeume.map((r) => ({
      name: r.name,
      flaeche_m2: r.flaeche_m2 === null ? null : Number(r.flaeche_m2),
      beschriftung: r.label_x !== null && r.label_y !== null ? { x: Number(r.label_x), y: Number(r.label_y) } : null,
    })),
    fotos: z.fotos.map((f) => ({
      id: f.id,
      datei: adresse(supabase, f.pfad),
      pfad: f.pfad,
      raum: f.raum,
      zustand: f.zustand,
      redesign: f.redesign,
      raumtyp: f.raumtyp,
      keep: f.keep,
    })),
    moebel: z.moebel.map((m) => ({
      id: m.id,
      nr: m.nr,
      name: m.name,
      raum: m.raum,
      platz: m.platz ?? "",
      breite_cm: m.breite_cm,
      tiefe_cm: m.tiefe_cm,
      hoehe_cm: m.hoehe_cm,
      foto: m.foto_pfad ? adresse(supabase, m.foto_pfad) : null,
      pin: { x: Number(m.pin_x), y: Number(m.pin_y) },
    })),
  };
}

/**
 * Eine veröffentlichte Wohnung über ihren slug.
 * null = gibt es nicht (oder nicht veröffentlicht); "fehler" = Datenbank nicht erreichbar.
 * Wird bei jedem Aufruf frisch gelesen, damit eine Änderung im Dashboard sofort ankommt.
 */
export const ladeWohnung = cache(async (slug: string): Promise<Wohnung | null | "fehler"> => {
  await connection();
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const supabase = lesezugang();
  if (!supabase) return "fehler";

  const { data, error } = await supabase
    .from("wohnungen")
    .select(SPALTEN)
    .eq("slug", slug)
    .order("reihenfolge", { referencedTable: "raeume" })
    .order("reihenfolge", { referencedTable: "fotos" })
    .order("nr", { referencedTable: "moebel" })
    .maybeSingle<Zeile>();
  if (error) {
    console.error("Wohnung: nicht lesbar:", error.code, error.message);
    return "fehler";
  }
  return data ? alsWohnung(supabase, data) : null;
});

/** Eine Wohnung als Karte bei den Referenzen der Startseite (INN-62) */
export type Projekt = {
  slug: string;
  titel: string;
  zimmer: number;
  flaeche_m2: number;
  beispiel: boolean;
  inseriert: boolean;
  /** Erstes Foto der Wohnung als Vorschau; null, wenn sie noch keins hat */
  foto: string | null;
};

/**
 * Alle veröffentlichten Wohnungen für die Referenzen: zuerst meine eigenen, die Beispielwohnung zuletzt.
 * Ohne Anmeldung gibt die Datenbank ohnehin nur veröffentlichte heraus; der Filter macht es zusätzlich sichtbar.
 * "fehler" = Datenbank nicht erreichbar.
 */
export async function ladeProjekte(): Promise<Projekt[] | "fehler"> {
  await connection();
  const supabase = lesezugang();
  if (!supabase) return "fehler";

  const { data, error } = await supabase
    .from("wohnungen")
    .select("slug, titel, zimmer, flaeche_m2, beispiel, inseriert, fotos (pfad, reihenfolge)")
    .eq("veroeffentlicht", true)
    .order("beispiel")
    .order("titel")
    .order("reihenfolge", { referencedTable: "fotos" })
    .limit(1, { referencedTable: "fotos" })
    .overrideTypes<
      { slug: string; titel: string; zimmer: number; flaeche_m2: number; beispiel: boolean; inseriert: boolean; fotos: { pfad: string }[] }[],
      { merge: false }
    >();
  if (error) {
    console.error("Projekte: nicht lesbar:", error.code, error.message);
    return "fehler";
  }
  return data
    .map((z) => ({
      slug: z.slug,
      titel: z.titel,
      zimmer: z.zimmer,
      flaeche_m2: Number(z.flaeche_m2),
      beispiel: z.beispiel,
      inseriert: z.inseriert,
      foto: z.fotos[0] ? adresse(supabase, z.fotos[0].pfad) : null,
    }))
    // Nach Nummer statt nach Alphabet: „Top 3“ vor „Top 12“ (die Datenbank sortiert „Top 12“ vor „Top 3“)
    .sort((a, b) => Number(a.beispiel) - Number(b.beispiel) || a.titel.localeCompare(b.titel, "de", { numeric: true }));
}

/** Wie ladeWohnung, aber „nicht erreichbar“ zählt als „gibt es nicht“ – für Stellen ohne eigene Fehlermeldung. */
export async function findeWohnung(slug: string): Promise<Wohnung | null> {
  const wohnung = await ladeWohnung(slug);
  return wohnung === "fehler" ? null : wohnung;
}

/**
 * Sucht ein Redesign-Foto über seinen Namen – nur Fotos veröffentlichter Wohnungen aus der Datenbank.
 * null, wenn es das Foto nicht gibt, es nicht fürs Redesign taugt, raumtyp/keep fehlen
 * oder die Wohnung nicht mehr inseriert ist (bisherige Projekte haben keine KI-Bilder).
 */
export async function findeRedesignFoto(
  fotoId: string,
): Promise<{ wohnung: Wohnung; foto: RedesignFoto } | null | "fehler"> {
  if (!/^[a-z0-9-]{1,60}$/.test(fotoId)) return null;
  const supabase = lesezugang();
  if (!supabase) return "fehler";

  const { data, error } = await supabase
    .from("fotos")
    .select("wohnung_slug")
    .eq("id", fotoId)
    .maybeSingle<{ wohnung_slug: string }>();
  if (error) {
    console.error("Wohnung: Foto nicht lesbar:", error.code, error.message);
    return "fehler";
  }
  if (!data) return null;

  const wohnung = await ladeWohnung(data.wohnung_slug);
  if (wohnung === "fehler") return "fehler";
  const foto = wohnung?.fotos.find((f) => f.id === fotoId);
  return wohnung?.inseriert && foto && istRedesignFoto(foto) ? { wohnung, foto } : null;
}

/** Lädt das Original eines Fotos aus dem Dateispeicher „wohnungen“ dieses Projekts – nie von einer anderen Adresse. */
export async function ladeFotoDatei(foto: Foto): Promise<Buffer> {
  const supabase = lesezugang();
  if (!supabase) throw new Error("Supabase-Zugang fehlt.");
  const antwort = await fetch(adresse(supabase, foto.pfad), { cache: "no-store" });
  if (!antwort.ok) throw new Error(`Foto nicht ladbar (${antwort.status}).`);
  return Buffer.from(await antwort.arrayBuffer());
}
