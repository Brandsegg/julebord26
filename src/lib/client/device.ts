"use client";

// Anonymous per-phone identity. Random, stored in localStorage, never shown.
// (crypto.getRandomValues works on plain-http LAN addresses too, unlike randomUUID.)

const KEY = "xmas26-device-id";
let memoryFallback: string | null = null;

function generate(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9-]{16,100}$/.test(id)) {
      id = generate();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Private mode / storage disabled: works until the tab is closed.
    memoryFallback ??= generate();
    return memoryFallback;
  }
}
