---
description: Den geprüften Pull Request zusammenführen – live prüfen, Issue auf Done, nächstes Issue nennen (nach docs/INNOLAB.md)
---

Die Person hat die Vorschau geprüft und sagt damit „Passt, merge“. Arbeite genau nach `docs/INNOLAB.md`, Abschnitt „Nach ‚Passt, merge‘“.

1. Finde den offenen Pull Request des aktuellen Branches. Gibt es keinen oder bist du auf `main`, sag das und hör auf.
2. Nur wenn der Build und die Vorschau grün sind (`gh pr checks`). Sonst sag in einem Satz, was fehlt, und hör auf.
3. Squash-Merge, Branch löschen, zurück auf `main`, `git pull`.
4. Warte, bis Vercel nach Production deployt hat, öffne die Live-Adresse und prüf das Issue dort kurz. Scheitert etwas: Revert als neuer Commit, und sag, was passiert ist.
5. Issue in Linear auf Done.
6. Sag zum Schluss:
   - die Live-Adresse („Das ist jetzt live: …“),
   - das nächste Issue aus der Zeile „Reihenfolge:“ in der Projektbeschreibung,
   - „Jetzt /clear – danach /ndu-issue [nächste Kennung].“

Beginn das nächste Issue nicht selbst.
