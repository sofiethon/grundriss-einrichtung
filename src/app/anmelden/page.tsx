import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AnmeldeFormular from "@/components/AnmeldeFormular";
import { adminZugang, zielNachAnmeldung } from "@/lib/admin";
import { kundinZugang } from "@/lib/kundinnen";

// /anmelden (INN-25, INN-63): für Sofie und für eingeladene Kund*innen. Keine Registrierung, kein „Passwort vergessen“.
export const metadata: Metadata = {
  title: "Anmelden",
  robots: { index: false, follow: false },
};

export default async function AnmeldeSeite(props: PageProps<"/anmelden">) {
  // „anmelden“ im Menü der Website schickt ?weiter=wohnungen mit (nur feste Ziele, siehe zielNachAnmeldung)
  const { weiter, link } = await props.searchParams;
  const ziel = zielNachAnmeldung(weiter);
  // Schon angemeldet: direkt weiter – Sofie in den Admin, eine Kundin ins Kundenportal
  if (await adminZugang()) redirect(ziel);
  if (await kundinZugang()) redirect("/kundenportal");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Anmelden.</h1>
      {link === "ungueltig" && (
        <p role="alert" className="mt-4 text-body leading-snug">
          Der Link aus der Einladung ist abgelaufen oder wurde schon benutzt. Bitte melden Sie sich an oder bitten Sie um
          eine neue Einladung.
        </p>
      )}
      <AnmeldeFormular ziel={ziel} />
    </main>
  );
}
