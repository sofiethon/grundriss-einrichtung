import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";

// E-Mail an Kund*innen nach dem Buchen und wenn Sofie einen Termin storniert oder verschiebt.
// Versand über ihr iCloud-Postfach (App-Passwort von Apple), nur am Server.

export type MailErgebnis = "gesendet" | "ohne-email" | "fehler";

export async function terminMail(anfrage: {
  email: string | null;
  alterTermin: string;
  /** Leer = storniert */
  neuerTermin?: string;
}): Promise<MailErgebnis> {
  if (!anfrage.email) return "ohne-email";
  const { alterTermin, neuerTermin } = anfrage;
  const inhalt = neuerTermin
    ? `Ihr Beratungstermin am ${alterTermin} wurde verschoben.\nIhr neuer Termin ist ${neuerTermin}.\n\nPasst Ihnen die neue Zeit nicht, antworten Sie bitte auf diese E-Mail.`
    : `Ihr Beratungstermin am ${alterTermin} wurde leider storniert.\n\nFür einen neuen Termin antworten Sie bitte auf diese E-Mail.`;
  return senden(anfrage.email, neuerTermin ? "Ihr Beratungstermin wurde verschoben" : "Ihr Beratungstermin wurde storniert", inhalt);
}

/** Bestätigung direkt nach dem Buchen. Bewusst ohne Eingaben aus dem Formular, damit niemand fremden Text verschicken kann. */
export function buchungsMail(email: string, termin: string) {
  const inhalt = `vielen Dank für Ihre Buchung. Ihr Beratungstermin am ${termin} ist bei uns eingetragen.\n\nPasst Ihnen die Zeit doch nicht, antworten Sie bitte auf diese E-Mail.`;
  return senden(email, "Ihr Beratungstermin bei SoTho Interiors", inhalt);
}

/** Erinnerung, einen Termin im Kundenportal anzunehmen */
export function erinnerungsMail(email: string, termin: string, ort: string, portal: string) {
  const inhalt = `wir haben einen Termin für Sie eingetragen: ${termin}${ort ? `, ${ort}` : ""}.\n\nBitte sagen Sie im Kundenportal, ob er Ihnen passt:\n${portal}`;
  return senden(email, "Bitte bestätigen Sie Ihren Termin", inhalt);
}

async function senden(email: string, betreff: string, inhalt: string): Promise<MailErgebnis> {
  const an = z.email().safeParse(email);
  const absender = process.env.MAIL_ABSENDER?.trim();
  const passwort = process.env.MAIL_APP_PASSWORT?.trim();
  if (!an.success || !absender || !passwort) {
    console.error("Termin-Mail: Adresse ungültig oder MAIL_ABSENDER / MAIL_APP_PASSWORT fehlt.");
    return "fehler";
  }

  try {
    const post = nodemailer.createTransport({
      host: "smtp.mail.me.com",
      port: 587,
      requireTLS: true,
      auth: { user: absender, pass: passwort },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    await post.sendMail({
      from: { name: "SoTho Interiors", address: absender },
      to: { name: "", address: an.data },
      subject: betreff,
      text: `Guten Tag,\n\n${inhalt}\n\nFreundliche Grüße\nSoTho Interiors\n`,
    });
    return "gesendet";
  } catch (fehler) {
    // Nur der Fehlercode: Die Meldung des Servers kann Adressen enthalten
    console.error("Termin-Mail nicht gesendet:", (fehler as { code?: string }).code ?? "unbekannt");
    return "fehler";
  }
}
