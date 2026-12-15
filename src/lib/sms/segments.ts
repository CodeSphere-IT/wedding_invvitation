/**
 * SMS length analysis — how many billable segments a message becomes.
 *
 * Two encodings exist:
 *  - GSM-7 (160 characters, 153 per part when split) for the Latin/alphabet
 *    table below. A handful of characters (^{}\[~]|€) take two septets.
 *  - UCS-2 (70 characters, 67 per part) as soon as the text contains anything
 *    outside that table — an emoji, "❤️", a Sinhala or Tamil letter, a curly
 *    quote. This is why one emoji can triple the price of a message.
 */

const GSM7 =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡" +
  "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";

/** Characters that need an escape byte in GSM-7. */
const GSM7_EXTENDED = "\f^{}\\[~]|€";

export type SmsAnalysis = {
  encoding: "GSM-7" | "UCS-2";
  /** Billable units: septets for GSM-7, UTF-16 code units for UCS-2. */
  units: number;
  /** Characters a person would count (grapheme-ish, code points). */
  characters: number;
  /** Billable SMS parts. */
  segments: number;
  /** Units that still fit in the current part. */
  remaining: number;
  perSegment: number;
  /** True when the text uses characters that force UCS-2. */
  hasUnicode: boolean;
};

export function analyzeSms(text: string): SmsAnalysis {
  let units = 0;
  let hasUnicode = false;

  for (const char of text) {
    if (GSM7.includes(char)) units += 1;
    else if (GSM7_EXTENDED.includes(char)) units += 2;
    else {
      hasUnicode = true;
      break;
    }
  }

  const characters = [...text].length;

  if (!hasUnicode) {
    const perSegment = units <= 160 ? 160 : 153;
    const segments = units === 0 ? 0 : units <= 160 ? 1 : Math.ceil(units / 153);
    return {
      encoding: "GSM-7",
      units,
      characters,
      segments,
      perSegment,
      remaining: segments === 0 ? 160 : perSegment * segments - units,
      hasUnicode: false,
    };
  }

  // UCS-2: count UTF-16 code units, which is what the networks bill.
  const ucs2 = text.length;
  const perSegment = ucs2 <= 70 ? 70 : 67;
  const segments = ucs2 === 0 ? 0 : ucs2 <= 70 ? 1 : Math.ceil(ucs2 / 67);
  return {
    encoding: "UCS-2",
    units: ucs2,
    characters,
    segments,
    perSegment,
    remaining: segments === 0 ? 70 : perSegment * segments - ucs2,
    hasUnicode: true,
  };
}

/** Cost of one message at a per-segment rate (LKR). */
export function estimateCostLkr(segments: number, ratePerSegment: number): number {
  return Math.round(segments * ratePerSegment * 100) / 100;
}
