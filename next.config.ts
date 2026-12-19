import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Das „N“-Symbol unten links im Entwicklungsmodus ausblenden – es verdeckt am Handy Inhalte.
  devIndicators: false,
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
  // KI-Bilder (Dateispeicher „designs“) und Wohnungsfotos samt Grundriss (Dateispeicher „wohnungen“, INN-26)
  // liegen im eigenen Supabase-Projekt – nur diese beiden erlauben.
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [
          new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/designs/**`),
          new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/wohnungen/**`),
        ]
      : [],
  },
};

export default nextConfig;
