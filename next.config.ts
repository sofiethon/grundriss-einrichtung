import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Das „N“-Symbol unten links im Entwicklungsmodus ausblenden – es verdeckt am Handy Inhalte.
  devIndicators: false,
  // Die Redesign-Route (INN-21) liest die Wohnungsfotos direkt aus public/ – nicht über das Internet.
  // So geht nur ein Foto aus den eigenen Dateien an die KI, auch hinter dem Vercel-Login der Vorschau.
  outputFileTracingIncludes: {
    "/api/redesign": ["./public/wohnung/**/*.jpg"],
  },
  // KI-Bilder liegen im öffentlichen Dateispeicher „designs“ des eigenen Supabase-Projekts – nur diese erlauben.
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/designs/**`)]
      : [],
  },
};

export default nextConfig;
