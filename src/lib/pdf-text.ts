// Text helpers for pdf-lib's standard fonts, which only support WinAnsi
// (Latin-1 + a few typographic extras). Norwegian letters are fine; emoji are not.

const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ−";

/** Strip characters the standard PDF fonts cannot encode (emoji etc.). */
export function pdfSafe(input: string): string {
  const out: string[] = [];
  for (const ch of input.normalize("NFC")) {
    const c = ch.codePointAt(0)!;
    if (ch === "\n") out.push(ch);
    else if (ch === "\t" || ch === "\r") out.push(" ");
    else if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff)) out.push(ch);
    else if (WIN_ANSI_EXTRA.includes(ch)) out.push(ch === "−" ? "-" : ch);
  }
  return out
    .join("")
    .replace(/[  ]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .trim();
}

/** Greedy word wrap. `measure` returns the width of a string. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(" ").filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (let word of words) {
      // Break words that are longer than a whole line.
      while (measure(word) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut)) > maxWidth) cut--;
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) line = candidate;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Shorten text with an ellipsis so it fits `maxWidth`. */
export function truncateText(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}…`) > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}
