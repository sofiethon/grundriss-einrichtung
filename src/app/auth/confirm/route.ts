import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Link aus der Einladungs-Mail (INN-63), nach der Supabase-Doku für Next.js:
// Die Mail führt hierher mit token_hash und type=invite. verifyOtp tauscht beides gegen eine Anmeldung (Cookies),
// dann geht es zu „Passwort festlegen“. Das Ziel ist fest – eine Adresse aus dem Link wird nie übernommen.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  if (tokenHash && type === "invite") {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "invite", token_hash: tokenHash });
    if (!error) redirect("/kundenportal/passwort");
    console.error("Einladungslink ungültig:", error.code);
  }

  redirect("/anmelden?link=ungueltig");
}
