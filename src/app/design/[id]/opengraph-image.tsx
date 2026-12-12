import { ImageResponse } from "next/og";
import sharp from "sharp";
import { findeDesign } from "@/lib/design";

// Vorschaubild in Chat-Programmen (INN-23): das KI-Bild des Designs, 1200 × 630, passend beschnitten.
// Die KI-Bilder liegen als WebP vor; ImageResponse kann kein WebP lesen, darum wandelt sharp es vorher in JPEG um.
// Gibt es das Design nicht (mehr), zeigt das Vorschaubild nur den Namen „so.tho“ – nie ein ausgeblendetes Bild.

export const alt = "KI-Visualisierung – so könnte es aussehen.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Vorschaubild({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const design = await findeDesign(id);
  const kiBild = design ? await alsJpeg(design.bild) : null;

  if (!kiBild) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "white",
            color: "black",
            fontSize: 96,
          }}
        >
          so.tho
        </div>
      ),
      size,
    );
  }

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        <img src={kiBild} width={size.width} height={size.height} style={{ objectFit: "cover" }} alt="" />
      </div>
    ),
    size,
  );
}

/** Lädt das KI-Bild aus dem Supabase-Speicher und liefert es als JPEG (Daten-Adresse), null bei Fehler */
async function alsJpeg(adresse: string): Promise<string | null> {
  try {
    const antwort = await fetch(adresse);
    if (!antwort.ok) return null;
    const jpeg = await sharp(Buffer.from(await antwort.arrayBuffer()))
      .resize(size.width, size.height, { fit: "cover", position: "centre" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch (fehler) {
    console.error("Design: Vorschaubild nicht erstellt:", fehler);
    return null;
  }
}
