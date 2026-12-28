"use client";

import { useActionState } from "react";
import { einladen, type EinladeZustand } from "@/app/admin/kundinnen/actions";
import { Feld, FeldMeldung, Rueckmeldung } from "@/components/verwaltung/Feld";

// „Kundin einladen“ (INN-63): Vorname, Nachname, E-Mail, dunkle Pille „Einladen“.
const START: EinladeZustand = { fehler: {}, meldung: null, ok: false, werte: { vorname: "", nachname: "", email: "" } };

export default function EinladeFormular() {
  const [zustand, absenden, laeuft] = useActionState(einladen, START);
  const w = zustand.werte;
  const f = zustand.fehler;
  // Nach dem Einladen leeren sich die Felder: neuer key je Rückmeldung
  const k = zustand.meldung ?? "";

  return (
    <form action={absenden} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Feld
          name="vorname"
          label="Vorname"
          autoComplete="off"
          maxLength={60}
          defaultValue={w.vorname}
          key={`v-${k}-${w.vorname}`}
          fehler={f.vorname}
        />
        <Feld
          name="nachname"
          label="Nachname"
          autoComplete="off"
          maxLength={80}
          defaultValue={w.nachname}
          key={`n-${k}-${w.nachname}`}
          fehler={f.nachname}
        />
      </div>
      <Feld
        name="email"
        label="E-Mail"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        defaultValue={w.email}
        key={`e-${k}-${w.email}`}
        fehler={f.email}
      />

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {laeuft ? "Wird eingeladen …" : "Einladen"}
        </button>
        {zustand.ok && <Rueckmeldung text={zustand.meldung} />}
      </div>
      {!zustand.ok && zustand.meldung && <FeldMeldung text={zustand.meldung} />}
    </form>
  );
}
