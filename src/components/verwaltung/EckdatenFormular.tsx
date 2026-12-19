"use client";

import { useActionState, useState } from "react";
import { eckdatenSpeichern, wohnungAnlegen, type FormZustand } from "@/app/admin/wohnungen/actions";
import { Feld, FeldMeldung, Rueckmeldung, SpeichernKnopf } from "@/components/verwaltung/Feld";
import { slugAusTitel, slugBeimTippen } from "@/lib/slug";

// Abschnitt „Eckdaten“ (INN-27). Neu: mit Feld „Adresse der Wohnung“, die aus dem Titel entsteht und vor dem
// ersten Speichern noch änderbar ist. Beim Bearbeiten steht sie fest da – sie ist auf der Visitenkarte gedruckt.

type Werte = { titel: string; adresse: string; zimmer: string; flaeche_m2: string };

export default function EckdatenFormular({ slug, start }: { slug: string | null; start: Werte }) {
  const aktion = slug ? eckdatenSpeichern.bind(null, slug) : wohnungAnlegen;
  const [zustand, absenden, laeuft] = useActionState<FormZustand, FormData>(aktion, {
    fehler: {},
    meldung: null,
    werte: { ...start, slug: slug ?? "" },
  });
  const w = zustand.werte;
  const f = zustand.fehler;

  // Adresse folgt dem Titel, bis sie von Hand geändert wird
  const [titel, setTitel] = useState(w.titel ?? "");
  const [eigeneAdresse, setEigeneAdresse] = useState<string | null>(w.slug || null);
  const neueAdresse = eigeneAdresse ?? slugAusTitel(titel);

  return (
    <form action={absenden} noValidate className="space-y-4">
      <Feld
        name="titel"
        label="Titel"
        placeholder="Top 12 · 3 Zimmer · 78 m²"
        maxLength={80}
        value={titel}
        onChange={(e) => setTitel(e.target.value)}
        fehler={f.titel}
      />

      {slug ? (
        <p className="px-6 text-sm leading-snug text-muted">
          Adresse der Wohnung: /wohnung/{slug} (fest, steht auf der Visitenkarte)
        </p>
      ) : (
        <Feld
          name="slug"
          label="Adresse der Wohnung"
          placeholder="top-12-3-zimmer-78-m2"
          maxLength={60}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={neueAdresse}
          onChange={(e) => setEigeneAdresse(slugBeimTippen(e.target.value))}
          fehler={f.slug}
          hinweis={`/wohnung/${neueAdresse || "…"} – nach dem ersten Speichern ist sie fest.`}
        />
      )}

      <Feld name="adresse" label="Adresse (Straße, Ort)" defaultValue={w.adresse} maxLength={120} fehler={f.adresse} key={`a-${w.adresse}`} />

      <div className="grid grid-cols-2 gap-3">
        <Feld
          name="zimmer"
          label="Zimmer"
          inputMode="numeric"
          defaultValue={w.zimmer}
          key={`z-${w.zimmer}`}
          fehler={f.zimmer}
        />
        <Feld
          name="flaeche_m2"
          label="Fläche in m²"
          inputMode="decimal"
          defaultValue={w.flaeche_m2}
          key={`f-${w.flaeche_m2}`}
          fehler={f.flaeche_m2}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <SpeichernKnopf laeuft={laeuft} />
        {zustand.meldung === "Gespeichert." ? <Rueckmeldung text={zustand.meldung} /> : null}
      </div>
      {zustand.meldung && zustand.meldung !== "Gespeichert." && <FeldMeldung text={zustand.meldung} />}
    </form>
  );
}
