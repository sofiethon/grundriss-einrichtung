"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { projektstandSpeichern } from "@/app/admin/kundinnen/actions";
import Auswahl from "@/components/verwaltung/Auswahl";
import { PROJEKTSTAENDE } from "@/lib/projektstand";

// „Projektstand“ bei einer Kundin im Admin (INN-66): Schritt wählen, „Speichern“ – die Kundin sieht ihn
// danach in der Schrittleiste im Kundenportal.

type Meldung = { text: string; ok: boolean } | null;

export default function ProjektstandVerwaltung({ kundinId, stand }: { kundinId: string; stand: string }) {
  const router = useRouter();
  const [wert, setWert] = useState(stand);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [laeuft, starten] = useTransition();

  const feldId = `projektstand-${kundinId}`;
  const meldungId = `projektstand-meldung-${kundinId}`;

  function speichern(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMeldung(null);
    starten(async () => {
      const { ok } = await projektstandSpeichern({ kundinId, stand: wert });
      if (!ok) {
        return setMeldung({
          text: "Der Projektstand konnte gerade nicht gespeichert werden. Bitte versuchen Sie es noch einmal.",
          ok: false,
        });
      }
      setMeldung({ text: "Gespeichert.", ok: true });
      router.refresh();
    });
  }

  return (
    <form onSubmit={speichern} className="mt-2 space-y-3">
      <Auswahl
        id={feldId}
        label="Schritt"
        optionen={PROJEKTSTAENDE.map((s) => ({ wert: s.wert, text: s.text }))}
        wert={wert}
        onChange={(w) => {
          setWert(w);
          setMeldung(null);
        }}
        beschreibungId={meldungId}
        aufKarte
      />
      <button
        type="submit"
        disabled={laeuft}
        className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
      >
        {laeuft ? "Wird gespeichert …" : "Speichern"}
      </button>
      <p
        id={meldungId}
        role={meldung && !meldung.ok ? "alert" : "status"}
        className={`min-h-5 text-body leading-snug ${meldung?.ok ? "text-foreground" : "text-accent"}`}
      >
        {meldung?.text}
      </p>
    </form>
  );
}
