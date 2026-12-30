"use client";

import { useActionState } from "react";
import { veroeffentlichenSpeichern, type FormZustand } from "@/app/admin/wohnungen/actions";
import { FeldMeldung, SpeichernKnopf } from "@/components/verwaltung/Feld";

// Abschnitt „Veröffentlichen“ (INN-27): Häkchen zu den Fotos und „Entwurf“ oder „Veröffentlicht“.
// Ohne Häkchen bleibt die Wohnung ein Entwurf – das prüft der Server. Nach dem Speichern geht es zur Seite „Fertig.“

export default function VeroeffentlichenFormular({
  slug,
  freigabe,
  veroeffentlicht,
  inseriert,
}: {
  slug: string;
  freigabe: boolean;
  veroeffentlicht: boolean;
  inseriert: boolean;
}) {
  const [zustand, absenden, laeuft] = useActionState<FormZustand, FormData>(veroeffentlichenSpeichern.bind(null, slug), {
    fehler: {},
    meldung: null,
    werte: {
      fotos_freigabe: freigabe ? "ja" : "",
      status: veroeffentlicht ? "veroeffentlicht" : "entwurf",
      portfolio: inseriert ? "aktuell" : "projekte",
    },
  });
  const w = zustand.werte;
  const fehler = zustand.fehler.fotos_freigabe;
  // Nach jedem Speichern neu aufbauen, damit die Felder zeigen, was gilt
  const schluessel = `${w.fotos_freigabe}-${w.status}-${w.portfolio}-${zustand.meldung}`;

  return (
    <form action={absenden} key={schluessel}>
      <label className="flex gap-3 text-body leading-snug">
        <input
          type="checkbox"
          name="fotos_freigabe"
          value="ja"
          defaultChecked={w.fotos_freigabe === "ja"}
          aria-describedby="freigabe-text"
          aria-invalid={fehler ? true : undefined}
          className="mt-0.5 size-5 shrink-0 accent-foreground"
        />
        <span>
          Ich darf diese Fotos zeigen und von einer KI bearbeiten lassen.
          <span id="freigabe-text" className="mt-1 block text-sm text-muted">
            Zustimmung der Eigentümer*innen liegt vor. Auf den Fotos sind keine Personen, Namen oder Dokumente zu erkennen.
          </span>
        </span>
      </label>
      <FeldMeldung text={fehler} />

      <fieldset className="mt-5">
        <legend className="mb-1 text-sm text-muted">Status</legend>
        {[
          { wert: "entwurf", text: "Entwurf – nur für mich sichtbar" },
          { wert: "veroeffentlicht", text: "Veröffentlicht – für alle mit dem Link" },
        ].map((s) => (
          <label key={s.wert} className="flex min-h-11 items-center gap-3 text-body">
            <input
              type="radio"
              name="status"
              value={s.wert}
              defaultChecked={w.status === s.wert}
              className="size-5 shrink-0 accent-foreground"
            />
            {s.text}
          </label>
        ))}
      </fieldset>

      <fieldset className="mt-5">
        <legend className="mb-1 text-sm text-muted">Portfolio</legend>
        {[
          { wert: "aktuell", text: "Aktuell inseriert – mit KI-Raumgestaltung" },
          { wert: "projekte", text: "Bisheriges Projekt – ohne KI" },
        ].map((p) => (
          <label key={p.wert} className="flex min-h-11 items-center gap-3 text-body">
            <input
              type="radio"
              name="portfolio"
              value={p.wert}
              defaultChecked={w.portfolio === p.wert}
              className="size-5 shrink-0 accent-foreground"
            />
            {p.text}
          </label>
        ))}
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <SpeichernKnopf laeuft={laeuft} />
      </div>
      <FeldMeldung text={zustand.meldung} />
    </form>
  );
}
