---
description: Ein Issue aus Linear umsetzen – Plan zeigen, nach „Okay“ bauen bis zum Pull Request mit Vorschau-Link (nach docs/INNOLAB.md)
argument-hint: "[Kennung, z. B. INN-5]"
---

Setz das Issue $ARGUMENTS um – genau nach `docs/INNOLAB.md`. Die Regeln dort gelten vollständig; hier nur der Ablauf zum Mitlesen.

Fehlt eine Kennung, frag danach und warte. Wähl nie selbst ein Issue.

1. **Vorab** (INNOLAB.md, „Vorab, bevor du planst“): `main`, sauber, `git pull`; Modell nennen; Issue und Projektbeschreibung über den Linear-MCP lesen; bei Speichern den Supabase-MCP prüfen; keine neuen externen Dienste ohne Eintrag in `docs/ENTSCHEIDUNGEN.md`.
2. **Lesen, dann Plan.**
   - Steht im Issue eine Zeile `Entwurf:` (oder ein Link in den Argumenten), lies den Entwurf zuerst – Figma über den Figma-MCP, Claude Design mit dem Artifact-Werkzeug. Zeigt ein Screen Inhalte, für die es in der App noch keinen Weg gibt, lies `beispieldaten/README.md` und die JSON-Datei deines Produkts. Gibt es für dein Produkt keinen Ordner, frag, statt Daten zu erfinden oder die eines anderen Produkts zu nehmen.
   - **Kriterien, wenn sie fehlen.** Steht unter „Akzeptanzkriterien“ noch „folgt“ oder nichts: Ist das Issue jemand anderem zugewiesen, halt an, sag, wem es gehört, und schick die Person zu ihr oder zu Markus – du schreibst dann keine Kriterien und weist das Issue nicht um, auch nicht, wenn die Person es erlaubt. Sonst schreib die Kriterien jetzt, nach dem Lesen: den Normalfall als „Gegeben … wenn … dann …“ und mindestens einen, höchstens drei „Was wäre, wenn“, ohne ein Wort zur Technik. Die Werte nimmst du aus dem Issue oder den Beispieldaten. Nur wo beides keinen hergibt, schlägst du einen vor und markierst ihn mit „Annahme:“ – die Person sieht ihn vor ihrem „Okay“; das ist eine Frage, kein erfundener Wert. Zeig die Kriterien über dem Plan; sie zählen nicht zu den sechs Zeilen.
   - **Plan**, höchstens sechs Zeilen: welche Screens, welche Knöpfe, wie du jedes Akzeptanzkriterium belegst, offene Fragen. Hast du Beispieldaten gelesen, heißt eine der sechs Zeilen „Beispieldaten:“ und nennt die Dateien, die du nimmst – sonst „Beispieldaten: keine“.
   - **Dann warte auf „Okay“.** Es gilt für Kriterien und Plan.
3. Nach „Okay“ (INNOLAB.md, „Nach ‚Okay‘ zum Plan“): In Progress, dir zugewiesen. Hast du Kriterien geschrieben: Korrekturen aus dem „Okay“ einarbeiten, „Annahme:“ streichen (der Wert ist jetzt abgemacht), dann im Issue nur den Abschnitt „Akzeptanzkriterien“ ersetzen – als Patch der Beschreibung; nur wenn das nicht geht, die Beschreibung lesen, nur diesen Abschnitt ändern und ganz zurückschicken. Danach prüfen, dass die Zeile „Entwurf:“, die anderen Abschnitte, Token-Tabelle und Bilder noch da sind. Fehlt etwas: die Beschreibung aus Schritt 1 wiederherstellen und anhalten. Danach: Branch, bauen, Belege je Kriterium und je Zeile der Definition of Done, Prüfung bei Login/Datenbank/Formular, Commit ohne Secrets, Push, Pull Request, In Review mit Kommentar.
4. Zum Schluss, in einfachen Worten:
   - die lokale Adresse und die Vorschau-Adresse von Vercel,
   - je Akzeptanzkriterium, was die Person in der Vorschau sehen soll,
   - der Satz: „Prüf die Vorschau im Browser (Handy-Ansicht: ⌥⌘I, dann ⇧⌘M). Passt alles: /ndu-merge. Sonst sag mir in deinen Worten, was anders sein soll – sonst ändere ich nichts.“

Nicht mergen. Kein nächstes Issue beginnen.
