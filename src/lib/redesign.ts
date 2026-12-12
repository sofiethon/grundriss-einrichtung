import type { Foto } from "@/lib/wohnung";

// Redesign (INN-21): ein Raumfoto in einem Einrichtungsstil neu einrichten.
// Diese Datei enthält nur Texte und Regeln, keine Schlüssel – Browser und Server dürfen sie beide lesen.

export type Raumtyp = NonNullable<Foto["raumtyp"]>;

/** Die drei Stile aus INN-21. Die übrigen fünf und „Raum leeren“ kommen in INN-22. */
export const STILE = {
  skandinavisch: {
    name: "Skandinavisch",
    moebel: {
      "living-room":
        "a light grey fabric sofa on slim oak legs, a round oak coffee table, a pale wool rug, one oak sideboard, a white floor lamp with a fabric shade, sheer white linen curtains, two green plants, one framed abstract print in soft colours",
      "dining-area":
        "a light oak dining table with rounded corners, four oak chairs with white seat cushions, a white pendant lamp above the table, a low white sideboard, sheer white linen curtains, one green plant, one framed abstract print in soft colours",
      bedroom:
        "a light oak bed frame with white and soft grey linen bedding, two small oak bedside tables with white table lamps, a pale wool rug, sheer white linen curtains, one green plant",
    },
  },
  japandi: {
    name: "Japandi",
    moebel: {
      "living-room":
        "a low sofa in sand-coloured linen on a dark wood base, a low rectangular walnut coffee table, a flat woven jute rug, one paper floor lamp, one ceramic vase holding a single bare branch, plain unbleached linen curtains, walls left without pictures",
      "dining-area":
        "a low-profile rectangular walnut dining table, four simple wooden chairs with woven paper-cord seats, one paper pendant lamp above the table, a low walnut sideboard, one ceramic vase holding a single bare branch, plain unbleached linen curtains, walls left without pictures",
      bedroom:
        "a low platform bed in warm walnut with sand and clay coloured linen bedding, two low wooden bedside blocks, one paper table lamp, a flat woven jute rug, plain unbleached linen curtains, walls left without pictures",
    },
  },
  "modern-reduziert": {
    name: "Modern & reduziert",
    moebel: {
      "living-room":
        "a low black leather sofa on a slim chrome frame, one sculptural leather lounge chair, a rectangular glass coffee table on black steel legs, a plain grey wool rug, one black steel floor lamp, plain white curtains, walls left without pictures",
      "dining-area":
        "a rectangular dining table with a white stone top and black steel legs, four chrome cantilever chairs with black leather seats, one black pendant lamp above the table, a low white lacquered sideboard, plain white curtains, walls left without pictures",
      bedroom:
        "a low bed with a black leather headboard and white and grey bedding, two black steel bedside tables with glass tops, one chrome table lamp, a plain grey wool rug, plain white curtains, walls left without pictures",
    },
  },
} as const satisfies Record<string, { name: string; moebel: Record<Raumtyp, string> }>;

export type Stil = keyof typeof STILE;
export const stilIds = Object.keys(STILE) as Stil[];

export function istStil(wert: unknown): wert is Stil {
  return typeof wert === "string" && Object.hasOwn(STILE, wert);
}

const RAUM_ENGLISCH: Record<Raumtyp, string> = {
  "living-room": "living room",
  "dining-area": "dining area",
  bedroom: "bedroom",
};

/** Anweisungstext P1 aus INN-21, wörtlich; nur {raum}, {stil_obj} und {keep} werden eingesetzt. */
export function anweisungstext(raumtyp: Raumtyp, keep: string, stil: Stil) {
  return `This is a photo of a real ${RAUM_ENGLISCH[raumtyp]}. Restyle only the furnishings; the room itself stays untouched.

Replace each piece of furniture with a new piece in the same position and with a similar footprint, and replace the rug, curtains, lamps, plants and decoration. New furnishings: ${STILE[stil].moebel[raumtyp]}.

Everything that is part of the building stays exactly as in the photo, pixel for pixel where it is visible: ${keep}. Same camera position, same lens, same framing, nothing cropped or extended. Same daylight and the same view through the window.

The result is the same photograph with different furniture: photorealistic, natural light, unoccupied.`;
}

/** Antwort der Route POST /api/redesign */
export type RedesignAntwort =
  | { status: "fertig"; bild: string }
  | { status: "neu"; bild: string; rest: number; grenze: number }
  | { status: "limit_besucher" | "limit_tag" | "pausiert" | "fehler" | "zeit" | "abgelehnt" };

/** Meldungen am Platz des Ergebnisses (Wortlaut aus den Akzeptanzkriterien) */
export const MELDUNGEN = {
  laedt: "Ihr Raum wird neu eingerichtet … das dauert etwa 20 Sekunden.",
  limit_besucher:
    "Für heute sind Ihre 5 neuen Bilder aufgebraucht. Morgen geht es weiter. Fertige Stile können Sie weiter ansehen.",
  limit_tag:
    "Heute wurden schon sehr viele Bilder erstellt. Bitte versuchen Sie es morgen wieder. Fertige Stile können Sie weiter ansehen.",
  fehler: "Das Bild konnte gerade nicht erstellt werden. Bitte versuchen Sie es noch einmal.",
  zeit: "Das dauert heute zu lange. Bitte versuchen Sie es noch einmal.",
  pausiert: "Das Redesign macht gerade Pause. Den Grundriss mit allen Maßen sehen Sie weiterhin.",
} as const;

export function zaehlerText(rest: number, grenze: number) {
  return `Heute noch ${rest} von ${grenze} neuen ${grenze === 1 ? "Bild" : "Bildern"}.`;
}
