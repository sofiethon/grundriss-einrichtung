import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// Schrift aus Figma: Montserrat Light (300)
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300"],
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: { default: "Grundriss und Einrichtungsberatung", template: "%s – Grundriss und Einrichtungsberatung" },
  description: "Ein Produkt aus dem Kurs „Programmieren mit AI“ an der NDU.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={`${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
