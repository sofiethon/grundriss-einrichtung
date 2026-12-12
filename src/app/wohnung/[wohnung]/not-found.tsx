import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Erscheint, wenn es die Wohnung aus der Adresse nicht gibt, z. B. /wohnung/top-99 (INN-20).
export default function WohnungNichtGefunden() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-12">
      <h1 className="text-subtitle-mobile leading-snug">Diese Wohnung gibt es hier nicht.</h1>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center gap-2 border border-foreground px-4 text-body leading-none whitespace-nowrap hover:bg-foreground hover:text-background"
      >
        Zur Website
        <ArrowRight aria-hidden="true" size={18} strokeWidth={1.25} />
      </Link>
    </main>
  );
}
