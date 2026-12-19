import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Das „N“-Symbol unten links im Entwicklungsmodus ausblenden – es verdeckt am Handy Inhalte.
  devIndicators: false,
  // Die Redesign-Route (INN-21) liest die Wohnungsfotos direkt aus public/ – nicht über das Internet.
  // So geht nur ein Foto aus den eigenen Dateien an die KI, auch hinter dem Vercel-Login der Vorschau.
  outputFileTracingIncludes: {
    "/api/redesign": ["./public/wohnung/**/*.jpg"],
  },
  // Rundum-Bilder (INN-13) ändern sich nie unter demselben Namen – ein neues Bild bekommt einen neuen Dateinamen.
  // Darum darf das Handy sie ein Jahr lang behalten und muss sie beim nächsten Besuch nicht neu laden.
  async headers() {
    return [
      {
        source: "/wohnung/:slug/rundblick/:datei",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // KI-Bilder liegen im öffentlichen Dateispeicher „designs“ des eigenen Supabase-Projekts – nur diese erlauben.
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/designs/**`)]
      : [],
  },
};

export default nextConfig;
