import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Läuft vor /admin und /anmelden (INN-25):
// 1. frischt die Anmeldung auf (neue Cookies, damit man nicht plötzlich abgemeldet ist),
// 2. schickt alle, die nicht angemeldet sind, von /admin nach /anmelden – bevor die Seite etwas zeigt.
// Das ist nur die erste Tür: Jede Seite und jede Server Action unter /admin prüft selbst noch einmal (lib/admin.ts).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // Verhindert, dass ein Zwischenspeicher eine angemeldete Seite für andere aufhebt
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Nichts zwischen createServerClient und getClaims() einfügen (Supabase-Doku).
  const { data } = await supabase.auth.getClaims();
  const angemeldet = Boolean(data?.claims);

  if (!angemeldet && request.nextUrl.pathname.startsWith("/admin")) {
    const url = request.nextUrl.clone();
    url.pathname = "/anmelden";
    url.search = "";
    const weiter = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => weiter.cookies.set(c));
    return weiter;
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/anmelden"],
};
