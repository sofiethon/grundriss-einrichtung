# Entscheidungen

> Hier hält Claude fest, was im Projekt festgelegt wurde, damit es in späteren Sessions noch gilt.
> Format: Datum — Entscheidung — Grund

- 2026-10-08 — Stack: Next.js + Tailwind + Supabase + Vercel — Kursvorgabe
- 2026-10-08 — Sprache der Oberfläche: Deutsch — Zielgruppe NDU-Studierende
- 2026-12-12 — Produktname Grundriss & Einrichtungsberatung — aus dem Produkt-Brief
- 2026-12-12 — Issues liegen in Linear, Team INN, Projekt Produkt 1 · Grundriss & Einrichtungsberatung; es gilt docs/INNOLAB.md
- 2026-12-12 — Die Oberfläche siezt die Besucher*innen („Ihre Anfrage …“, „Bitte tragen Sie …“); das gilt statt des Duzens aus CLAUDE.md — Entscheidung der Product Ownerin bei den Akzeptanzkriterien von INN-3
- 2026-12-12 — Kein externer Dienst in Slice 1, nur Next.js, Supabase und Vercel — kein Issue (INN-1 bis INN-3) braucht mehr
- 2026-12-12 — Anfragen aus „Beratung ausmachen“ (INN-3) liegen in einer Supabase-Tabelle; Sofie sieht sie im Supabase-Dashboard, kein eigener Admin-Bildschirm — einfachste Lösung, kostenlos, nichts Neues
- 2026-12-12 — Wohnungen, Räume, Fotos und Möbel liegen in Supabase (Tabellen und Dateispeicher wohnungen); öffentlich lesbar ist nur, was zu einer veröffentlichten Wohnung gehört. — Entscheidung Markus, 12.12.; Voraussetzung für mehrere Wohnungen
- 2026-12-12 — Der QR-Code der Visitenkarte entsteht mit einem kostenlosen QR-Generator im Browser, außerhalb der App, nach dem ersten Deploy — gehört aufs Papier, nicht in die App
- 2026-12-12 — Headline der Website in Domine Medium (Google Fonts) statt Superclarendon — Superclarendon ist keine freie Web-Schrift; Domine kommt ihr am nächsten, kein neuer Dienst (INN-2)
- 2026-12-12 — Supabase-Projekt grundriss-einrichtung (Projekt-ID vcmhpvjcjnbcfsmdhcwi, Region eu-central-1). Claude arbeitet über den Supabase-MCP nur in diesem Projekt. — Datenbank für INN-3
- 2026-12-12 — Keine Fokus-Anzeige (kein Rahmen, keine Unterstreichung), auch nicht bei Bedienung mit der Tastatur — bewusste Entscheidung der Product Ownerin bei INN-3, abweichend von der Regel „Fokus-Rahmen nie entfernen, nur ersetzen“ aus CLAUDE.md; Folge: Wer ohne Maus bedient, sieht nicht, wo er gerade ist
- 2026-12-12 — Pakete three, @react-three/fiber und @react-three/drei für die 3D-Ansicht — Entscheidung Markus, 12.12.; kein externer Dienst. Gebaut ist INN-12 nur mit three (fiber und drei sind freigegeben, aber nicht installiert) — so belassen, Entscheidung Sofie, 12.12.
- 2026-12-12 — Externer Dienst: Vercel AI Gateway für KI-Bilder im Redesign (Paket ai; Modell google/gemini-nano-banana-3 mit Anweisungstext P1, Ersatz google/gemini-3-pro-image; gewählt nach zwei Tests vom 12.12., Bilder in INN-21). Anmeldung über das OIDC-Token meines eigenen Vercel-Projekts, kein Schlüssel im Code; Budget 10 $ im Monat. — Entscheidung Markus, 12.12.; ersetzt „Kein externer Dienst in Slice 1“
- 2026-12-12 — Kostenbremse Redesign: 5 neue Bilder pro Besucher*in und Tag, 30 pro Tag insgesamt, gezählt in Supabase; fertige Bilder werden wiederverwendet; REDESIGN_AKTIV=true schaltet das Erzeugen ein. — Entscheidung Markus, 12.12.
- 2026-12-12 — SUPABASE_SECRET_KEY nur in Server-Routen, nie mit NEXT_PUBLIC_. Nur der Server schreibt Designs, Zähler und KI-Bilder. — damit niemand über die Website Bilder ablegen oder die Grenze umgehen kann
- 2026-12-12 — Paket sharp zum Verkleinern der Bilder am Server — kein externer Dienst
- 2026-12-12 — Nur meine eigenen Wohnungsfotos gehen an die KI; Käufer*innen laden nichts hoch. — Entscheidung Markus, 12.12.
- 2026-12-12 — Die Redesign-Route liest das Foto direkt aus den Projektdateien (public/), nicht über die Website-Adresse — sonst blockiert der Vercel-Login der Vorschau den Abruf, und eine gefälschte Adresse im Aufruf könnte ein fremdes Bild unterschieben; gilt weiter: nur Fotos aus den eigenen Wohnungsdaten (INN-21)
- 2026-12-12 — Paket react-compare-slider für den Vorher/Nachher-Regler — Entscheidung Markus, 12.12.; kein externer Dienst
- 2026-12-19 — AI Gateway mit eigenem Schlüssel aus meinem Vercel-Team (AI_GATEWAY_API_KEY, nur bei Vercel als Secret und in .env.local), Budget 10 $ im Monat am Schlüssel; ersetzt die Anmeldung über das OIDC-Token und den Schlüssel von Markus (18.12.) — Entscheidung Sofie, 19.12.
- 2026-12-12 — Paket zod für die Prüfung von Eingaben — Entscheidung Markus, 12.12.; kein externer Dienst
- 2026-12-12 — Paket @supabase/ssr für die Anmeldung über Cookies — Entscheidung Markus, 12.12.; kein externer Dienst
- 2026-12-19 — Anmeldung (INN-25): nur Sofies Konto, Registrierung in Supabase aus; ADMIN_EMAIL nur in .env.local und bei Vercel (Typ Config); Zugang zu /admin nur mit Zeile in der Tabelle admins, geprüft über private.ist_admin() (eigener Bereich „private“, damit die Funktion nicht über die Website aufrufbar ist) — Entscheidung Markus, 12.12., Bereich nach Supabase-Doku
- 2026-12-12 — Paket heic-to für HEIC-Fotos in Browsern, die HEIC nicht lesen können — Entscheidung Markus, 12.12.; kein externer Dienst
- 2026-12-27 — Beispielprojekte Top 3, Top 12, Top 15 und Top 21: Fotos einmalig mit dem AI Gateway erzeugt (Modell google/gemini-nano-banana-3, 13 Bilder), Grundrisse von Claude gezeichnet; alle als Beispiel gekennzeichnet. Die alten KI-Bilder von Top 12 sind ausgeblendet (sichtbar = false), nicht gelöscht. — Entscheidung Sofie, 27.12.; damit jede Referenz eigene Fotos und einen eigenen Grundriss hat
- 2026-12-27 — 3D-Ansicht auch für Top 3, Top 12, Top 15 und Top 21: je ein 3D-Modell als feste Datei in src/data, aus den gezeichneten Grundrissen erzeugt (wie bei Top 7, nicht aus der Datenbank). Neue Wohnungen aus dem Admin bekommen erst mit einem eigenen Modell eine 3D-Ansicht. — Wunsch Sofie, 27.12.
- 2026-12-28 — Kundenportal (INN-63 bis INN-65): Kund*innen bekommen ein Konto nur über eine Einladung von mir (Admin → Kund*innen); die Registrierung in Supabase bleibt aus. Gespeichert werden Vorname, Nachname und E-Mail in der Tabelle kundinnen (Kundin liest nur die eigene Zeile, ich lese alle, schreiben nur der Server). Ersetzt „nur Sofies Konto“ vom 19.12.; Admin ist weiter nur, wer in admins steht, ADMIN_EMAIL wird beim Anmelden nicht mehr gebraucht. — Entscheidung Markus, 28.12.
- 2026-12-28 — Externer Dienst: Einladungs-Mails verschickt Supabase über mein iCloud-Postfach (Custom SMTP mit App-Passwort von Apple, nur im Supabase-Dashboard eingetragen, nichts im Code); keine eigene Domain nötig. — Entscheidung Sofie, 28.12., nach Zustimmung von Markus zu einem E-Mail-Dienst; der eingebaute Versand von Supabase stellt nur an Team-Adressen zu
