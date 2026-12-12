import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  titel: string;
  text: string;
};

export default function FeatureCard({ icon: Icon, titel, text }: Props) {
  return (
    <div className="border border-line bg-surface p-6">
      {/* Lucide-Icons sind ohne aria-label automatisch aria-hidden – rein dekorativ. */}
      <Icon className="mb-3 text-foreground" size={28} strokeWidth={1.25} />
      <h2 className="mb-2 text-body">{titel}</h2>
      <p className="text-body leading-snug text-muted">{text}</p>
    </div>
  );
}
