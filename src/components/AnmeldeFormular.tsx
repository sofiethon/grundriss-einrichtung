"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { anmelden, type AnmeldeZustand } from "@/app/anmelden/actions";

const START: AnmeldeZustand = { meldung: null, email: "" };

// Anmeldeformular wie im Figma-Login: Pill-Felder in Background 02, dunkler runder Pfeil-Knopf.
export default function AnmeldeFormular({ ziel }: { ziel: string }) {
  const [zustand, absenden, laeuft] = useActionState(anmelden, START);

  return (
    <form action={absenden} className="mt-8">
      {/* Wohin es nach der Anmeldung geht; der Server nimmt nur feste Ziele an */}
      <input type="hidden" name="weiter" value={ziel} />
      <label htmlFor="email" className="sr-only">
        E-Mail
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        inputMode="email"
        required
        defaultValue={zustand.email}
        key={zustand.email}
        placeholder="E-Mail"
        aria-describedby={zustand.meldung ? "anmelde-meldung" : undefined}
        className="h-14 w-full rounded-full bg-surface px-6 text-body placeholder:text-muted"
      />

      <label htmlFor="passwort" className="sr-only">
        Passwort
      </label>
      <div className="relative mt-3">
        <input
          id="passwort"
          name="passwort"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Passwort"
          aria-describedby={zustand.meldung ? "anmelde-meldung" : undefined}
          className="h-14 w-full rounded-full bg-surface pr-16 pl-6 text-body placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={laeuft}
          aria-label="Anmelden"
          className="absolute top-1/2 right-1.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-60"
        >
          <ArrowRight aria-hidden="true" size={22} strokeWidth={1.5} />
        </button>
      </div>

      <p id="anmelde-meldung" role="alert" className="mt-4 min-h-5 px-6 text-sm text-accent">
        {zustand.meldung}
      </p>
    </form>
  );
}
