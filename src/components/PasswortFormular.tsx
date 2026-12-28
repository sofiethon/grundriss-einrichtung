"use client";

import { useActionState } from "react";
import { passwortFestlegen, type PasswortZustand } from "@/app/kundenportal/actions";
import { FELD_KLASSE } from "@/components/verwaltung/Feld";

// „Passwort festlegen“ (INN-63): zweimal dasselbe Passwort, dann „Bestätigen“. Felder wie beim Anmelden.
const START: PasswortZustand = { meldung: null };

export default function PasswortFormular({ email }: { email: string }) {
  const [zustand, absenden, laeuft] = useActionState(passwortFestlegen, START);
  const beschrieben = zustand.meldung ? "passwort-meldung" : "passwort-hinweis";

  return (
    <form action={absenden} className="mt-8 space-y-3">
      {/* Für Passwort-Manager: zu welchem Konto das neue Passwort gehört */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />

      <label htmlFor="passwort" className="sr-only">
        Neues Passwort
      </label>
      <input
        id="passwort"
        name="passwort"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
        placeholder="Neues Passwort"
        aria-describedby={beschrieben}
        className={FELD_KLASSE}
      />

      <label htmlFor="wiederholung" className="sr-only">
        Passwort wiederholen
      </label>
      <input
        id="wiederholung"
        name="wiederholung"
        type="password"
        autoComplete="new-password"
        required
        maxLength={72}
        placeholder="Passwort wiederholen"
        aria-describedby={beschrieben}
        className={FELD_KLASSE}
      />

      <p id="passwort-hinweis" className="px-6 text-sm leading-snug text-muted">
        Mindestens 8 Zeichen.
      </p>

      <div className="pt-2">
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {laeuft ? "Wird gespeichert …" : "Bestätigen"}
        </button>
      </div>

      <p id="passwort-meldung" role="alert" className="min-h-5 px-6 text-sm leading-snug text-accent">
        {zustand.meldung}
      </p>
    </form>
  );
}
