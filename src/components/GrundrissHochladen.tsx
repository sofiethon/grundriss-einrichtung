"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { grundrissEintragen } from "@/app/kundenportal/actions";
import { browserClient } from "@/lib/supabase/browser";
import { GRUNDRISS_ARTEN, GRUNDRISS_BUCKET, GRUNDRISS_MAX_BYTES, GRUNDRISS_MELDUNG, grundrissArt } from "@/lib/grundriss-hochladen";

// „Ihr Grundriss“ im Kundenportal (INN-64): Datei wählen, „Hochladen“.
// Die Datei geht direkt vom Browser in den privaten Dateispeicher (in den Ordner der Kundin),
// danach trägt der Server sie ein. Passt die Datei nicht, wird nichts hochgeladen.

type Meldung = { text: string; ok: boolean } | null;

export default function GrundrissHochladen({ userId }: { userId: string }) {
  const router = useRouter();
  const dateiwahl = useRef<HTMLInputElement>(null);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [laeuft, starten] = useTransition();

  function hochladen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datei = dateiwahl.current?.files?.[0];
    if (!datei) return setMeldung({ text: GRUNDRISS_MELDUNG.keineDatei, ok: false });
    const art = grundrissArt(datei);
    if (!art || datei.size === 0 || datei.size > GRUNDRISS_MAX_BYTES) {
      return setMeldung({ text: GRUNDRISS_MELDUNG.datei, ok: false });
    }

    setMeldung(null);
    starten(async () => {
      const pfad = `${userId}/${crypto.randomUUID()}.${GRUNDRISS_ARTEN[art]}`;
      const { error } = await browserClient()
        .storage.from(GRUNDRISS_BUCKET)
        .upload(pfad, datei, { contentType: art, upsert: false });
      if (error) {
        console.error("Grundriss nicht hochgeladen:", error.message);
        // Der Dateispeicher selbst lehnt zu große Dateien und falsche Dateiarten ab
        const passtNicht = /size|exceed|mime|type/i.test(error.message);
        return setMeldung({ text: passtNicht ? GRUNDRISS_MELDUNG.datei : GRUNDRISS_MELDUNG.fehler, ok: false });
      }

      const { ok } = await grundrissEintragen({ pfad, dateiname: datei.name });
      if (!ok) return setMeldung({ text: GRUNDRISS_MELDUNG.fehler, ok: false });

      if (dateiwahl.current) dateiwahl.current.value = "";
      setMeldung({ text: GRUNDRISS_MELDUNG.angekommen, ok: true });
      router.refresh();
    });
  }

  return (
    <form onSubmit={hochladen} className="space-y-3">
      <label htmlFor="grundriss-datei" className="block px-6 text-sm text-muted">
        PDF oder Bild, höchstens 10 MB
      </label>
      <input
        ref={dateiwahl}
        id="grundriss-datei"
        name="grundriss"
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif"
        onChange={() => setMeldung(null)}
        aria-describedby="grundriss-meldung"
        className="block w-full text-sm text-muted file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-surface file:px-6 file:text-body file:text-foreground"
      />
      <div className="pt-2">
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 rounded-full bg-foreground px-8 text-body text-background disabled:opacity-60"
        >
          {laeuft ? "Wird hochgeladen …" : "Hochladen"}
        </button>
      </div>
      <p
        id="grundriss-meldung"
        role={meldung && !meldung.ok ? "alert" : "status"}
        className={`min-h-5 px-6 text-body leading-snug ${meldung?.ok ? "text-foreground" : "text-accent"}`}
      >
        {meldung?.text}
      </p>
    </form>
  );
}
