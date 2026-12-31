import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { erinnern } from "@/app/admin/anfragen/actions";
import { kalenderTermine } from "@/lib/freie-termine";
import { alleTermine, TERMIN_DAUER_MS, terminText } from "@/lib/termin";

// Admin → Anfragen, Abschnitt „Termine“: alle kommenden Kundentermine (Apple-Kalender und Admin)
// mit der Antwort aus dem Kundenportal. Wird ein Termin verschoben, ist er wieder „Noch offen“.

type Kundin = {
  user_id: string;
  vorname: string;
  nachname: string;
  email: string;
  aktiv_seit: string | null;
  termin_beginn: string | null;
  termin_ort: string | null;
};
type Antwort = { user_id: string; beginn: string; angenommen: boolean };

export default async function TermineUebersicht({ supabase }: { supabase: SupabaseClient }) {
  const [kundinnen, antworten, ausKalender] = await Promise.all([
    supabase
      .from("kundinnen")
      .select("user_id, vorname, nachname, email, aktiv_seit, termin_beginn, termin_ort")
      .returns<Kundin[]>(),
    supabase.from("termin_antworten").select("user_id, beginn, angenommen").returns<Antwort[]>(),
    kalenderTermine(TERMIN_DAUER_MS),
  ]);
  const fehler = kundinnen.error || antworten.error;
  if (fehler) console.error("Termine nicht lesbar:", fehler.code, fehler.message);

  const alle = kundinnen.data ?? [];
  const bekannt = new Set(alle.map((k) => k.email.toLowerCase()));
  const antwortZu = new Map(
    (antworten.data ?? []).map((a) => [`${a.user_id} ${new Date(a.beginn).getTime()}`, a.angenommen]),
  );

  const termine = [
    ...alle.flatMap((k) =>
      alleTermine(
        k,
        (ausKalender ?? []).filter((t) => t.email === k.email.toLowerCase()),
      ).map((t) => ({ ...t, kundin: k as Kundin | null, person: `${k.vorname} ${k.nachname}` })),
    ),
    // Einträge mit einer E-Mail, die nicht zum Portal eingeladen ist (oder vertippt)
    ...(ausKalender ?? [])
      .filter((t) => !bekannt.has(t.email))
      .map((t) => ({ beginn: t.beginn, ort: t.ort, kundin: null as Kundin | null, person: t.email })),
  ].sort((a, b) => new Date(a.beginn).getTime() - new Date(b.beginn).getTime());

  return (
    <section aria-labelledby="termine-titel" className="mt-6">
      <h2 id="termine-titel" className="border-b border-line pb-2 text-small text-muted">
        Termine
      </h2>
      {(fehler || ausKalender === null) && (
        <p className="mt-3 text-base">Die Termine konnten nicht vollständig geladen werden. Bitte laden Sie die Seite neu.</p>
      )}
      {termine.length === 0 ? (
        <p className="mt-3 text-base">
          Keine kommenden Termine.{" "}
          <Link href="/admin/kundinnen" className="underline underline-offset-2">
            Zu den Kund*innen
          </Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {termine.map((t) => {
            const k = t.kundin;
            const angenommen = k ? antwortZu.get(`${k.user_id} ${new Date(t.beginn).getTime()}`) : undefined;
            const status = !k
              ? "Nicht zum Portal eingeladen"
              : angenommen === true
                ? "Angenommen"
                : angenommen === false
                  ? "Passt nicht"
                  : "Noch offen";
            return (
              <li key={`${t.person} ${t.beginn}`}>
                <article className="bg-surface p-4">
                  <h3 className="text-body leading-snug">{terminText(t.beginn)}</h3>
                  <p className="mt-2 text-base break-words">
                    {t.person}
                    {t.ort && ` · ${t.ort}`}
                  </p>
                  <p className="mt-2 text-base">
                    <strong className="font-semibold">{status}</strong>
                    {k && !k.aktiv_seit && " · Portal-Einladung noch nicht angenommen"}
                  </p>
                  {k?.aktiv_seit && angenommen === undefined && (
                    <form action={erinnern.bind(null, k.user_id, t.beginn)} className="mt-2">
                      <button type="submit" className="min-h-11 rounded-full border border-foreground px-4 text-sm">
                        Per E-Mail erinnern
                      </button>
                    </form>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
