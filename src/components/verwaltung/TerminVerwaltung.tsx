"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { terminEntfernen, terminSpeichern, type TerminFelder } from "@/app/admin/kundinnen/actions";
import { FeldMeldung } from "@/components/verwaltung/Feld";
import { TERMIN_ORT_MAX, TERMIN_ORT_VORSCHLAEGE, terminText, zeitpunktZuWien } from "@/lib/termin";

// „Beratungstermin“ bei einer Kundin im Admin (INN-67): Datum, Uhrzeit (Wiener Zeit) und Ort eintragen,
// „Speichern“ ersetzt den alten Termin, „Entfernen“ löscht ihn. Die Kundin sieht ihn danach im Kundenportal.

type Meldung = { text: string; ok: boolean } | null;

const FELD = "h-14 w-full rounded-full bg-background px-6 text-body placeholder:text-muted";

export default function TerminVerwaltung({
  kundinId,
  beginn,
  ort,
  vorbei,
}: {
  kundinId: string;
  beginn: string | null;
  ort: string | null;
  vorbei: boolean;
}) {
  const router = useRouter();
  const start = beginn ? zeitpunktZuWien(beginn) : { datum: "", zeit: "" };
  const [datum, setDatum] = useState(start.datum);
  const [zeit, setZeit] = useState(start.zeit);
  const [wo, setWo] = useState(ort ?? "");
  const [fehler, setFehler] = useState<Partial<Record<TerminFelder, string>>>({});
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [laeuft, starten] = useTransition();

  const id = (feld: string) => `termin-${feld}-${kundinId}`;

  function speichern(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMeldung(null);
    setFehler({});
    starten(async () => {
      const ergebnis = await terminSpeichern({ kundinId, datum, zeit, ort: wo });
      if (!ergebnis.ok) {
        if (ergebnis.fehler && Object.keys(ergebnis.fehler).length > 0) return setFehler(ergebnis.fehler);
        return setMeldung({
          text: "Der Termin konnte gerade nicht gespeichert werden. Bitte versuchen Sie es noch einmal.",
          ok: false,
        });
      }
      setMeldung({ text: "Gespeichert.", ok: true });
      router.refresh();
    });
  }

  function entfernen() {
    setMeldung(null);
    setFehler({});
    starten(async () => {
      const { ok } = await terminEntfernen(kundinId);
      if (!ok) {
        return setMeldung({
          text: "Der Termin konnte gerade nicht entfernt werden. Bitte versuchen Sie es noch einmal.",
          ok: false,
        });
      }
      setDatum("");
      setZeit("");
      setWo("");
      setMeldung({ text: "Der Termin ist entfernt.", ok: true });
      router.refresh();
    });
  }

  const feldProps = (feld: TerminFelder) => ({
    id: id(feld),
    "aria-invalid": fehler[feld] ? true : undefined,
    "aria-describedby": fehler[feld] ? id(`${feld}-meldung`) : undefined,
  });

  return (
    <form onSubmit={speichern} className="mt-2 space-y-3" noValidate>
      <p className="text-sm leading-snug">
        {beginn && ort
          ? `${terminText(beginn)} · ${ort}${vorbei ? " – vorbei, die Kundin sieht ihn nicht mehr." : ""}`
          : "Noch kein Termin eingetragen."}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={id("datum")} className="mb-2 block px-6 text-sm text-muted">
            Datum
          </label>
          <input
            type="date"
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
            className={`${FELD} px-4`}
            {...feldProps("datum")}
          />
        </div>
        <div>
          <label htmlFor={id("zeit")} className="mb-2 block px-6 text-sm text-muted">
            Uhrzeit
          </label>
          <input
            type="time"
            step={300}
            value={zeit}
            onChange={(e) => setZeit(e.target.value)}
            className={`${FELD} px-4`}
            {...feldProps("zeit")}
          />
        </div>
      </div>
      <FeldMeldung id={id("datum-meldung")} text={fehler.datum} />
      <FeldMeldung id={id("zeit-meldung")} text={fehler.zeit} />

      <div>
        <label htmlFor={id("ort")} className="mb-2 block px-6 text-sm text-muted">
          Ort
        </label>
        <input
          type="text"
          list={id("ort-vorschlaege")}
          maxLength={TERMIN_ORT_MAX}
          placeholder="z. B. Bei Ihnen vor Ort"
          value={wo}
          onChange={(e) => setWo(e.target.value)}
          className={FELD}
          {...feldProps("ort")}
        />
        <datalist id={id("ort-vorschlaege")}>
          {TERMIN_ORT_VORSCHLAEGE.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <FeldMeldung id={id("ort-meldung")} text={fehler.ort} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {laeuft ? "Einen Moment …" : "Speichern"}
        </button>
        {beginn && (
          <button
            type="button"
            onClick={entfernen}
            disabled={laeuft}
            className="min-h-11 rounded-full border border-foreground px-6 text-body text-foreground disabled:opacity-60"
          >
            Entfernen
          </button>
        )}
      </div>
      <p
        role={meldung && !meldung.ok ? "alert" : "status"}
        className={`min-h-5 text-body leading-snug ${meldung?.ok ? "text-foreground" : "text-accent"}`}
      >
        {meldung?.text}
      </p>
    </form>
  );
}
