"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { unterlageEintragen, unterlageEntfernen } from "@/app/admin/kundinnen/actions";
import { browserClient } from "@/lib/supabase/browser";
import {
  UNTERLAGE_ARTEN,
  UNTERLAGE_BUCKET,
  UNTERLAGE_MAX_BYTES,
  UNTERLAGE_MELDUNG,
  UNTERLAGE_TITEL_MAX,
  unterlageArt,
} from "@/lib/unterlagen";

// „Unterlagen“ bei einer Kundin im Admin (INN-65): Datei wählen, Titel eintragen, „Bereitstellen“.
// Darunter ihre Unterlagen mit „Öffnen“ und „Entfernen“. Die Datei geht direkt vom Browser in den privaten
// Dateispeicher (Ordner der Kundin), danach trägt der Server sie ein.

export type UnterlageZeile = { id: string; titel: string; datum: string };
type Meldung = { text: string; ok: boolean } | null;

export default function UnterlagenVerwaltung({
  kundinId,
  unterlagen,
  fehler,
}: {
  kundinId: string;
  unterlagen: UnterlageZeile[];
  fehler: boolean;
}) {
  const router = useRouter();
  const dateiwahl = useRef<HTMLInputElement>(null);
  const titelFeld = useRef<HTMLInputElement>(null);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [laeuft, starten] = useTransition();
  const [entfernt, setEntfernt] = useState<string | null>(null);

  const dateiId = `unterlage-datei-${kundinId}`;
  const titelId = `unterlage-titel-${kundinId}`;
  const meldungId = `unterlage-meldung-${kundinId}`;

  function bereitstellen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datei = dateiwahl.current?.files?.[0];
    const titel = titelFeld.current?.value.trim() ?? "";
    if (!datei) return setMeldung({ text: UNTERLAGE_MELDUNG.keineDatei, ok: false });
    const art = unterlageArt(datei);
    if (!art || datei.size === 0 || datei.size > UNTERLAGE_MAX_BYTES) {
      return setMeldung({ text: UNTERLAGE_MELDUNG.datei, ok: false });
    }
    if (!titel) return setMeldung({ text: UNTERLAGE_MELDUNG.titel, ok: false });

    setMeldung(null);
    starten(async () => {
      const pfad = `${kundinId}/${crypto.randomUUID()}.${UNTERLAGE_ARTEN[art]}`;
      const { error } = await browserClient()
        .storage.from(UNTERLAGE_BUCKET)
        .upload(pfad, datei, { contentType: art, upsert: false });
      if (error) {
        console.error("Unterlage nicht hochgeladen:", error.message);
        const passtNicht = /size|exceed|mime|type/i.test(error.message);
        return setMeldung({ text: passtNicht ? UNTERLAGE_MELDUNG.datei : UNTERLAGE_MELDUNG.fehler, ok: false });
      }

      const { ok } = await unterlageEintragen({ kundinId, pfad, titel, dateiname: datei.name });
      if (!ok) return setMeldung({ text: UNTERLAGE_MELDUNG.fehler, ok: false });

      if (dateiwahl.current) dateiwahl.current.value = "";
      if (titelFeld.current) titelFeld.current.value = "";
      setMeldung({ text: UNTERLAGE_MELDUNG.bereitgestellt, ok: true });
      router.refresh();
    });
  }

  function entfernen(u: UnterlageZeile) {
    if (!window.confirm(`„${u.titel}“ wirklich entfernen? Die Kundin sieht die Unterlage danach nicht mehr.`)) return;
    setMeldung(null);
    setEntfernt(u.id);
    starten(async () => {
      const { ok } = await unterlageEntfernen(u.id);
      setEntfernt(null);
      if (!ok) return setMeldung({ text: UNTERLAGE_MELDUNG.entfernenFehler, ok: false });
      setMeldung({ text: `„${u.titel}“ ist entfernt.`, ok: true });
      router.refresh();
    });
  }

  return (
    <div>
      <form onSubmit={bereitstellen} className="mt-2 space-y-3">
        <label htmlFor={dateiId} className="block text-sm text-muted">
          PDF oder Bild, höchstens 20 MB
        </label>
        <input
          ref={dateiwahl}
          id={dateiId}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif"
          onChange={() => setMeldung(null)}
          aria-describedby={meldungId}
          className="block w-full text-sm text-muted file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-background file:px-6 file:text-body file:text-foreground"
        />
        <div>
          <label htmlFor={titelId} className="mb-2 block text-sm text-muted">
            Titel
          </label>
          <input
            ref={titelFeld}
            id={titelId}
            type="text"
            autoComplete="off"
            maxLength={UNTERLAGE_TITEL_MAX}
            placeholder="z. B. Entwurf Wohnzimmer"
            aria-describedby={meldungId}
            className="h-11 w-full rounded-full bg-background px-6 text-body placeholder:text-muted"
          />
        </div>
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {laeuft && !entfernt ? "Wird bereitgestellt …" : "Bereitstellen"}
        </button>
        <p
          id={meldungId}
          role={meldung && !meldung.ok ? "alert" : "status"}
          className={`min-h-5 text-body leading-snug ${meldung?.ok ? "text-foreground" : "text-accent"}`}
        >
          {meldung?.text}
        </p>
      </form>

      {fehler ? (
        <p className="mt-1 text-sm leading-snug">Die Unterlagen konnten gerade nicht geladen werden.</p>
      ) : unterlagen.length === 0 ? (
        <p className="mt-1 text-sm leading-snug">
          Noch keine Unterlage bereitgestellt.{" "}
          <a href={`#${dateiId}`} className="underline underline-offset-2">
            Datei auswählen
          </a>
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line border-t border-line">
          {unterlagen.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0 py-2">
                <p className="truncate text-sm leading-snug">{u.titel}</p>
                <p className="mt-0.5 text-sm text-muted">{u.datum}</p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <a
                  href={`/kundenportal/unterlage/${u.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center text-sm underline underline-offset-2"
                >
                  Öffnen
                </a>
                <button
                  type="button"
                  onClick={() => entfernen(u)}
                  disabled={laeuft}
                  className="min-h-11 text-sm underline underline-offset-2 disabled:opacity-60"
                >
                  {entfernt === u.id ? "Wird entfernt …" : "Entfernen"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
