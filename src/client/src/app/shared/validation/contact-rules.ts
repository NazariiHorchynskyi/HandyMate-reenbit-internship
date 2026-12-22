// The email, phone and address rules every contact form applies the same way (sign-up and sign-in, onboarding, the
// Company profile, the Customer form). Pure functions that mirror the server's rules.

/** Mirrors `SignUpCommandHandler.EmailMaxLength` on the server (sign-in uses the same limit). */
export const EMAIL_MAX_LENGTH = 256;

// Looser than the server's MailAddress check on purpose: it catches typos, and the server has the last word.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The email without the spaces around it, as it is checked and sent. */
export function normalizeEmail(value: string): string {
  return value.trim();
}

export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  return email.length > 0 && email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
}

/**
 * Mirrors `CompanyProfileRules.TryNormalizePhone`: removes spaces, `( ) - .` and a leading `+1` or `1`; exactly
 * 10 digits must remain, and the area code and the exchange start with 2–9.
 * @returns The 10 digits, e.g. `5552345678`, or null when the number is not valid.
 */
export function normalizePhone(value: string): string | null {
  let digits = value.replace(/[\s().-]/g, '');
  if (digits.startsWith('+1')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('1')) {
    digits = digits.slice(1);
  }
  // 10 ASCII digits (`\d` without the `u` flag), the area code and the exchange starting with 2–9.
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? digits : null;
}

/**
 * Mirrors `CompanyProfileRules.CleanAddress`: curly quotes from phone keyboards become `'` and `"`, the ends are
 * trimmed and every run of whitespace becomes one space.
 */
export function cleanAddress(value: string): string {
  return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}

/**
 * Cleans a name as the server does: like an address (`cleanAddress`: curly quotes, trimmed ends, one space per run of
 * whitespace), then the composed Unicode form (NFC), so an `é` typed on a Mac counts as one letter.
 */
export function cleanName(value: string): string {
  return cleanAddress(value).normalize('NFC');
}

/**
 * The phone numbers to send, as 10 digits each, in order. Empty entries are left out. It takes a list (the Customer
 * form's rows) or the Company profile model, whose first phone and second phone are the list `[phone1, phone2]`.
 */
export function phonesToSend(
  phones: readonly string[] | { readonly phone1: string; readonly phone2: string },
): string[] {
  const list = 'phone1' in phones ? [phones.phone1, phones.phone2] : phones;
  return list.flatMap((phone: string) => {
    const digits = phone.trim().length > 0 ? normalizePhone(phone.trim()) : null;
    return digits === null ? [] : [digits];
  });
}
