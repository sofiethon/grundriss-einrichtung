import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PasswortFormular from "@/components/PasswortFormular";
import { kundinZugang } from "@/lib/kundinnen";

// /kundenportal/passwort (INN-63): hierher führt der Link aus der Einladungs-Mail.
export const metadata: Metadata = {
  title: "Passwort festlegen",
  robots: { index: false, follow: false },
};

export default async function PasswortSeite() {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");
  // Schon aktiv: Passwort ändern gehört nicht zu diesem Issue
  if (zugang.kundin.aktiv_seit) redirect("/kundenportal");

  return (
    // So breit wie der Kopf (INN-69): Überschrift bündig mit dem Logo, das Formular bleibt schmal
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-10 pb-12">
      <div className="max-w-md">
        <h1 className="titel-buendig text-title-mobile">Passwort festlegen.</h1>
        <p className="mt-4 text-body leading-snug">
          Willkommen, {zugang.kundin.vorname}. Mit diesem Passwort melden Sie sich künftig im Kundenportal an.
        </p>
        <PasswortFormular email={zugang.kundin.email} />
      </div>
    </main>
  );
}
