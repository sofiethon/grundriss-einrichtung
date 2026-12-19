import { redirect } from "next/navigation";
import { pruefeAdmin } from "@/lib/admin";

// /admin führt zu den Anfragen (INN-25)
export default async function AdminSeite() {
  await pruefeAdmin();
  redirect("/admin/anfragen");
}
