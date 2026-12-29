import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { abmelden } from "@/app/anmelden/actions";
import { kundinZugang } from "@/lib/kundinnen";

// /kundenportal (INN-63): nur für eingeladene Kund*innen. Grundriss und Unterlagen kommen mit INN-64 und INN-65.
export const metadata: Metadata = {
  title: "Kundenportal",
  robots: { index: false, follow: false },
};

export default async function KundenportalSeite() {
  const zugang = await kundinZugang();
  if (!zugang) redirect("/anmelden");
  if (!zugang.kundin.aktiv_seit) redirect("/kundenportal/passwort");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="titel-buendig text-title-mobile">Willkommen, {zugang.kundin.vorname}.</h1>
      <p className="mt-4 text-body leading-snug">
        Hier finden Sie bald Ihren Grundriss und die Unterlagen zu Ihrer Beratung.{" "}
        <Link href="/" className="underline underline-offset-2">
          Zur Website
        </Link>
      </p>

      <form action={abmelden} className="mt-8">
        <button
          type="submit"
          className="min-h-11 rounded-full border border-foreground px-8 text-body text-foreground"
        >
          Abmelden
        </button>
      </form>
    </main>
  );
}
