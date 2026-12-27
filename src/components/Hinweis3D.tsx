// Kurzer Hinweis im Platz der 3D-Ansicht (lädt noch / geht nicht), mit einem Tipp zurück (INN-12).
export default function Hinweis({
  text,
  onZurueck,
  zurueckText = "Zurück zu 2D",
}: {
  text: string;
  onZurueck: () => void;
  zurueckText?: string;
}) {
  return (
    <div
      role="status"
      className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-4 rounded-xl bg-surface px-6 text-center"
    >
      <p className="text-body leading-snug">{text}</p>
      <button type="button" onClick={onZurueck} className="min-h-11 rounded-full bg-foreground px-5 text-body text-background">
        {zurueckText}
      </button>
    </div>
  );
}
