// Macht aus einem Rundum-Bild (8192 × 4096, aus Enscape) die kleine Fassung fürs Handy (INN-13):
// 4096 × 2048 px, JPEG, höchstens 1,5 MB. Das Original bleibt unverändert.
//
// Aufruf:  node scripts/rundblick-verkleinern.mjs public/wohnung/top-7/rundblick/wohnzimmer.jpg
// Ergebnis: public/wohnung/top-7/rundblick/wohnzimmer-4096.jpg

import { statSync } from "node:fs";
import sharp from "sharp";

const HOECHSTENS = 1.5 * 1024 * 1024; // 1,5 MB

const eingabe = process.argv[2];
if (!eingabe || !eingabe.endsWith(".jpg")) {
  console.error("Bitte den Pfad zum Rundum-Bild (.jpg) angeben.");
  process.exit(1);
}
const ausgabe = eingabe.replace(/\.jpg$/, "-4096.jpg");

const { width, height } = await sharp(eingabe).metadata();
if (!width || !height || width !== height * 2) {
  console.error(`Das Bild ist ${width} × ${height} px – ein Rundum-Bild muss doppelt so breit wie hoch sein.`);
  process.exit(1);
}

for (let qualitaet = 82; qualitaet >= 50; qualitaet -= 4) {
  await sharp(eingabe)
    .resize(4096, 2048, { kernel: "lanczos3" })
    .jpeg({ quality: qualitaet, mozjpeg: true })
    .toFile(ausgabe);
  const groesse = statSync(ausgabe).size;
  if (groesse <= HOECHSTENS) {
    console.log(`Fertig: ${ausgabe} – ${(groesse / 1024 / 1024).toFixed(2)} MB (Qualität ${qualitaet}).`);
    process.exit(0);
  }
}
console.error("Auch mit Qualität 50 ist das Bild größer als 1,5 MB. Bitte melde dich bei Claude.");
process.exit(1);
