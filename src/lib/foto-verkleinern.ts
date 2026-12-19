"use client";

import { LAENGSTE_SEITE } from "@/lib/wohnung-verwaltung";

// Verkleinert ein Foto im Browser auf höchstens 1536 px an der längsten Seite und speichert es als JPG (INN-27).
// Nur Bordmittel (createImageBitmap, Canvas). Kann der Browser die Datei nicht lesen und ist sie ein
// iPhone-Foto (HEIC), lädt die App erst dann das Paket heic-to nach und wandelt um.

export type Verkleinert = { blob: Blob; breite: number; hoehe: number };

/** null = keine lesbare Bilddatei */
export async function verkleinern(datei: File): Promise<Verkleinert | null> {
  const bild = (await lesen(datei)) ?? (await heicLesen(datei));
  if (!bild) return null;

  try {
    const faktor = Math.min(1, LAENGSTE_SEITE / Math.max(bild.width, bild.height));
    const breite = Math.max(1, Math.round(bild.width * faktor));
    const hoehe = Math.max(1, Math.round(bild.height * faktor));

    const canvas = document.createElement("canvas");
    canvas.width = breite;
    canvas.height = hoehe;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // Weißer Grund, damit durchsichtige PNG-Stellen im JPG nicht schwarz werden
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, breite, hoehe);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bild, 0, 0, breite, hoehe);

    const blob = await new Promise<Blob | null>((fertig) => canvas.toBlob(fertig, "image/jpeg", 0.85));
    return blob ? { blob, breite, hoehe } : null;
  } finally {
    bild.close();
  }
}

/** Liest die Datei mit dem Browser selbst; die Drehung aus den Kameradaten wird übernommen. */
async function lesen(datei: Blob): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(datei, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
}

async function heicLesen(datei: File): Promise<ImageBitmap | null> {
  try {
    const { heicTo, isHeic } = await import("heic-to");
    if (!(await isHeic(datei))) return null;
    const jpg = await heicTo({ blob: datei, type: "image/jpeg", quality: 0.92 });
    return await lesen(jpg);
  } catch {
    return null;
  }
}
