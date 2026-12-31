"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { anfrageSenden, type Ergebnis } from "@/app/beratung/actions";
import { bestaetigung, EMAIL_MAX, NAME_MAX, pruefen, TELEFON_MAX, type DesignKarte, type Fehler } from "@/lib/beratung";

const start: Ergebnis = { status: "offen", fehler: {} };

// Beratung buchen: Termin wählen, Name, E-Mail und Telefonnummer eintragen, abschicken – danach die Bestätigung.
// Muster aus Figma: Termine als Zeilen mit Trennlinie („My Projects“), Pill-Felder mit rundem Pfeil-Knopf („Login“).
// Aus einem Design heraus (INN-24): oben eine Karte mit dem KI-Bild; mitgeschickt wird nur die Kennung des Designs.
export default function BeratungsFormular({
  design,
  termine,
}: {
  design: DesignKarte | null;
  /** Freie Zeiten aus dem Kalender – null, wenn sie gerade nicht geladen werden konnten */
  termine: string[] | null;
}) {
  const [ergebnis, senden, sendet] = useActionState(anfrageSenden, start);
  const [termin, setTermin] = useState("");
  const [fehlerHier, setFehlerHier] = useState<Fehler>({});
  // Eine Kennung je Anfrage: Kommt sie doppelt an, speichert die Datenbank sie nur einmal.
  const kennung = useRef<string | null>(null);
  // Sperre gegen schnelles Doppeltippen, noch bevor der Knopf sichtbar gesperrt ist
  const unterwegs = useRef(false);

  useEffect(() => {
    unterwegs.current = false;
  }, [ergebnis]);

  if (ergebnis.status === "gesendet") return <Bestaetigung termin={ergebnis.termin} design={ergebnis.design} />;

  if (!termine?.length) {
    return (
      <div className="mt-3">
        <p className="text-body leading-snug">
          {termine
            ? "Gerade sind keine Termine frei. Bitte schauen Sie bald wieder vorbei."
            : "Die Termine konnten gerade nicht geladen werden. Bitte laden Sie die Seite neu."}
        </p>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-body underline underline-offset-2">
          Zur Startseite
        </Link>
      </div>
    );
  }

  function abschicken(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sendet || unterwegs.current) return;

    const formData = new FormData(e.currentTarget);
    const fehler = pruefen(formData).fehler ?? {};
    setFehlerHier(fehler);
    if (Object.keys(fehler).length > 0) {
      // Fokus auf das erste Feld, an dem etwas fehlt
      const erstes = (["termin", "name", "email", "telefon"] as const).find((f) => fehler[f]);
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${erstes}"]`)?.focus();
      return;
    }

    unterwegs.current = true;
    kennung.current ??= neueKennung();
    formData.set("id", kennung.current);
    startTransition(() => senden(formData));
  }

  // Fehler aus dem Browser zuerst; sonst, was der Server zurückgemeldet hat
  const fehler = Object.keys(fehlerHier).length > 0 ? fehlerHier : ergebnis.fehler;

  return (
    <>
    {design && <Karte design={design} />}
    <p className="mt-3 text-base text-muted">
      Wählen Sie einen Termin und hinterlassen Sie Ihre E-Mail und Telefonnummer. Wir rufen Sie an, um den Termin zu bestätigen.
    </p>
    <form onSubmit={abschicken} noValidate className="mt-6 md:grid md:grid-cols-2 md:items-start md:gap-12">
      {design && <input type="hidden" name="design" value={design.id} />}
      <fieldset aria-describedby={fehler.termin ? "fehler-termin" : undefined}>
        <legend className="text-small text-muted">Termin</legend>
        {fehler.termin && <Meldung id="fehler-termin">{fehler.termin}</Meldung>}
        <ul className="mt-2 border-t border-line">
          {termine.map((t) => {
            const gewaehlt = t === termin;
            return (
              <li key={t} className="border-b border-line">
                <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4">
                  <input
                    type="radio"
                    name="termin"
                    value={t}
                    checked={gewaehlt}
                    onChange={() => setTermin(t)}
                    className="sr-only"
                  />
                  <span className="text-body">{t}</span>
                  <span
                    aria-hidden="true"
                    className={
                      gewaehlt
                        ? "flex size-6 items-center justify-center rounded-full bg-foreground text-background"
                        : "size-6 rounded-full border border-line"
                    }
                  >
                    {gewaehlt && <Check size={14} strokeWidth={2} />}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="mt-6 md:mt-0">
        {/* Rechte Spalte am Laptop: die Daten */}
        <div>
          <label htmlFor="name" className="sr-only">
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={NAME_MAX}
            placeholder="Name"
            aria-invalid={fehler.name ? true : undefined}
            aria-describedby={fehler.name ? "fehler-name" : undefined}
            className="h-14 w-full rounded-full bg-surface px-6 text-body placeholder:text-muted"
          />
          {fehler.name && <Meldung id="fehler-name">{fehler.name}</Meldung>}
        </div>

        <div className="mt-3">
          <label htmlFor="email" className="sr-only">
            E-Mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={EMAIL_MAX}
            placeholder="E-Mail"
            required
            aria-invalid={fehler.email ? true : undefined}
            aria-describedby={fehler.email ? "fehler-email" : undefined}
            className="h-14 w-full rounded-full bg-surface px-6 text-body placeholder:text-muted"
          />
          {fehler.email && <Meldung id="fehler-email">{fehler.email}</Meldung>}
        </div>

        <div className="mt-3">
          <label htmlFor="telefon" className="sr-only">
            Telefonnummer
          </label>
          <div className="relative">
            <input
              id="telefon"
              name="telefon"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={TELEFON_MAX}
              placeholder="Telefonnummer"
              aria-invalid={fehler.telefon ? true : undefined}
              aria-describedby={fehler.telefon ? "fehler-telefon" : undefined}
              className="h-14 w-full rounded-full bg-surface pr-16 pl-6 text-body placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={sendet}
              aria-label="Anfrage abschicken"
              className="absolute top-1/2 right-1.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-background disabled:opacity-60"
            >
              <ArrowRight aria-hidden="true" size={22} strokeWidth={1.5} />
            </button>
          </div>
          {fehler.telefon && <Meldung id="fehler-telefon">{fehler.telefon}</Meldung>}
        </div>

        <p aria-live="polite" className="mt-4 text-sm text-muted">
          {sendet ? "Ihre Anfrage wird gesendet …" : ergebnis.meldung}
        </p>
      </div>
    </form>
    </>
  );
}

function Meldung({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-2 px-6 text-sm text-accent">
      {children}
    </p>
  );
}

// Kleine Karte über dem Formular: KI-Bild (96 px breit), daneben Raum · Stil und die Wohnung
function Karte({ design }: { design: DesignKarte }) {
  return (
    <article className="mt-4 flex max-w-md items-center gap-4 bg-surface p-3">
      <div className="relative aspect-[3/2] w-24 shrink-0 overflow-hidden">
        <Image src={design.bild} alt="" fill sizes="96px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-body leading-snug">
          {design.raum} · {design.stilName}
        </h2>
        <p className="mt-1.5 text-small text-muted">{design.wohnungName}</p>
        <Link href="/beratung" className="mt-1 inline-flex min-h-11 items-center text-small underline underline-offset-2">
          Ohne Design anfragen
        </Link>
      </div>
    </article>
  );
}

function Bestaetigung({ termin, design }: { termin: string; design: DesignKarte | null }) {
  const text = useRef<HTMLParagraphElement>(null);
  // Fokus auf die Bestätigung, damit auch Screenreader sie sofort vorlesen
  useEffect(() => text.current?.focus(), []);

  return (
    <div className="mt-6 max-w-md">
      <p ref={text} tabIndex={-1} role="status" className="text-body leading-snug">
        {bestaetigung(termin, design)}
      </p>
      {design && (
        <div className="relative mt-6 aspect-[3/2] w-40 overflow-hidden bg-surface">
          <Image src={design.bild} alt={`${design.raum} im Stil ${design.stilName}`} fill sizes="160px" className="object-cover" />
        </div>
      )}
      <Link href={`/wohnung/${design?.wohnungId ?? "top-7"}`} className="mt-6 inline-flex min-h-11 items-center gap-2 text-body">
        <ArrowLeft aria-hidden="true" size={20} strokeWidth={1.5} />
        Zurück zur Wohnung
      </Link>
    </div>
  );
}

// Zufällige Kennung (UUID v4). crypto.randomUUID gibt es nur über https oder localhost – sonst selbst bauen.
function neueKennung(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
