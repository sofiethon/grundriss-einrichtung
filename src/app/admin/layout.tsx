import AdminNavigation from "@/components/AdminNavigation";

// Verwaltungsbereich (INN-25, INN-27, INN-29): über jeder Seite die Wahl „Anfragen | Wohnungen | Designs“.
// Jede Seite prüft selbst, ob Sofie angemeldet ist.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col pt-2">
      <AdminNavigation />
      {children}
    </div>
  );
}
