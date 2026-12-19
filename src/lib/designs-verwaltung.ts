import "server-only";
import { istStil, stilIds, stilName, type EinrichtungsStil, type Stil } from "@/lib/redesign";
import { grenzen } from "@/lib/kostenbremse";
import type { pruefeAdmin } from "@/lib/admin";

// Designs prüfen (INN-29): alle KI-Bilder je Wohnung und Foto, auch ausgeblendete, und die Zahlen der Nutzung.
// Gelesen wird mit Sofies Anmeldung – die Regeln „Admin liest alle Designs“ und „Admin liest Nutzung“ (ist_admin()) lassen das zu.

type Zugang = Awaited<ReturnType<typeof pruefeAdmin>>;

const DESIGNS = "designs";
const FOTOS = "wohnungen";

export type DesignKarte = {
  id: string;
  stil: Stil;
  stilName: string;
  bild: string;
  sichtbar: boolean;
  /** Eigener Wunsch (INN-30) – dann steht er unter dem Stilnamen */
  wunsch: string | null;
};

export type FotoReihe = {
  id: string;
  raum: string;
  /** Adresse des Originalfotos (für den Regler) */
  datei: string;
  /** Darf hier neu erzeugt werden? Nur Redesign-Fotos veröffentlichter Wohnungen mit Raumtyp und festen Teilen */
  kannErzeugen: boolean;
  /** Sichtbare Bilder zuerst (neueste zuerst), ausgeblendete am Ende */
  designs: DesignKarte[];
  /** Einrichtungsstile ohne sichtbares Bild – „Fehlende Stile erzeugen“ füllt sie (ohne „Raum leeren“) */
  fehlend: EinrichtungsStil[];
};

export type WohnungGruppe = { slug: string; titel: string; veroeffentlicht: boolean; fotos: FotoReihe[] };

export type Nutzung = { heute: number; dreissigTage: number; grenzeTag: number };

type FotoZeile = {
  id: string;
  raum: string;
  pfad: string;
  redesign: boolean;
  raumtyp: string | null;
  keep: string | null;
  reihenfolge: number;
};
type WohnungZeile = { slug: string; titel: string; veroeffentlicht: boolean; fotos: FotoZeile[] };
type DesignZeile = {
  id: string;
  foto_id: string;
  stil: string;
  wunsch: string | null;
  bild_pfad: string;
  sichtbar: boolean;
  erstellt_am: string;
};

/** Alle Wohnungen mit ihren Redesign-Fotos und allen Designs. null, wenn die Datenbank nicht antwortet. */
export async function ladeDesignUebersicht(supabase: Zugang): Promise<WohnungGruppe[] | null> {
  const [wohnungen, designs] = await Promise.all([
    supabase
      .from("wohnungen")
      .select("slug, titel, veroeffentlicht, fotos(id, raum, pfad, redesign, raumtyp, keep, reihenfolge)")
      .order("erstellt_am", { ascending: true })
      .order("reihenfolge", { referencedTable: "fotos" })
      .returns<WohnungZeile[]>(),
    supabase
      .from("designs")
      .select("id, foto_id, stil, wunsch, bild_pfad, sichtbar, erstellt_am")
      .order("erstellt_am", { ascending: false })
      .returns<DesignZeile[]>(),
  ]);
  if (wohnungen.error || designs.error) {
    console.error("Designs: nicht lesbar:", wohnungen.error?.code ?? designs.error?.code);
    return null;
  }

  const jeFoto = new Map<string, DesignZeile[]>();
  for (const d of designs.data) jeFoto.set(d.foto_id, [...(jeFoto.get(d.foto_id) ?? []), d]);

  return wohnungen.data.map((w) => ({
    slug: w.slug,
    titel: w.titel,
    veroeffentlicht: w.veroeffentlicht,
    fotos: w.fotos
      // Küche, Flur …: Fotos ohne Redesign zeigen wir nur, wenn es trotzdem Bilder dazu gibt
      .filter((f) => f.redesign || jeFoto.has(f.id))
      .map((f) => {
        const zeilen = jeFoto.get(f.id) ?? [];
        const karten = zeilen
          .filter((d) => istStil(d.stil))
          .map((d) => ({
            id: d.id,
            stil: d.stil as Stil,
            stilName: stilName(d.stil as Stil),
            bild: supabase.storage.from(DESIGNS).getPublicUrl(d.bild_pfad).data.publicUrl,
            sichtbar: d.sichtbar,
            wunsch: d.wunsch,
          }));
        const sichtbareStile = new Set(karten.filter((k) => k.sichtbar && !k.wunsch).map((k) => k.stil));
        return {
          id: f.id,
          raum: f.raum,
          datei: supabase.storage.from(FOTOS).getPublicUrl(f.pfad).data.publicUrl,
          kannErzeugen: w.veroeffentlicht && f.redesign && !!f.raumtyp && !!f.keep,
          designs: [...karten.filter((k) => k.sichtbar), ...karten.filter((k) => !k.sichtbar)],
          fehlend: stilIds.filter((s) => !sichtbareStile.has(s)),
        };
      }),
  }));
}

function tagInWien(vorTagen = 0) {
  const datum = new Date(Date.now() - vorTagen * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(datum);
}

/** Neue Bilder heute und in den letzten 30 Tagen (heute mitgezählt). null, wenn die Datenbank nicht antwortet. */
export async function ladeNutzung(supabase: Zugang): Promise<Nutzung | null> {
  const [heute, dreissig] = await Promise.all([
    supabase.from("ki_nutzung").select("id", { count: "exact", head: true }).eq("tag", tagInWien()),
    supabase.from("ki_nutzung").select("id", { count: "exact", head: true }).gte("tag", tagInWien(29)),
  ]);
  if (heute.error || dreissig.error || heute.count === null || dreissig.count === null) {
    console.error("Designs: Nutzung nicht lesbar:", heute.error?.code ?? dreissig.error?.code);
    return null;
  }
  return { heute: heute.count, dreissigTage: dreissig.count, grenzeTag: grenzen().tag };
}
