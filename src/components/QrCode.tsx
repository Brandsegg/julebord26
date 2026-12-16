"use client";

import { toString as qrToString } from "qrcode";
import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Absolute URL for `path`, using NEXT_PUBLIC_SITE_URL in production, else this browser's origin. */
export function useAbsoluteUrl(path: string): string {
  const base = useSyncExternalStore(
    noop,
    () => (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/+$/, ""),
    () => "",
  );
  return base ? `${base}${path}` : "";
}

export function isLocalUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url);
}

export function QrCode({ url, className = "", label }: { url: string; className?: string; label?: string }) {
  const [svg, setSvg] = useState<{ url: string; svg: string } | null>(null);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    qrToString(url, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0d090bff", light: "#f7eeddff" },
    })
      .then((s) => {
        if (alive) setSvg({ url, svg: s });
      })
      .catch(() => {
        /* fall back to showing the URL as text */
      });
    return () => {
      alive = false;
    };
  }, [url]);

  return (
    <figure className={`flex flex-col items-center gap-2 ${className}`}>
      <div
        role="img"
        aria-label={label ?? `QR-kode til ${url}`}
        className="aspect-square w-full bg-cream p-2 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg?.url === url ? svg.svg : "" }}
      />
      <figcaption className="max-w-full break-all text-center font-mono text-xs text-cream/70">{url.replace(/^https?:\/\//, "")}</figcaption>
    </figure>
  );
}
