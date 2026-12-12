# Beispieldaten

Erfundene Daten für die ersten Issues mit festen Beispieldaten – keine echten Wohnungen, Personen oder Fotos.

- `produkt-1/` – Grundriss & Einrichtungsberatung: `wohnung.json` (Anbieterin, Dienstleistungen, Referenzen, Wohnung mit Räumen, elf Möbeln mit Nummer, Platz, Maßen und Pin-Koordinaten, Beratungstermine), `grundriss.svg` (eingerichteter 2D-Grundriss im Hochformat, nur das Bild; die App legt die Pins aus `pin` in der JSON darüber – so geht später auch ein exportiertes PNG), `visitenkarte-vorne/-hinten` (SVG und PNG, 85 × 55 mm; das Feld für den QR-Code füllt ihr nach dem ersten Deploy mit eurer Produktions-Adresse + `/wohnung/top-7`), `bilder/` (vier KI-generierte Raumfotos; fehlt eines, zeigt die App einen Platzhalter).
- `produkt-3/` – Outfit aus dem eigenen Schrank: `kleiderschrank.json` (16 Teile einer Arbeitsgarderobe mit Art und Kurzname, Zufallsregel für Slice 1, festes Outfit für den Höhepunkt, schon getragene Outfits, Texte für Sonderfälle), `bilder/` (16 KI-generierte Produktfotos, Dateiname wie die `id`).

Claude kopiert, was die App braucht, nach `src/` oder `public/`. Dieser Ordner bleibt, wie er ist.
