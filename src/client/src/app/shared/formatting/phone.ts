/**
 * Formats a saved phone number for the screen: `5125550147` becomes `(512) 555-0147`. The API keeps the 10 digits,
 * the client formats them. Anything that is not exactly 10 digits is returned as it is.
 */
export function formatPhone(value: string): string {
  const match = /^(\d{3})(\d{3})(\d{4})$/.exec(value);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : value;
}
