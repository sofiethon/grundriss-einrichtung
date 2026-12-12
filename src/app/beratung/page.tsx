import type { Metadata } from "next";
import BeratungsFormular from "@/components/BeratungsFormular";

export const metadata: Metadata = {
  title: "Beratung buchen",
};

export default function Beratung() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6 pb-10">
      <h1 className="titel-buendig text-title-mobile">Beratung buchen</h1>
      <BeratungsFormular />
    </main>
  );
}
