export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-12">
      <h1 className="mb-6 text-title-mobile sm:text-title">Grundriss & Einrichtungsberatung</h1>
      {/* Fließtext mit etwas mehr Zeilenabstand als in Figma (100 %), damit mehrzeiliger Text lesbar bleibt */}
      <p className="max-w-xl text-body leading-snug">Hier entsteht Grundriss & Einrichtungsberatung.</p>
    </main>
  );
}
