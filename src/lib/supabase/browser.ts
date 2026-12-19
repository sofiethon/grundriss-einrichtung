"use client";

import { createBrowserClient } from "@supabase/ssr";

// Supabase im Browser mit der Anmeldung aus den Cookies (INN-27) – nur zum Hochladen der Fotos.
// Publishable Key: Was hochgeladen werden darf, regeln die Regeln des Dateispeichers „wohnungen“ (nur Admin).
export function browserClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}
