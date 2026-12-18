/**
 * Slovenian UPN QR payload (ZBS, "UPN QR" specification) and SI00 payment
 * references.
 *
 * - The payload has 19 LF-terminated fields followed by a 3-digit control sum:
 *   the ISO-8859-2 byte length of the 19 fields including their LF characters.
 * - Text is encoded as single-byte ISO-8859-2 (Latin-2).
 * - References use the SI00 model, which carries no check digits; "SI99" means
 *   "no reference".
 *
 * This module only builds the text payload. Rendering it as a QR image is left
 * to the caller (the spec asks for version 15, error correction M and ECI 4).
 */

const ISO_8859_2_MAP: Record<string, number> = {
  "\u00A0": 0xa0,
  Ą: 0xa1,
  "˘": 0xa2,
  Ł: 0xa3,
  "¤": 0xa4,
  Ľ: 0xa5,
  Ś: 0xa6,
  "§": 0xa7,
  "¨": 0xa8,
  Š: 0xa9,
  Ş: 0xaa,
  Ť: 0xab,
  Ź: 0xac,
  "\u00AD": 0xad,
  Ž: 0xae,
  Ż: 0xaf,
  "°": 0xb0,
  ą: 0xb1,
  "˛": 0xb2,
  ł: 0xb3,
  "´": 0xb4,
  ľ: 0xb5,
  ś: 0xb6,
  ˇ: 0xb7,
  "¸": 0xb8,
  š: 0xb9,
  ş: 0xba,
  ť: 0xbb,
  ź: 0xbc,
  "˝": 0xbd,
  ž: 0xbe,
  ż: 0xbf,
  Ŕ: 0xc0,
  Á: 0xc1,
  Â: 0xc2,
  Ă: 0xc3,
  Ä: 0xc4,
  Ĺ: 0xc5,
  Ć: 0xc6,
  Ç: 0xc7,
  Č: 0xc8,
  É: 0xc9,
  Ę: 0xca,
  Ë: 0xcb,
  Ě: 0xcc,
  Í: 0xcd,
  Î: 0xce,
  Ď: 0xcf,
  Đ: 0xd0,
  Ń: 0xd1,
  Ň: 0xd2,
  Ó: 0xd3,
  Ô: 0xd4,
  Ő: 0xd5,
  Ö: 0xd6,
  "×": 0xd7,
  Ř: 0xd8,
  Ů: 0xd9,
  Ú: 0xda,
  Ű: 0xdb,
  Ü: 0xdc,
  Ý: 0xdd,
  Ţ: 0xde,
  ß: 0xdf,
  ŕ: 0xe0,
  á: 0xe1,
  â: 0xe2,
  ă: 0xe3,
  ä: 0xe4,
  ĺ: 0xe5,
  ć: 0xe6,
  ç: 0xe7,
  č: 0xe8,
  é: 0xe9,
  ę: 0xea,
  ë: 0xeb,
  ě: 0xec,
  í: 0xed,
  î: 0xee,
  ď: 0xef,
  đ: 0xf0,
  ń: 0xf1,
  ň: 0xf2,
  ó: 0xf3,
  ô: 0xf4,
  ő: 0xf5,
  ö: 0xf6,
  "÷": 0xf7,
  ř: 0xf8,
  ů: 0xf9,
  ú: 0xfa,
  ű: 0xfb,
  ü: 0xfc,
  ý: 0xfd,
  ţ: 0xfe,
  "˙": 0xff,
};

/**
 * Encodes a string into single-byte ISO-8859-2 (Latin-2) bytes as mandated by ZBS UPN QR.
 */
export function encodeIso88592(text: string): Uint8Array {
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code <= 0x7f) {
      bytes.push(code);
      continue;
    }
    const mapped = ISO_8859_2_MAP[ch];
    if (mapped !== undefined) {
      bytes.push(mapped);
      continue;
    }
    // Strip unsupported diacritics into ASCII if possible, otherwise '?'
    const ascii = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (ascii.length === 1 && ascii.charCodeAt(0) <= 0x7f) {
      bytes.push(ascii.charCodeAt(0));
    } else {
      bytes.push(0x3f); // '?'
    }
  }
  return new Uint8Array(bytes);
}

export interface UpnQrInput {
  amountEur: number;
  invoiceNumber: string;
  dueDate?: string | null;
  recipientIban: string;
  recipientName: string;
  recipientAddress: string;
  recipientCityLine: string;
  payerName?: string;
  payerAddress?: string;
  payerCityLine?: string;
  purpose?: string;
  recipientReference?: string;
  purposeCode?: string;
}

function sanitizeLine(
  value: string | undefined | null,
  maxLength: number
): string {
  if (!value) return "";
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Formats an invoice number into a human-readable Slovenian SI00 payment reference.
 * Example: "R-2026-001" -> "SI00 2026-001"
 */
export function buildUpnReference(invoiceNumber: string): string {
  const parts = (invoiceNumber.match(/\d+/g) ?? []).slice(0, 3);
  if (parts.length === 0) {
    return "SI99";
  }
  const ref = parts.join("-").slice(0, 20).replace(/-+$/, "");
  return `SI00 ${ref}`;
}

/**
 * Formats an invoice number into a compact ZBS UPN QR payload reference (no spaces).
 * Example: "R-2026-001" -> "SI002026-001"
 */
export function buildUpnQrReference(invoiceNumber: string): string {
  return buildUpnReference(invoiceNumber).replace(/\s+/g, "");
}

function formatUpnDueDate(dueDate?: string | null): string {
  if (!dueDate) return "";
  const isoMatch = dueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!isoMatch) return "";
  const [, yyyy, mm, dd] = isoMatch;
  return `${dd}.${mm}.${yyyy}`;
}

/** Removes whitespace and upper-cases an IBAN. Does not validate it. */
export function normalizeIban(iban: string | undefined | null): string {
  if (!iban) return "";
  return iban.replace(/\s+/g, "").toUpperCase();
}

/**
 * Builds the UPN QR text payload, or returns null when the input cannot produce
 * a valid one (IBAN shorter than 15 characters, non-positive amount, invalid
 * reference or purpose code). Long text fields are truncated to their maximum
 * lengths (33 characters for names and addresses, 42 for the purpose).
 */
export function buildUpnQrPayload(input: UpnQrInput): string | null {
  const iban = normalizeIban(input.recipientIban);
  if (!iban || iban.length < 15) return null;
  if (!Number.isFinite(input.amountEur) || input.amountEur <= 0) return null;

  const cents = Math.round(input.amountEur * 100);
  const amountFormatted = String(cents).padStart(11, "0").slice(-11);
  const qrReference =
    input.recipientReference ?? buildUpnQrReference(input.invoiceNumber);
  if (
    !/^[A-Z0-9-]{4,26}$/.test(qrReference) ||
    !/^[A-Z]{4}$/.test(input.purposeCode ?? "GDSV")
  )
    return null;
  const purpose = sanitizeLine(
    input.purpose || `Plačilo računa ${input.invoiceNumber}`,
    42
  );

  const lines = [
    "UPNQR",
    "", // Payer IBAN
    "", // Deposit
    "", // Withdraw
    "", // Payer reference
    sanitizeLine(input.payerName, 33),
    sanitizeLine(input.payerAddress, 33),
    sanitizeLine(input.payerCityLine, 33),
    amountFormatted,
    "", // Payment date
    "", // Urgent
    input.purposeCode ?? "GDSV", // Purpose code: Goods & Services
    purpose,
    formatUpnDueDate(input.dueDate),
    iban,
    qrReference,
    sanitizeLine(input.recipientName, 33),
    sanitizeLine(input.recipientAddress, 33),
    sanitizeLine(input.recipientCityLine, 33),
  ];

  // Control sum = total ISO-8859-2 byte count of the 19 lines including 19 LF chars
  const checksum = lines.reduce(
    (sum, line) => sum + encodeIso88592(line).length + 1,
    0
  );
  const checksumStr = String(checksum).padStart(3, "0");

  return `${lines.join("\n")}\n${checksumStr}\n`;
}
