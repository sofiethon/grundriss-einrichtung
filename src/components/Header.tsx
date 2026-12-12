import Image from "next/image";
import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-line bg-background">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="flex min-h-11 items-center" aria-label="so.tho – zur Startseite">
          {/* Logo als Vektorgrafik aus Figma (Komponente „so-tho-logo“) – bleibt in jeder Größe scharf */}
          <Image src="/so-tho-logo.svg" alt="" width={338} height={186} priority className="h-10 w-auto" />
        </Link>
      </div>
    </header>
  );
}
