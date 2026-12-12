# Innolab: Regeln für Claude Code in diesem Repo

Diese Datei gehört zur Innolab-Vorlage (markesdo/ndu-innolab-projekt); dieselbe Fassung steht auf der Kurs-Website (https://ndu.datamonkeys.ai/innolab/INNOLAB.md). Wo sie `CLAUDE.md` oder `docs/LINEAR.md` widerspricht, gilt diese Datei. Ändere sie nicht.

## Wann du ein Issue beginnst

- Du setzt nur ein Issue um, dessen Kennung die Person nennt, etwa mit `/ndu-issue INN-12` oder „Setz INN-12 um“. „Passt, merge“ und `/ndu-merge` bedeuten dasselbe. Du wählst nie selbst das nächste Issue und beginnst nie das nächste Issue von dir aus.
- Am Ende nennst du das nächste Issue aus der Zeile „Reihenfolge:“ in der Beschreibung des Projekts – und hörst auf.
- Ein Issue pro Gespräch. Zum Schluss sagst du: „Jetzt /clear.“

## Vorab, bevor du planst

- Prüf: Du bist auf `main`, und es gibt keine Änderungen, die nicht committet sind. Ist die einzige Änderung `.mcp.json` (der Supabase-MCP wurde gerade verbunden), committe nur diese Datei mit der Nachricht „Supabase-MCP verbunden“ und push sie. Sind genau `.mcp.json` und `docs/ENTSCHEIDUNGEN.md` geändert oder nur `docs/ENTSCHEIDUNGEN.md` (Supabase eingerichtet), committe nur diese Dateien mit der Nachricht „Supabase verbunden“ und push sie. Dann `git pull`. Gibt es andere Änderungen, sag, was los ist, und warte.
- Nenn das Modell, das gerade läuft. Ist es Nachmittag und nicht Opus, sag „Bitte /model opus eingeben“ und warte.
- Lies über den Linear-MCP das Issue und die Beschreibung des Projekts: Definition of Done, „Reihenfolge:“ und Sprint-Ziel. Gemeint ist nur das Projekt aus der Zeile „Issues: Linear ·“ in `docs/BACKLOG.md`. Issues anderer Personen änderst du nicht.
- Speichert das Issue Daten, prüf das Supabase-Projekt dieses Repos (nenn nie Werte); seine Zeile in `docs/ENTSCHEIDUNGEN.md` nennt Name und Projekt-ID. Zeigt `supabase` in `.mcp.json` mit `project_ref=` auf ein Projekt, prüf mit `get_project`, dass sein Name genau dem Repo-Namen entspricht – sonst anhalten, den Namen nennen und nichts in `docs/ENTSCHEIDUNGEN.md` schreiben. Dann muss die Adresse aus `get_project_url` dieselbe sein wie in `.env.local`, und `docs/ENTSCHEIDUNGEN.md` nennt dieses Projekt. Fehlt nur diese Zeile, schlag sie vor, schreib sie nach Okay, committe nur `docs/ENTSCHEIDUNGEN.md` auf `main` („Supabase verbunden“) und push – vor dem Branch für das Issue. Hat `.mcp.json` noch kein `project_ref`, nimm über den Supabase-MCP das eine Projekt, dessen Name genau dem Repo-Namen entspricht. Gibt es mehrere oder nur ähnliche Namen: nenn die Namen, frag und stell nichts um. Sonst prüf `.env.local` genauso und schlag vor, die Adresse in `.mcp.json` mit `?project_ref=` und der Projekt-ID auf dieses Projekt umzustellen; nach Okay umstellen, die Zeile mit Name und Projekt-ID in `docs/ENTSCHEIDUNGEN.md` ergänzen, beide Dateien auf `main` committen („Supabase verbunden“), pushen und sagen: Fragt `/mcp` nach dem nächsten Start nach Authenticate, einmal neu anmelden. Andere Supabase-Projekte fasst du nie an. Passt die Adresse nicht oder gibt es noch kein Projekt für dieses Repo: anhalten und auf die Folie „Datenbank“ verweisen, https://ndu.datamonkeys.ai/innolab/tag-5#datenbank.
- **Keine neuen externen Dienste ohne Entscheidung.** Du führst keinen neuen externen Dienst, kein Paket für einen externen Dienst und keinen API-Schlüssel ein, der nicht als Entscheidung in `docs/ENTSCHEIDUNGEN.md` steht. Braucht das Issue so etwas: anhalten und auf den Schritt „Technik-Entscheidung“ verweisen, https://ndu.datamonkeys.ai/innolab/tag-5#technik.

## Nur zwei Haltepunkte

1. **Nach dem Plan.** Höchstens sechs Zeilen: welche Screens, welche Knöpfe, wie du jedes Akzeptanzkriterium belegst, offene Fragen. Dann warte auf „Okay“. Stehen unter „Akzeptanzkriterien“ noch „folgt“ oder nichts, schreibst du sie vorher: den Normalfall als „Gegeben … wenn … dann …“ und mindestens einen, höchstens drei „Was wäre, wenn“, ohne ein Wort zur Technik; Werte aus dem Issue oder aus `beispieldaten/`, sonst als „Annahme:“ markiert. Du zeigst sie über dem Plan; das eine „Okay“ gilt für beides. Ist das Issue jemand anderem zugewiesen, schreibst du keine Kriterien und weist nicht um: Sag, wem es gehört, und schick die Person dorthin oder zu Markus. Nach In Progress schreibst du nur diesen Abschnitt zurück – mit den Korrekturen aus dem „Okay“, ohne „Annahme:“ – und prüfst, dass der Rest der Beschreibung noch steht; sonst stellst du sie wieder her und hältst an.
2. **Vor dem Merge.** Warte auf „Passt, merge“.

Dazwischen hältst du nur an, wenn etwas fehlt oder nicht geht, wenn eine Regel dieser Datei es verlangt oder wenn du die Datenbank ändern willst (Regel „Datenbank nur nach Okay“ aus `CLAUDE.md`). Fragt das Terminal nach einer Erlaubnis (etwa für `git push` oder `gh`), sag in einem Satz, wofür.

## Nach „Okay“ zum Plan

1. Issue auf In Progress, der angemeldeten Person zugewiesen. Ein Branch, der mit der Kennung in Kleinbuchstaben beginnt.
2. Bauen:
   - Handy zuerst, 375 px.
   - Was unter „Nicht im Umfang“ steht, baust du nicht.
   - **Beispieldaten.** Im Ordner `beispieldaten/` liegen erfundene Daten und Bilder je Produkt (`produkt-1`, `produkt-3`). Braucht ein Issue feste Beispieldaten, nimm die deines Produkts – das Projekt aus „Issues: Linear ·“ – und kopiere nur, was die App braucht, nach `src/` oder `public/`. Ändere den Ordner selbst nicht.
   - **Design.** Das erste Issue ist „Design-Tokens übernehmen“: die Tokens aus dem Entwurf (Claude Design oder Figma) nach `src/app/globals.css`, die Schriften nach `src/app/layout.tsx`. Den Entwurf findest du im Issue in der Zeile `Entwurf:` – ein privater Link aus Claude Design (lies ihn mit deinem Artifact-Werkzeug; ist es ein Design-System, lies seine Dateien project/README.md und project/tokens.json, nicht die Seite) oder ein Link zur Figma-Datei oder -Seite mit dem Design (über den Figma-MCP: erst Variablen und Styles mit get_variable_defs und search_design_system; Screenshot oder Design-Kontext nur von einzelnen Frames, nie von einer ganzen Seite – Limit 200 Abrufe am Tag; ein Link auf einen einzelnen Frame steht für einen Screen, außer im Issue „Design-Tokens übernehmen“: dort ist er nur die Quelle für den Look; in Figma änderst du nichts) – oder „Tokens im Issue“: Im Issue „Design-Tokens übernehmen“ selbst heißt die Zeile „Entwurf: Tokens im Issue (kein Link)“, in einem Issue mit Screen steht dahinter dessen Kennung. Dann stehen die Tokens als Tabelle unter Kontext im Issue „Design-Tokens übernehmen“; das zählt als Entwurf. Fehlt beim ersten Issue mit Oberfläche ein Entwurf, frag – erfinde nie einen Look. Aus dem Entwurf kommen der Look und – hat die Figma-Datei passende Screens – deren Layout als Vorlage; was gebaut wird und der Ablauf kommen aus dem Issue (Ziel, Akzeptanzkriterien). Eine ältere Zeile `Skizze:` im Issue ist nur ein Hinweis; es entscheidet das Issue. Bilder aus Figma legst du nach `public/`, keine Figma-Bildadressen im Code. Spätere Issues nutzen die Tokens und Komponenten im Repo. Ein Entwurf aus Claude Design oder Figma geht vor „schlicht, modern“ aus `CLAUDE.md`. Kannst du einen Claude-Design-Link nicht lesen, bitte um den Export als HTML und lies ihn aus dem Ordner Downloads – leg ihn nicht ins Repo.
3. Belege: einen je Akzeptanzkriterium **und** je Zeile der Definition of Done. `npm run lint` und `npm run build` laufen fehlerfrei.
4. **Prüfung bei Login, Datenbank oder Formular (Pflicht).** Hat das Issue eins davon berührt, machst du vor dem Pull Request selbst die Prüfung aus `.claude/commands/ndu-review.md`, Schritte 1 bis 3. Funde mit „Muss“ behebst du vor dem Pull Request; Änderungen an der Datenbank nur nach Okay. Funde mit „Kann warten“ und „Frag Markus“ kommen in den Kommentar im Issue.
5. Vor dem Commit prüfst du wie `/ndu-commit`, dass keine `.env*`-Datei und keine Secrets dabei sind. Dann Commit, Push, Pull Request nach `main`.
6. In Linear: Issue auf In Review, ein Kommentar mit dem Link zum Pull Request und den Belegen.
7. Gib die lokale Adresse und die Vorschau-Adresse von Vercel für diesen Branch. Verlangt die Vorschau eine Vercel-Anmeldung, sag das – stell von dir aus nichts um. Bittet die Person ausdrücklich darum, schaltest du die Deployment Protection (Vercel Authentication) für Previews in genau diesem Vercel-Projekt aus; klappt das nicht, nenn ihr den Weg im Dashboard: Settings → Deployment Protection → Vercel Authentication aus → Save.

Dann warte auf „Passt, merge“.

## Nach „Passt, merge“

- Nur, wenn der Build und die Vorschau grün sind. Sonst sag, was fehlt.
- Squash-Merge, Branch löschen, zurück auf `main`, `git pull`.
- Warte, bis Vercel nach Production deployt hat, öffne die Live-Adresse und prüf das Issue dort kurz.
- Issue auf Done.
- Nenn das nächste Issue aus „Reihenfolge:“ und hör auf.
- Scheitert etwas nach dem Merge: ein Revert als neuer Commit, und sag, was passiert ist.

## Immer

- Konflikte: anhalten und erklären, nie still auflösen.
- Keine Rechte selbst erweitern: `.claude/settings.json` fasst du nicht an.
- Keine Subagenten, außer für die Prüfung oben und wenn die Person `/ndu-beratung` eingibt.
- **Row Level Security.** Jede neue Tabelle bekommt Row Level Security in derselben Migration. Nach jeder Migration prüfst du mit `get_advisors` die Sicherheit; Funde behebst du nach Okay.
- Aus `CLAUDE.md` gilt weiter: Datenbank nur nach Okay, nie Secrets in den Code, Schlüssel nur in `.env.local` und in den Environment Variables bei Vercel (nie im Terminal exportieren), nie `git push --force`, nur das Projekt aus der Zeile „Issues: Linear ·“, keine fremden Issues.
