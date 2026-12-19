import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AnmeldeFormular from "@/components/AnmeldeFormular";
import { adminZugang } from "@/lib/admin";

// /anmelden (INN-25): nur für Sofie. Keine Registrierung, kein „Passwort vergessen“.
export const metadata: Metadata = {
  title: "Anmelden",
  robots: { index: false, follow: false },
};

export default async function AnmeldeSeite() {
  // Schon angemeldet: direkt zu den Anfragen
  if (await adminZugang()) redirect("/admin/anfragen");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Anmelden.</h1>
      <AnmeldeFormular />
    </main>
  );
}
