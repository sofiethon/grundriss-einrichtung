import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Das „N“-Symbol unten links im Entwicklungsmodus ausblenden – es verdeckt am Handy Inhalte.
  devIndicators: false,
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
