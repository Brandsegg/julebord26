export const MAX_NAME_LENGTH = 40;

/** Trim, collapse any whitespace to single spaces, strip control characters. */
export function normalizeName(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Comparison key – mirrors the `name_key` generated column in the database. */
export function nameKey(raw: string): string {
  return normalizeName(raw).toLowerCase();
}

/** Returns an error message, or null when the (normalized) name is acceptable. */
export function validateName(name: string): string | null {
  if (name.length === 0) return "Please enter a name.";
  if (name.length > MAX_NAME_LENGTH) return `Keep it under ${MAX_NAME_LENGTH} characters.`;
  if (!/[\p{L}\p{N}]/u.test(name)) return "Your name needs at least one letter or number.";
  return null;
}

/** Device ids are random hex strings generated in the browser. */
export function isValidDeviceId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9-]{16,100}$/.test(id);
}
