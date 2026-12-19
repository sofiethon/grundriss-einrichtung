import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { gateway, generateText } from "ai";
import sharp from "sharp";
import { anweisungstext, istStil, LEEREN, pruefeWunsch, type RedesignAntwort, type Stil } from "@/lib/redesign";
import { adminZugang } from "@/lib/admin";
import { besucherKuerzel, grenzen } from "@/lib/kostenbremse";
import type { RedesignFoto, Wohnung } from "@/lib/wohnung";
import { findeRedesignFoto, ladeFotoDatei } from "@/lib/wohnung-daten";

// POST /api/redesign (INN-21): ein Raumfoto in einem Stil neu einrichten.
// Läuft nur am Server. Nimmt nur foto_id und stil an – nie eine Bildadresse aus dem Browser.
// Reihenfolge: Vorrat → Schalter → Kostenbremse → KI → speichern.

export const runtime = "nodejs";
export const maxDuration = 60;

const MODELL = "google/gemini-nano-banana-3";
const ERSATZ_MODELL = "google/gemini-3-pro-image";
const KI_ZEITLIMIT_MS = 50_000;
const EINGANG_MAX_PX = 1536;
const ERGEBNIS_MAX_PX = 1024;
const BUCKET = "designs";

function antwort(inhalt: RedesignAntwort, status = 200) {
  return Response.json(inhalt, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  // 1. Eingabe prüfen: foto_id und stil, dazu höchstens wunsch (INN-30) – sonst nichts
  let eingabe: unknown;
  try {
    eingabe = await request.json();
  } catch {
    return antwort({ status: "abgelehnt" }, 400);
  }
  if (!eingabe || typeof eingabe !== "object" || Array.isArray(eingabe)) return antwort({ status: "abgelehnt" }, 400);
  const felder = Object.keys(eingabe);
  const mitWunschFeld = felder.includes("wunsch");
  if (
    felder.length !== (mitWunschFeld ? 3 : 2) ||
    !felder.includes("foto_id") ||
    !felder.includes("stil")
  )
    return antwort({ status: "abgelehnt" }, 400);
  const { foto_id: fotoId, stil, wunsch: wunschEingabe } = eingabe as { foto_id: unknown; stil: unknown; wunsch?: unknown };
  if (typeof fotoId !== "string" || !istStil(stil)) return antwort({ status: "abgelehnt" }, 400);
  // Wunsch: 3 bis 120 erlaubte Zeichen, nur zu einem Einrichtungsstil (nicht „Raum leeren“)
  const wunsch = mitWunschFeld ? pruefeWunsch(wunschEingabe) : null;
  if (mitWunschFeld && (!wunsch || stil === LEEREN)) return antwort({ status: "abgelehnt" }, 400);
  // Nur Fotos veröffentlichter Wohnungen aus der Datenbank, mit raumtyp und keep (INN-26)
  const treffer = await findeRedesignFoto(fotoId);
  if (treffer === "fehler") return antwort({ status: "fehler" }, 500);
  if (!treffer) return antwort({ status: "abgelehnt" }, 400);
  const { wohnung, foto } = treffer;
  // „Raum leeren“ nur bei eingerichteten Fotos (INN-22) – ein leeres Foto lässt sich nicht leeren
  if (stil === LEEREN && foto.zustand !== "eingerichtet") return antwort({ status: "abgelehnt" }, 400);

  // 2. Vorrat: Gibt es das Bild schon, sofort zeigen – kostet nichts, zählt nicht.
  // Mit Wunsch gibt es keinen Vorrat: Jeder Wunsch ist ein neues Bild (INN-30).
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) {
    console.error("Redesign: NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY fehlt.");
    return antwort({ status: "fehler" }, 500);
  }
  if (!wunsch) {
    const lesen = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false } });
    const vorrat = await vorhandenesBild(lesen, foto.id, stil);
    if (vorrat === "fehler") return antwort({ status: "fehler" }, 500);
    if (vorrat) return antwort({ status: "fertig", id: vorrat.id, bild: vorrat.bild });
  }

  // 3. Schalter: Nur bei REDESIGN_AKTIV=true werden neue Bilder erzeugt
  if (process.env.REDESIGN_AKTIV !== "true") return antwort({ status: "pausiert" });

  // 4. Werte vorhanden? Fehlt einer, nennt das Server-Log nur den Namen, nie einen Wert.
  // Das AI Gateway meldet sich ohne Schlüssel an: auf Vercel automatisch mit dem OIDC-Token des Projekts,
  // am eigenen Rechner mit VERCEL_OIDC_TOKEN aus `vercel env pull` (gilt 12 Stunden).
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const salt = process.env.REDESIGN_SALT;
  const ohneGateway =
    process.env.NODE_ENV === "development" && !process.env.VERCEL_OIDC_TOKEN && !process.env.AI_GATEWAY_API_KEY;
  const fehlend = [
    !secretKey && "SUPABASE_SECRET_KEY",
    !salt && "REDESIGN_SALT",
    ohneGateway && "VERCEL_OIDC_TOKEN (vercel env pull)",
  ].filter(Boolean);
  if (!secretKey || !salt || ohneGateway) {
    console.error(`Redesign: Es fehlt ${fehlend.join(", ")} (in .env.local bzw. bei Vercel eintragen).`);
    return antwort({ status: "fehler" }, 500);
  }
  const server = createClient(supabaseUrl, secretKey, { auth: { persistSession: false } });

  // 5. Kostenbremse: Die Datenbank zählt und entscheidet in einem Schritt.
  // Für Sofie (angemeldet und in admins, geprüft über die Anmeldung in den Cookies – nie über ein Feld aus dem Browser)
  // gilt die Grenze pro Besucher*in nicht, die Tagesgrenze schon (INN-29).
  const { besucher: grenzeBesucher, tag: grenzeTag } = grenzen();
  const istAdmin = (await adminZugang()) !== null;
  const { data: buchung, error: buchungsFehler } = await server.rpc("ki_kontingent_buchen", {
    besucher_hash: besucherKuerzel(request.headers, salt),
    grenze_besucher: istAdmin ? grenzeTag : grenzeBesucher,
    grenze_tag: grenzeTag,
  });
  if (buchungsFehler || !buchung) {
    console.error("Redesign: Kostenbremse nicht erreichbar:", buchungsFehler?.code, buchungsFehler?.message);
    return antwort({ status: "fehler" }, 500);
  }
  const { status, rest, buchung_id: buchungId } = buchung as { status: string; rest?: number; buchung_id?: string };
  if (status === "limit_besucher" || status === "limit_tag") return antwort({ status });
  if (status !== "ok" || typeof rest !== "number" || !buchungId) return antwort({ status: "fehler" }, 500);

  // 6. Bild erzeugen und speichern. Scheitert etwas, wird die Zählung zurückgenommen.
  const zeitlimit = AbortSignal.timeout(KI_ZEITLIMIT_MS);
  try {
    const bild = await neuEinrichten(foto, stil, wunsch, zeitlimit);
    const gespeichert = await speichern(server, wohnung, foto, stil, wunsch, bild);
    await server.from("ki_nutzung").update({ design_id: gespeichert.id }).eq("id", buchungId);
    return antwort({ status: "neu", id: gespeichert.id, bild: gespeichert.url, rest, grenze: grenzeBesucher });
  } catch (fehler) {
    const zuLange = zeitlimit.aborted;
    console.error("Redesign: Bild nicht erstellt:", zuLange ? "Zeitüberschreitung" : fehler);
    const { error } = await server.from("ki_nutzung").delete().eq("id", buchungId);
    if (error) console.error("Redesign: Zählung nicht zurückgenommen:", error.code, error.message);
    if (zuLange) return antwort({ status: "zeit" }, 504);
    // Mit Wunsch: „Mit diesem Wunsch konnte kein Bild erstellt werden …“ (INN-30) – der Versuch zählt nicht
    return antwort({ status: wunsch ? "wunsch_fehler" : "fehler" }, 502);
  }
}

// Ohne erzeugte Datenbank-Typen: Supabase-Client mit beliebigen Tabellen
type Supabase = ReturnType<typeof createClient<any>>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Kennung und öffentliche Adresse eines sichtbaren Bildes zu Foto und Stil, null wenn es keines gibt */
async function vorhandenesBild(
  supabase: Supabase,
  fotoId: string,
  stil: Stil,
): Promise<{ id: string; bild: string } | null | "fehler"> {
  const { data, error } = await supabase
    .from("designs")
    .select("id, bild_pfad")
    .eq("foto_id", fotoId)
    .eq("stil", stil)
    .is("wunsch", null)
    .eq("sichtbar", true)
    .order("erstellt_am", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; bild_pfad: string }>();
  if (error) {
    console.error("Redesign: Vorrat nicht lesbar:", error.code, error.message);
    return "fehler";
  }
  return data ? { id: data.id, bild: supabase.storage.from(BUCKET).getPublicUrl(data.bild_pfad).data.publicUrl } : null;
}

/** Lädt das Foto aus dem Dateispeicher „wohnungen“ dieses Projekts, verkleinert es bei Bedarf und lässt es neu einrichten. */
async function neuEinrichten(foto: RedesignFoto, stil: Stil, wunsch: string | null, signal: AbortSignal) {
  // Nur am eigenen Rechner: REDESIGN_TEST_FEHLER=industrial lässt diesen Stil scheitern (Test „ein Bild scheitert“, INN-29)
  if (process.env.NODE_ENV === "development" && process.env.REDESIGN_TEST_FEHLER === stil)
    throw new Error("Testfehler (REDESIGN_TEST_FEHLER)");
  // Pfad kommt aus der Datenbank, nie aus dem Browser (INN-26)
  const original = await ladeFotoDatei(foto);
  const eingang = await sharp(original)
    .resize(EINGANG_MAX_PX, EINGANG_MAX_PX, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();

  // AI Gateway des eigenen Vercel-Teams (Budget 10 $ im Monat), angemeldet über das OIDC-Token
  const ergebnis = await generateText({
    model: gateway(MODELL),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: anweisungstext(foto.raumtyp, foto.keep, stil, wunsch ?? undefined) },
          { type: "file", mediaType: "image/jpeg", data: eingang },
        ],
      },
    ],
    providerOptions: { gateway: { models: [ERSATZ_MODELL] } },
    abortSignal: signal,
    maxRetries: 0,
  });
  const bild = ergebnis.files.find((f) => f.mediaType.startsWith("image/"));
  if (!bild) throw new Error("Die KI hat kein Bild geliefert.");
  return { daten: bild.uint8Array, modell: ergebnis.response.modelId || MODELL, original };
}

/** Schneidet auf das Seitenverhältnis des Originals zu, verkleinert auf 1024 px, speichert als WebP und trägt das Design ein. */
async function speichern(
  server: Supabase,
  wohnung: Wohnung,
  foto: RedesignFoto,
  stil: Stil,
  wunsch: string | null,
  { daten, modell, original }: { daten: Uint8Array; modell: string; original: Buffer },
) {
  const { width = 1200, height = 800 } = await sharp(original).metadata();
  const verhaeltnis = width / height;
  const ziel =
    verhaeltnis >= 1
      ? { width: ERGEBNIS_MAX_PX, height: Math.round(ERGEBNIS_MAX_PX / verhaeltnis) }
      : { width: Math.round(ERGEBNIS_MAX_PX * verhaeltnis), height: ERGEBNIS_MAX_PX };
  const webp = await sharp(daten)
    .resize(ziel.width, ziel.height, { fit: "cover", position: "centre" })
    .webp({ quality: 82 })
    .toBuffer();

  const bildPfad = `${wohnung.id}/${foto.id}/${stil}${wunsch ? "-wunsch" : ""}-${randomUUID()}.webp`;
  const hochladen = await server.storage.from(BUCKET).upload(bildPfad, webp, { contentType: "image/webp" });
  if (hochladen.error) throw hochladen.error;

  // Mit Wunsch (INN-30): gespeichert mit wunsch – der Vorrat liest nur Designs ohne Wunsch, andere sehen es nur über /design/[id]
  const { data, error } = await server
    .from("designs")
    .insert({ wohnung_slug: wohnung.id, foto_id: foto.id, stil, wunsch, bild_pfad: bildPfad, modell })
    .select("id")
    .single<{ id: string }>();

  if (error) {
    await server.storage.from(BUCKET).remove([bildPfad]);
    // 23505: Jemand anderes hat dasselbe Bild gerade gleichzeitig erzeugt – dann gilt dessen Bild
    if (error.code === "23505") {
      const vorhanden = await vorhandenesBild(server, foto.id, stil);
      if (vorhanden && vorhanden !== "fehler") return { id: vorhanden.id, url: vorhanden.bild };
    }
    throw error;
  }
  return { id: data.id, url: server.storage.from(BUCKET).getPublicUrl(bildPfad).data.publicUrl };
}
