"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** fetch() wrapper: JSON in/out, throws ApiError with the server's friendly message. */
export async function api<T = { ok: true }>(
  url: string,
  init: Omit<RequestInit, "headers" | "body"> & { json?: unknown; body?: BodyInit; headers?: Record<string, string> } = {},
): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      ...rest,
      method: rest.method ?? (json !== undefined ? "POST" : "GET"),
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError("No connection – check your Wi-Fi/mobile data and try again.", 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON (e.g. a gateway error page)
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error ?? `The server had a hiccup (${res.status}). Try again.`;
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

/** Admin action helper: POST /api/admin { action, ...params }. */
export function adminAction<T = { ok: true }>(action: string, params: Record<string, unknown> = {}) {
  return api<T>("/api/admin", { json: { action, ...params } });
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Something went wrong.";
}
