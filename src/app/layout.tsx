import type { Metadata } from "next";
import { Domine, Montserrat } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// Schrift aus Figma: Montserrat Light (300); Semi-Bold (600) für den aktuellen Abschnitt im Menü
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "600"],
  variable: "--font-montserrat",
});

// Schrift für die Headline der Website: Domine Medium (500) – freie Schrift im Stil von Superclarendon
const domine = Domine({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-domine",
});

export const metadata: Metadata = {
  title: { default: "Grundriss und Einrichtungsberatung", template: "%s – Grundriss und Einrichtungsberatung" },
  description: "Ein Produkt aus dem Kurs „Programmieren mit AI“ an der NDU.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={`${montserrat.variable} ${domine.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
