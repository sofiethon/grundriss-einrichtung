import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Supabase mit der Anmeldung aus den Cookies (INN-25) – für Seiten und Server Actions.
// Mit dem Publishable Key: Was die angemeldete Person sehen und ändern darf, regeln die Regeln der Datenbank.
// Für jede Anfrage neu erzeugen, nie in einer globalen Variable aufheben.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // In einer Seite (Server Component) darf man keine Cookies schreiben.
          // Das ist in Ordnung: proxy.ts frischt die Anmeldung bei jedem Aufruf auf.
        }
      },
    },
  });
}
