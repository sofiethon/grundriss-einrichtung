import type { InputHTMLAttributes, ReactNode } from "react";

// Bausteine der Formulare im Verwaltungsbereich (INN-27): Pill-Felder wie im Figma-Login, Meldung direkt am Feld,
// dunkle Pille „Speichern“.

export const FELD_KLASSE = "h-14 w-full rounded-full bg-surface px-6 text-body placeholder:text-muted";

export function Feld({
  name,
  label,
  fehler,
  hinweis,
  ...rest
}: { name: string; label: string; fehler?: string; hinweis?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const meldungId = `${name}-meldung`;
  return (
    <div>
      <label htmlFor={name} className="mb-2 block px-6 text-sm text-muted">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-invalid={fehler ? true : undefined}
        aria-describedby={fehler ? meldungId : undefined}
        className={FELD_KLASSE}
        {...rest}
      />
      {hinweis && !fehler && <p className="mt-2 px-6 text-sm leading-snug text-muted">{hinweis}</p>}
      <FeldMeldung id={meldungId} text={fehler} />
    </div>
  );
}

export function FeldMeldung({ id, text }: { id?: string; text?: string | null }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-2 px-6 text-sm leading-snug text-accent">
      {text}
    </p>
  );
}

export function SpeichernKnopf({ laeuft, children = "Speichern" }: { laeuft: boolean; children?: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={laeuft}
      className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
    >
      {laeuft ? "Wird gespeichert …" : children}
    </button>
  );
}

/** Rückmeldung nach dem Speichern, rechts neben dem Knopf */
export function Rueckmeldung({ text }: { text: string | null }) {
  return (
    <p role="status" className="text-sm leading-snug text-muted">
      {text}
    </p>
  );
}
