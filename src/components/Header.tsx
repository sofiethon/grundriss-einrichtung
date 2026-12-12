import Image from "next/image";
import Link from "next/link";
import FixierterKopf from "@/components/FixierterKopf";
import HeaderTitel from "@/components/HeaderTitel";

// Kopf wie im Figma-Screen „3D Space“: heller Balken, unten abgerundet, Logo links, Titel rechts.
// Auf der Website bleibt er nach der Zeile „Grundriss öffnen / menü“ beim Scrollen oben stehen (FixierterKopf).
export default function Header() {
  return (
    <FixierterKopf>
      <div className="mx-auto flex h-20 max-w-5xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label="so.tho – zur Startseite">
          {/* Logo als Vektorgrafik aus Figma (Komponente „so-tho-logo“) – bleibt in jeder Größe scharf */}
          <Image src="/so-tho-logo.svg" alt="" width={338} height={186} preload className="h-10 w-auto" />
        </Link>
        <HeaderTitel />
      </div>
    </FixierterKopf>
  );
}
