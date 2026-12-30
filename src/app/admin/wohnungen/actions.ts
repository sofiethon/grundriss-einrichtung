"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { pruefeAdmin } from "@/lib/admin";
import { SLUG_MUSTER } from "@/lib/slug";
import {
  MELDUNG,
  eckdatenSchema,
  feldFehler,
  fotoSchema,
  slugSchema,
  type FeldFehler,
  type FotoEingabe,
} from "@/lib/wohnung-verwaltung";

// Wohnung anlegen und bearbeiten (INN-27). Jede Aktion prüft zuerst, ob Sofie angemeldet ist (pruefeAdmin),
// dann die Eingaben mit zod. Geschrieben wird mit ihrer Anmeldung – die Regeln der Datenbank lassen nur Admins schreiben.

export type FormZustand = {
  fehler: FeldFehler;
  meldung: string | null;
  /** Eingaben zurück ins Formular, damit nach einem Fehler nichts verloren geht */
  werte: Record<string, string>;
};

const text = (formData: FormData, feld: string) => String(formData.get(feld) ?? "");

function eckdatenWerte(formData: FormData) {
  return {
    titel: text(formData, "titel"),
    slug: text(formData, "slug"),
    adresse: text(formData, "adresse"),
    zimmer: text(formData, "zimmer"),
    flaeche_m2: text(formData, "flaeche_m2"),
  };
}

/** Die Adresse kommt aus dem Browser mit – vor jeder Verwendung prüfen. */
function pruefeSlug(slug: unknown): asserts slug is string {
  if (typeof slug !== "string" || !SLUG_MUSTER.test(slug)) throw new Error("Ungültige Wohnung.");
}

function pfadeNeuLaden(slug: string) {
  revalidatePath("/admin/wohnungen");
  revalidatePath(`/admin/wohnungen/${slug}`);
  revalidatePath(`/wohnung/${slug}`);
}

/** „Neue Wohnung“: legt sie als Entwurf an und öffnet sie zum Bearbeiten. */
export async function wohnungAnlegen(_vorher: FormZustand, formData: FormData): Promise<FormZustand> {
  const supabase = await pruefeAdmin();
  const werte = eckdatenWerte(formData);

  const eckdaten = eckdatenSchema.safeParse(werte);
  // Bindestrich am Ende fällt weg; alles andere hat das Feld beim Tippen schon umgewandelt
  const slug = slugSchema.safeParse(werte.slug.trim().replace(/-+$/, ""));
  if (!eckdaten.success || !slug.success) {
    const fehler = {
      ...(eckdaten.success ? {} : feldFehler(eckdaten.error)),
      ...(slug.success ? {} : { slug: slug.error.issues[0].message }),
    };
    return { fehler, meldung: null, werte };
  }

  const { error } = await supabase.from("wohnungen").insert({
    slug: slug.data,
    ...eckdaten.data,
    // Der Grundriss kommt erst in INN-28; bis dahin stehen hier Platzhalter, die keine Seite zeigt.
    grundriss_breite: 1,
    grundriss_hoehe: 1,
    veroeffentlicht: false,
    fotos_freigabe: false,
  });
  if (error) {
    if (error.code === "23505") return { fehler: { slug: MELDUNG.slugVergeben }, meldung: null, werte };
    console.error("Wohnung nicht angelegt:", error.code, error.message);
    return { fehler: {}, meldung: MELDUNG.fehler, werte };
  }

  revalidatePath("/admin/wohnungen");
  redirect(`/admin/wohnungen/${slug.data}`);
}

/** Abschnitt „Eckdaten“: Titel, Adresse, Zimmer, Fläche. Die Adresse der Wohnung (slug) bleibt fest. */
export async function eckdatenSpeichern(slug: string, _vorher: FormZustand, formData: FormData): Promise<FormZustand> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  const werte = eckdatenWerte(formData);
  const eckdaten = eckdatenSchema.safeParse(werte);
  if (!eckdaten.success) return { fehler: feldFehler(eckdaten.error), meldung: null, werte };

  const { data, error } = await supabase.from("wohnungen").update(eckdaten.data).eq("slug", slug).select("slug");
  if (error || !data?.length) {
    console.error("Eckdaten nicht gespeichert:", error?.code, error?.message);
    return { fehler: {}, meldung: MELDUNG.fehler, werte };
  }
  pfadeNeuLaden(slug);
  return { fehler: {}, meldung: MELDUNG.gespeichert, werte };
}

/**
 * Abschnitt „Räume“: Namen in der gezeigten Reihenfolge.
 * Ein umbenannter Raum nimmt seine Fotos und Möbel mit. Ein Raum mit Fotos oder Möbeln lässt sich nicht entfernen.
 */
export async function raeumeSpeichern(slug: string, _vorher: FormZustand, formData: FormData): Promise<FormZustand> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  const ids = formData.getAll("raum_id").map(String);
  const namen = formData.getAll("raum_name").map((n) => String(n).trim());
  // Nach einem Fehler kommen die Eingaben zurück, nach dem Speichern die Räume mit ihren neuen Kennungen
  const werte = { raeume: JSON.stringify(ids.map((id, i) => ({ id, name: namen[i] ?? "" }))) };

  const zeilen = z
    .array(z.object({ id: z.union([z.uuid(), z.literal("")]), name: z.string().min(1).max(40) }))
    .max(30)
    .safeParse(ids.map((id, i) => ({ id, name: namen[i] ?? "" })));
  if (!zeilen.success || ids.length !== namen.length) return { fehler: { raeume: MELDUNG.raumName }, meldung: null, werte };
  if (new Set(namen.map((n) => n.toLowerCase())).size !== namen.length) {
    return { fehler: { raeume: MELDUNG.raumDoppelt }, meldung: null, werte };
  }

  const [{ data: bisher, error: lesefehler }, { data: fotos }, { data: moebel }] = await Promise.all([
    supabase.from("raeume").select("id, name").eq("wohnung_slug", slug),
    supabase.from("fotos").select("raum").eq("wohnung_slug", slug),
    supabase.from("moebel").select("raum").eq("wohnung_slug", slug),
  ]);
  if (lesefehler || !bisher) return { fehler: {}, meldung: MELDUNG.fehler, werte };

  const bisherNachId = new Map(bisher.map((r) => [r.id, r.name]));
  // Nur Räume dieser Wohnung dürfen geändert werden
  if (zeilen.data.some((r) => r.id && !bisherNachId.has(r.id))) return { fehler: {}, meldung: MELDUNG.fehler, werte };

  const bleibende = new Set(zeilen.data.map((r) => r.id).filter(Boolean));
  const weg = bisher.filter((r) => !bleibende.has(r.id));
  const belegt = new Set([...(fotos ?? []), ...(moebel ?? [])].map((x) => x.raum));
  const nochBelegt = weg.find((r) => belegt.has(r.name));
  if (nochBelegt) {
    return {
      fehler: { raeume: `Der Raum „${nochBelegt.name}“ hat noch Fotos oder Möbel. Ordnen Sie sie zuerst einem anderen Raum zu.` },
      meldung: null,
      werte,
    };
  }

  for (const r of weg) {
    const { error } = await supabase.from("raeume").delete().eq("id", r.id).eq("wohnung_slug", slug);
    if (error) return { fehler: {}, meldung: MELDUNG.fehler, werte };
  }
  for (const [i, r] of zeilen.data.entries()) {
    if (r.id) {
      const alterName = bisherNachId.get(r.id)!;
      const { error } = await supabase.from("raeume").update({ name: r.name, reihenfolge: i }).eq("id", r.id);
      if (error) return { fehler: {}, meldung: MELDUNG.fehler, werte };
      if (alterName !== r.name) {
        await supabase.from("fotos").update({ raum: r.name }).eq("wohnung_slug", slug).eq("raum", alterName);
        await supabase.from("moebel").update({ raum: r.name }).eq("wohnung_slug", slug).eq("raum", alterName);
      }
    } else {
      const { error } = await supabase.from("raeume").insert({ wohnung_slug: slug, name: r.name, reihenfolge: i });
      if (error) {
        console.error("Raum nicht angelegt:", error.code, error.message);
        return { fehler: {}, meldung: MELDUNG.fehler, werte };
      }
    }
  }

  pfadeNeuLaden(slug);
  const { data: neu } = await supabase
    .from("raeume")
    .select("id, name")
    .eq("wohnung_slug", slug)
    .order("reihenfolge");
  return { fehler: {}, meldung: MELDUNG.gespeichert, werte: { raeume: JSON.stringify(neu ?? []) } };
}

export type FotoSpeichernAntwort = {
  /** Meldungen je Foto (Kennung → Feld → Meldung); leer = alles gespeichert */
  fehler: Record<string, FeldFehler>;
  meldung: string | null;
};

type FotoDaten = FotoEingabe & { neu: { breite: number; hoehe: number } | null };

/**
 * Abschnitt „Fotos“: speichert alle Fotos mit Raum, Zustand, Redesign und Reihenfolge.
 * Fehlt bei einem Foto etwas, wird nichts gespeichert und die Kachel nennt den Grund.
 */
export async function fotosSpeichern(slug: string, eingaben: FotoDaten[]): Promise<FotoSpeichernAntwort> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  if (!Array.isArray(eingaben) || eingaben.length > 60) return { fehler: {}, meldung: MELDUNG.fehler };

  const { data: raeume } = await supabase.from("raeume").select("name").eq("wohnung_slug", slug);
  const raumNamen = new Set((raeume ?? []).map((r) => r.name));
  const groesse = z.object({ breite: z.number().int().min(1).max(1536), hoehe: z.number().int().min(1).max(1536) });
  const neueKennung = new RegExp(`^${slug}-\\d{1,4}$`);

  const fehler: FotoSpeichernAntwort["fehler"] = {};
  const zeilen = [];
  for (const [i, e] of eingaben.entries()) {
    const foto = fotoSchema.safeParse(e);
    const neu = e?.neu === null ? null : groesse.safeParse(e?.neu);
    const kennung = typeof e?.id === "string" ? e.id : `foto-${i}`;
    if (!foto.success) {
      fehler[kennung] = feldFehler(foto.error);
      continue;
    }
    if (!raumNamen.has(foto.data.raum)) {
      fehler[kennung] = { raum: MELDUNG.raum };
      continue;
    }
    if (neu && (!neu.success || !neueKennung.test(foto.data.id))) return { fehler: {}, meldung: MELDUNG.fehler };

    const redesign = foto.data.redesign;
    zeilen.push({
      id: foto.data.id,
      wohnung_slug: slug,
      raum: foto.data.raum,
      zustand: foto.data.zustand,
      redesign,
      raumtyp: redesign ? foto.data.raumtyp : null,
      keep: redesign ? foto.data.keep : null,
      reihenfolge: i,
      ...(neu?.success ? { pfad: `${slug}/${foto.data.id}.jpg`, breite: neu.data.breite, hoehe: neu.data.hoehe } : {}),
    });
  }
  if (Object.keys(fehler).length > 0) return { fehler, meldung: null };

  // Vorhandene Fotos müssen zu dieser Wohnung gehören; neue Kennungen dürfen noch nirgends vergeben sein.
  const { data: vorhanden, error: lesefehler } = await supabase
    .from("fotos")
    .select("id, wohnung_slug")
    .in(
      "id",
      zeilen.map((zeile) => zeile.id),
    );
  if (lesefehler) return { fehler: {}, meldung: MELDUNG.fehler };
  const vorhandenNachId = new Map((vorhanden ?? []).map((f) => [f.id, f.wohnung_slug]));
  for (const zeile of zeilen) {
    const besitzer = vorhandenNachId.get(zeile.id);
    const istNeu = "pfad" in zeile;
    if ((besitzer && besitzer !== slug) || (!besitzer && !istNeu)) return { fehler: {}, meldung: MELDUNG.fehler };
  }

  for (const zeile of zeilen) {
    const { id, ...rest } = zeile;
    const { error } = vorhandenNachId.has(id)
      ? await supabase.from("fotos").update(rest).eq("id", id).eq("wohnung_slug", slug)
      : await supabase.from("fotos").insert(zeile);
    if (error) {
      console.error("Foto nicht gespeichert:", error.code, error.message);
      return { fehler: {}, meldung: MELDUNG.fehler };
    }
  }

  pfadeNeuLaden(slug);
  return { fehler: {}, meldung: MELDUNG.gespeichert };
}

/**
 * Löscht ein gespeichertes Foto samt seinen KI-Bildern.
 * Die Zeilen der KI-Bilder löscht die Datenbank selbst mit (Verknüpfung „on delete cascade“);
 * ihre Dateien im Dateispeicher „designs“ darf nur der Server entfernen (Secret Key).
 */
export async function fotoLoeschen(slug: string, fotoId: string): Promise<{ ok: boolean }> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  if (!/^[a-z0-9-]{1,60}$/.test(fotoId)) return { ok: false };

  const { data: foto } = await supabase
    .from("fotos")
    .select("id, pfad")
    .eq("id", fotoId)
    .eq("wohnung_slug", slug)
    .maybeSingle<{ id: string; pfad: string }>();
  if (!foto) return { ok: false };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    console.error("Foto löschen: SUPABASE_SECRET_KEY fehlt.");
    return { ok: false };
  }
  const server = createClient(url, secretKey, { auth: { persistSession: false } });
  const { data: designs, error: designFehler } = await server.from("designs").select("bild_pfad").eq("foto_id", fotoId);
  if (designFehler) return { ok: false };

  // Erst das Foto (nimmt die Zeilen der KI-Bilder mit), dann die Dateien – so zeigt nie eine Seite ein KI-Bild ohne Datei.
  const { error } = await supabase.from("fotos").delete().eq("id", fotoId).eq("wohnung_slug", slug);
  if (error) {
    console.error("Foto nicht gelöscht:", error.code, error.message);
    return { ok: false };
  }
  if (designs.length > 0) {
    const { error: dateiFehler } = await server.storage.from("designs").remove(designs.map((d) => d.bild_pfad));
    if (dateiFehler) console.error("KI-Bilder nicht aus dem Dateispeicher gelöscht:", dateiFehler.message);
  }
  await supabase.storage.from("wohnungen").remove([foto.pfad]);

  pfadeNeuLaden(slug);
  return { ok: true };
}

/** Abschnitt „Veröffentlichen“: nur mit dem Häkchen zu den Fotos. */
export async function veroeffentlichenSpeichern(
  slug: string,
  _vorher: FormZustand,
  formData: FormData,
): Promise<FormZustand> {
  const supabase = await pruefeAdmin();
  pruefeSlug(slug);
  const freigabe = formData.get("fotos_freigabe") === "ja";
  const veroeffentlicht = formData.get("status") === "veroeffentlicht";
  const inseriert = formData.get("portfolio") !== "projekte";
  const werte = {
    fotos_freigabe: freigabe ? "ja" : "",
    status: veroeffentlicht ? "veroeffentlicht" : "entwurf",
    portfolio: inseriert ? "aktuell" : "projekte",
  };

  if (veroeffentlicht && !freigabe) return { fehler: { fotos_freigabe: MELDUNG.freigabe }, meldung: null, werte };

  const { data, error } = await supabase
    .from("wohnungen")
    .update({ fotos_freigabe: freigabe, veroeffentlicht, inseriert })
    .eq("slug", slug)
    .select("slug");
  if (error || !data?.length) {
    console.error("Veröffentlichen nicht gespeichert:", error?.code, error?.message);
    return { fehler: {}, meldung: MELDUNG.fehler, werte };
  }
  pfadeNeuLaden(slug);
  // Letzter Schritt: Bestätigungsseite statt einer kleinen Zeile (Wunsch Sofie, INN-27)
  redirect(`/admin/wohnungen/${slug}/fertig`);
}
