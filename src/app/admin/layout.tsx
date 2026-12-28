import { redirect } from "next/navigation";
import AdminNavigation from "@/components/AdminNavigation";
import { adminZugang } from "@/lib/admin";

// Verwaltungsbereich (INN-25, INN-27, INN-29, INN-63): über jeder Seite die Wahl „Anfragen | Wohnungen | Designs | Kund*innen“.
// Schon hier gilt: nur Sofie. Eine angemeldete Kundin sieht nicht einmal die Wahl (INN-63) –
// /anmelden schickt sie weiter ins Kundenportal. Jede Seite und Server Action prüft trotzdem selbst noch einmal.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!(await adminZugang())) redirect("/anmelden");

  return (
    <div className="flex flex-1 flex-col pt-2">
      <AdminNavigation />
      {children}
    </div>
  );
}
