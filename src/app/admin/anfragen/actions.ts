"use server";

import { revalidatePath } from "next/cache";
import { kennungSchema } from "@/lib/beratung";
import { pruefeAdmin } from "@/lib/admin";

// „Erledigt“ (INN-25): setzt erledigt = ja. Die Datenbank erlaubt das nur Sofie und nur für diese eine Spalte.
export async function alsErledigtMarkieren(id: string) {
  const supabase = await pruefeAdmin();
  const kennung = kennungSchema.safeParse(id);
  if (!kennung.success) return;

  const { error } = await supabase.from("beratungsanfragen").update({ erledigt: true }).eq("id", kennung.data);
  if (error) console.error("Anfrage nicht als erledigt markiert:", error.code, error.message);

  revalidatePath("/admin/anfragen");
}
