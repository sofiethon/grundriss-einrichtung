import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Impressum",
};

// Die Pflichtangaben (Name, Anschrift, Kontakt) trägt Sofie noch nach
export default function Impressum() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-6 pb-10">
      <h1 className="titel-buendig text-title-mobile">Impressum</h1>
      <p className="mt-3 text-body leading-snug">SoTho Interiors. Die weiteren Angaben folgen.</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-body underline underline-offset-2">
        Zur Startseite
      </Link>
    </main>
  );
}
