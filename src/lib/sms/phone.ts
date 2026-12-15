/**
 * Phone numbers, normalised to E.164.
 *
 * Sri Lanka is the default country: `0771234567`, `771234567`, `94771234567`
 * and `+94 77 123 4567` all become `+94771234567`. Anything else is accepted as
 * an international number when it already carries a country code.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s().-]/g, "");
  if (!compact) return null;

  let value = compact;
  if (value.startsWith("+")) value = value.slice(1);
  else if (value.startsWith("00")) value = value.slice(2);

  if (!/^\d+$/.test(value)) return null;

  if (value.startsWith("0")) value = `94${value.slice(1)}`; // 0771234567
  else if (/^7\d{8}$/.test(value)) value = `94${value}`; // 771234567

  if (value.startsWith("94")) {
    // 94 + 9 digits (mobile numbers dropped the leading 0 in E.164)
    return value.length === 11 ? `+${value}` : null;
  }

  // Already international: +<country><number>
  return value.length >= 8 && value.length <= 15 ? `+${value}` : null;
}

/** `+94771234567` → `94771234567` (what most Sri Lankan gateways want). */
export function toGatewayNumber(e164: string): string {
  return e164.replace(/^\+/, "");
}

/** Human form for the UI: `+94 77 123 4567`. */
export function prettyPhone(e164: string | null): string {
  if (!e164) return "—";
  if (e164.startsWith("+94") && e164.length === 12) {
    return `+94 ${e164.slice(3, 5)} ${e164.slice(5, 8)} ${e164.slice(8)}`;
  }
  return e164;
}
