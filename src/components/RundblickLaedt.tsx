// Ladefläche des Rundblicks (INN-13): Text, schmaler Fortschrittsbalken und „Zurück zu 2D“.
// Eigene Datei ohne three, damit sie sofort beim Umschalten erscheint – auch bevor three geladen ist.
export default function RundblickLaedt({ anteil, onZurueck }: { anteil: number | null; onZurueck: () => void }) {
  return (
    <div
      role="status"
      className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-4 rounded-xl bg-surface px-6 text-center"
    >
      <p className="text-body leading-snug text-foreground">Rundblick wird geladen …</p>
      <div className="h-1 w-40 overflow-hidden rounded-full bg-background" aria-hidden="true">
        <div
          data-fortschritt
          className="h-full origin-left bg-foreground transition-transform duration-200"
          style={{ transform: `scaleX(${anteil ?? 0.05})` }}
        />
      </div>
      <button type="button" onClick={onZurueck} className="min-h-11 rounded-full bg-foreground px-5 text-body text-background">
        Zurück zu 2D
      </button>
    </div>
  );
}
