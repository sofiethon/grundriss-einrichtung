import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

// Kostenbremse für das Redesign (INN-21): höchstens 5 neue Bilder pro Besucher*in und Tag, 30 pro Tag insgesamt.
// Gezählt wird in der Tabelle ki_nutzung; nur der Server liest und schreibt sie (mit SUPABASE_SECRET_KEY).

const GRENZE_BESUCHER = 5;
const GRENZE_TAG = 30;

/** Die Grenzen, die gerade gelten. Am eigenen Rechner gilt nur die Tagesgrenze (Vorrat selbst füllen), sonst beide. */
export function grenzen() {
  const entwicklung = process.env.NODE_ENV === "development";
  const tag = entwicklung ? testGrenzeTag() : GRENZE_TAG;
  return { besucher: entwicklung ? tag : GRENZE_BESUCHER, tag };
}

/** Nur am eigenen Rechner: REDESIGN_TEST_GRENZE_TAG setzt die Tagesgrenze zum Testen herab (z. B. 2). */
function testGrenzeTag() {
  const wert = Number(process.env.REDESIGN_TEST_GRENZE_TAG);
  return Number.isInteger(wert) && wert > 0 && wert < GRENZE_TAG ? wert : GRENZE_TAG;
}

function heuteInWien() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(new Date());
}

/** Kürzel für die Kostenbremse: SHA-256 aus Internet-Adresse, Datum (Wien) und REDESIGN_SALT. Die Adresse selbst wird nicht gespeichert. */
export function besucherKuerzel(headers: Headers, salt: string) {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unbekannt";
  return createHash("sha256").update(`${ip}|${heuteInWien()}|${salt}`).digest("hex");
}

/**
 * Wie viele neue Bilder heute noch gehen – nur lesen, zählt nichts (INN-22, Zähler über der Stil-Reihe).
 * null, wenn SUPABASE_SECRET_KEY oder REDESIGN_SALT fehlt oder die Datenbank nicht antwortet: Dann zeigt die Seite keinen Zähler.
 */
export async function verbrauchHeute(headers: Headers) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const salt = process.env.REDESIGN_SALT;
  if (!url || !secretKey || !salt) return null;

  const server = createClient(url, secretKey, { auth: { persistSession: false } });
  const heute = heuteInWien();
  const [besucher, tag] = await Promise.all([
    server
      .from("ki_nutzung")
      .select("id", { count: "exact", head: true })
      .eq("tag", heute)
      .eq("besucher_hash", besucherKuerzel(headers, salt)),
    server.from("ki_nutzung").select("id", { count: "exact", head: true }).eq("tag", heute),
  ]);
  if (besucher.error || tag.error || besucher.count === null || tag.count === null) {
    console.error("Redesign: Zähler nicht lesbar:", besucher.error?.code ?? tag.error?.code);
    return null;
  }
  const grenze = grenzen();
  return {
    rest: Math.max(0, grenze.besucher - besucher.count),
    grenze: grenze.besucher,
    tagVoll: tag.count >= grenze.tag,
  };
}
