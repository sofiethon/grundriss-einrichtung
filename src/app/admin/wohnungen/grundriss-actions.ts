"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormZustand } from "@/app/admin/wohnungen/actions";
import { pruefeAdmin } from "@/lib/admin";
import { SLUG_MUSTER } from "@/lib/slug";
import { MELDUNG, MOEBEL_MELDUNG, feldFehler, moebelSchema } from "@/lib/wohnung-verwaltung";

// Abschnitt „Grundriss & Möbel“ (INN-28). Wie in INN-27: zuerst prüfen, ob Sofie angemeldet ist (pruefeAdmin),
// dann die Eingaben mit zod. Geschrieben wird mit ihrer Anmeldung – die Regeln der Datenbank lassen nur Admins schreiben.
// Jede Abfrage nennt zusätzlich die Wohnung, damit nie ein Möbelstück einer anderen Wohnung geändert wird.

const BUCKET = "wohnungen";
const MOEBEL_ID = /^[a-zA-Z0-9-]{1,60}$/;

function pruefeSlug(slug: unknown): asserts slug is string {
  if (typeof slug !== "string" || !SLUG_MUSTER.test(slug)) throw new Error("Ungültige Wohnung.");
}

function pfadeNeuLaden(slug: string) {
  revalidatePath(`/admin/wohnungen/${slug}`);
  revalidatePath(`/wohnung/${slug}`);
  revalidatePath(`/wohnung/${slug}/redesign`);
}

type Plan = { grundriss_pfad: string | null; grundriss_breite: number; grundriss_hoehe: number };

async function ladePlan(supabase: Awaited<ReturnType<typeof pruefeAdmin>>, slug: string) {
  const { data } = await supabase
    .from("wohnungen")
    .select("grundriss_pfad, grundriss_breite, grundriss_hoehe")
    .eq("slug", slug)
    .maybeSingle<Plan>();
  return data ? { ...data, grundriss_breite: Number(data.grundriss_breite), grundriss_hoehe: Number(data.grundriss_hoehe) } : null;
}

const groesseSchema = z.object({
  endung: z.enum(["png", "jpg", "svg"]),
  breite: z.number().positive().max(100_000),
  hoehe: z.number().positive().max(100_000),
});

/**
 * Nach dem Hochladen: Pfad und Größe des Plans speichern. Die Datei hat der Browser schon unter
 * „[wohnung]/grundriss.[endung]“ abgelegt. Wird ein Plan ersetzt, rücken Pins und Raumbeschriftungen
 * im selben Verhältnis mit, damit sie an derselben Stelle des Bildes bleiben.
 */
export async function grundrissSpeichern(
  slug: string,
  eingabe: { endung: string; breite: number; hoehe: number },
): Promise<{ ok: boolean }> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  const g = groesseSchema.safeParse(eingabe);
  if (!g.success) return { ok: false };

  const plan = await ladePlan(supabase, slug);
  if (!plan) return { ok: false };

  const pfad = `${slug}/grundriss.${g.data.endung}`;
  // Nur speichern, wenn die Datei wirklich im Dateispeicher liegt
  const { data: dateien } = await supabase.storage.from(BUCKET).list(slug, { search: `grundriss.${g.data.endung}` });
  if (!dateien?.some((d) => d.name === `grundriss.${g.data.endung}`)) return { ok: false };

  const { error } = await supabase
    .from("wohnungen")
    .update({ grundriss_pfad: pfad, grundriss_breite: g.data.breite, grundriss_hoehe: g.data.hoehe })
    .eq("slug", slug);
  if (error) {
    console.error("Grundriss nicht gespeichert:", error.code, error.message);
    return { ok: false };
  }

  if (plan.grundriss_pfad) {
    const fx = g.data.breite / plan.grundriss_breite;
    const fy = g.data.hoehe / plan.grundriss_hoehe;
    if (fx !== 1 || fy !== 1) {
      const [{ data: moebel }, { data: raeume }] = await Promise.all([
        supabase.from("moebel").select("id, pin_x, pin_y").eq("wohnung_slug", slug),
        supabase.from("raeume").select("id, label_x, label_y").eq("wohnung_slug", slug).not("label_x", "is", null),
      ]);
      for (const m of moebel ?? []) {
        await supabase
          .from("moebel")
          .update({ pin_x: Number(m.pin_x) * fx, pin_y: Number(m.pin_y) * fy })
          .eq("id", m.id)
          .eq("wohnung_slug", slug);
      }
      for (const r of raeume ?? []) {
        if (r.label_y === null) continue;
        await supabase
          .from("raeume")
          .update({ label_x: Number(r.label_x) * fx, label_y: Number(r.label_y) * fy })
          .eq("id", r.id)
          .eq("wohnung_slug", slug);
      }
    }
    // Alte Datei mit anderer Endung entfernen
    if (plan.grundriss_pfad !== pfad) await supabase.storage.from(BUCKET).remove([plan.grundriss_pfad]);
  }

  pfadeNeuLaden(slug);
  return { ok: true };
}

const text = (formData: FormData, feld: string) => String(formData.get(feld) ?? "");

/**
 * Formular zum Möbelstück: neu anlegen (id = null) oder ändern.
 * Neue Möbel bekommen die nächste freie Nummer; die Nummern der anderen bleiben.
 */
export async function moebelSpeichern(
  slug: string,
  id: string | null,
  _vorher: FormZustand,
  formData: FormData,
): Promise<FormZustand> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  if (id !== null && !MOEBEL_ID.test(id)) return { fehler: {}, meldung: MELDUNG.fehler, werte: {} };

  const werte = Object.fromEntries(
    ["name", "raum", "platz", "breite_cm", "tiefe_cm", "hoehe_cm", "foto", "pin_x", "pin_y"].map((f) => [f, text(formData, f)]),
  );
  const eingabe = moebelSchema.safeParse(werte);
  if (!eingabe.success) return { fehler: feldFehler(eingabe.error), meldung: null, werte };
  const m = eingabe.data;

  const [plan, { data: raum }, { data: foto }] = await Promise.all([
    ladePlan(supabase, slug),
    supabase.from("raeume").select("id").eq("wohnung_slug", slug).eq("name", m.raum).maybeSingle(),
    m.foto
      ? supabase.from("fotos").select("pfad").eq("wohnung_slug", slug).eq("id", m.foto).maybeSingle<{ pfad: string }>()
      : Promise.resolve({ data: null }),
  ]);
  if (!plan?.grundriss_pfad) return { fehler: {}, meldung: MELDUNG.fehler, werte };
  if (!raum) return { fehler: { raum: MELDUNG.raum }, meldung: null, werte };
  if (m.foto && !foto) return { fehler: { foto: MOEBEL_MELDUNG.foto }, meldung: null, werte };
  if (m.pin_x > plan.grundriss_breite || m.pin_y > plan.grundriss_hoehe) {
    return { fehler: {}, meldung: MOEBEL_MELDUNG.pin, werte };
  }

  const zeile = {
    name: m.name,
    raum: m.raum,
    platz: m.platz,
    breite_cm: m.breite_cm,
    tiefe_cm: m.tiefe_cm,
    hoehe_cm: m.hoehe_cm,
    foto_pfad: foto?.pfad ?? null,
    pin_x: m.pin_x,
    pin_y: m.pin_y,
  };

  if (id) {
    const { data, error } = await supabase.from("moebel").update(zeile).eq("id", id).eq("wohnung_slug", slug).select("id");
    if (error || !data?.length) {
      console.error("Möbelstück nicht gespeichert:", error?.code, error?.message);
      return { fehler: {}, meldung: MELDUNG.fehler, werte };
    }
  } else {
    const { data: vorhanden, error: lesefehler } = await supabase.from("moebel").select("nr").eq("wohnung_slug", slug);
    if (lesefehler) return { fehler: {}, meldung: MELDUNG.fehler, werte };
    const belegt = new Set((vorhanden ?? []).map((x) => x.nr));
    const hoechste = Math.max(0, ...belegt);
    // Fortlaufend; erst wenn 99 vergeben ist, die kleinste freie Nummer
    let nr = hoechste + 1;
    if (nr > 99) nr = Array.from({ length: 99 }, (_, i) => i + 1).find((n) => !belegt.has(n)) ?? 0;
    if (!nr) return { fehler: {}, meldung: MOEBEL_MELDUNG.voll, werte };

    const { error } = await supabase.from("moebel").insert({ ...zeile, wohnung_slug: slug, nr });
    if (error) {
      console.error("Möbelstück nicht angelegt:", error.code, error.message);
      return { fehler: {}, meldung: MELDUNG.fehler, werte };
    }
  }

  pfadeNeuLaden(slug);
  return { fehler: {}, meldung: MELDUNG.gespeichert, werte };
}

const punkt = z.object({ x: z.number().min(0), y: z.number().min(0) });

/** „Pin versetzen“: nur die Stelle im Plan ändert sich. */
export async function pinVersetzen(slug: string, id: string, stelle: { x: number; y: number }): Promise<{ ok: boolean }> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  const p = punkt.safeParse(stelle);
  if (!MOEBEL_ID.test(id) || !p.success) return { ok: false };

  const plan = await ladePlan(supabase, slug);
  if (!plan?.grundriss_pfad || p.data.x > plan.grundriss_breite || p.data.y > plan.grundriss_hoehe) return { ok: false };

  const { data, error } = await supabase
    .from("moebel")
    .update({ pin_x: p.data.x, pin_y: p.data.y })
    .eq("id", id)
    .eq("wohnung_slug", slug)
    .select("id");
  if (error || !data?.length) return { ok: false };
  pfadeNeuLaden(slug);
  return { ok: true };
}

/** Löscht ein Möbelstück. Die Nummern der anderen bleiben. */
export async function moebelLoeschen(slug: string, id: string): Promise<{ ok: boolean }> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  if (!MOEBEL_ID.test(id)) return { ok: false };
  const { data, error } = await supabase.from("moebel").delete().eq("id", id).eq("wohnung_slug", slug).select("id");
  if (error || !data?.length) return { ok: false };
  pfadeNeuLaden(slug);
  return { ok: true };
}
