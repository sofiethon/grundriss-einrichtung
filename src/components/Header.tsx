import Image from "next/image";
import Link from "next/link";
import HeaderTitel from "@/components/HeaderTitel";

// Kopf wie im Figma-Screen „3D Space“: heller Balken, unten abgerundet, Logo links, Titel rechts
export default function Header() {
  return (
    <header className="relative z-10 rounded-b-3xl bg-background shadow-[0_2px_12px_rgb(23_23_23/0.06)]">
      <div className="mx-auto flex h-20 max-w-5xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label="so.tho – zur Startseite">
          {/* Logo als Vektorgrafik aus Figma (Komponente „so-tho-logo“) – bleibt in jeder Größe scharf */}
          <Image src="/so-tho-logo.svg" alt="" width={338} height={186} preload className="h-10 w-auto" />
        </Link>
        <HeaderTitel />
      </div>
    </header>
  );
}
