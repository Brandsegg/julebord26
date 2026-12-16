import { HttpError } from "./errors";

export { MAX_COMMENT, MAX_AQUAVIT_NAME, MAX_DESCRIPTION } from "./limits";

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** Trimmed optional text; null when blank. Throws 400 when too long. */
export function optionalText(v: unknown, max: number, label: string): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s.length > max) throw new HttpError(400, `${label} is too long (max ${max} characters).`);
  return s || null;
}

export function requiredText(v: unknown, max: number, label: string): string {
  const s = optionalText(v, max, label);
  if (!s) throw new HttpError(400, `${label} is required.`);
  return s;
}
