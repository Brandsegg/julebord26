import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import { dec } from "@/lib/format";
import { pdfSafe, truncateText, wrapText } from "@/lib/pdf-text";
import type { Award } from "@/lib/types";
import { resultsFrom, type PartyData } from "./state";

const PAGE: [number, number] = [595.28, 841.89]; // A4
const MARGIN = 50;
const WIDTH = PAGE[0] - MARGIN * 2;

const INK = rgb(0.1, 0.08, 0.09);
const MUTED = rgb(0.42, 0.38, 0.4);
const WINE = rgb(0.48, 0.07, 0.16);
const PINE = rgb(0.06, 0.3, 0.21);
const GOLD = rgb(0.8, 0.6, 0.18);
const ZEBRA = rgb(0.96, 0.94, 0.9);

interface TextOpts {
  size?: number;
  font?: PDFFont;
  color?: RGB;
  indent?: number;
  gap?: number;
}

interface Column {
  label: string;
  width: number;
  align?: "left" | "right";
}

class Writer {
  page!: PDFPage;
  y = 0;

  constructor(
    private doc: PDFDocument,
    readonly regular: PDFFont,
    readonly bold: PDFFont,
    readonly italic: PDFFont,
  ) {
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage(PAGE);
    this.y = PAGE[1] - MARGIN;
  }

  ensure(height: number) {
    if (this.y - height < MARGIN + 16) this.newPage();
  }

  space(h: number) {
    this.y -= h;
  }

  text(str: string, o: TextOpts = {}) {
    const size = o.size ?? 10;
    const font = o.font ?? this.regular;
    const indent = o.indent ?? 0;
    const lineHeight = size + (o.gap ?? 3.5);
    for (const line of wrapText(pdfSafe(str), WIDTH - indent, (s) => font.widthOfTextAtSize(s, size))) {
      this.ensure(lineHeight);
      if (line) this.page.drawText(line, { x: MARGIN + indent, y: this.y - size, size, font, color: o.color ?? INK });
      this.y -= lineHeight;
    }
  }

  heading(str: string) {
    this.ensure(120); // heading + the start of its content stay together
    this.space(14);
    this.text(str, { size: 15, font: this.bold, color: WINE });
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: MARGIN + WIDTH, y: this.y }, thickness: 1.2, color: GOLD });
    this.space(10);
  }

  table(columns: Column[], rows: string[][], size = 9.5) {
    const rowH = size + 8;
    const drawRow = (cells: string[], font: PDFFont, color: RGB, shade: boolean) => {
      this.ensure(rowH);
      if (shade) this.page.drawRectangle({ x: MARGIN, y: this.y - rowH + 2, width: WIDTH, height: rowH, color: ZEBRA });
      let x = MARGIN + 4;
      columns.forEach((col, i) => {
        const avail = col.width - 8;
        const t = truncateText(pdfSafe(cells[i] ?? ""), avail, (s) => font.widthOfTextAtSize(s, size));
        const w = font.widthOfTextAtSize(t, size);
        const tx = col.align === "right" ? x + avail - w : x;
        this.page.drawText(t, { x: tx, y: this.y - size - 2, size, font, color });
        x += col.width;
      });
      this.y -= rowH;
    };
    this.ensure(rowH * Math.min(4, rows.length + 1)); // keep the header with its first rows
    drawRow(columns.map((c) => c.label), this.bold, PINE, false);
    this.page.drawLine({ start: { x: MARGIN, y: this.y + 2 }, end: { x: MARGIN + WIDTH, y: this.y + 2 }, thickness: 0.6, color: MUTED });
    rows.forEach((r, i) => drawRow(r, this.regular, INK, i % 2 === 1));
    this.space(4);
  }
}

const f2 = (n: number | null) => (n === null ? "–" : dec(n, 2));
const ratingsWord = (n: number) => (n === 1 ? "karakter" : "karakterer");

function fmtDate(iso: string | null): string {
  if (!iso) return "–";
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function awardLines(w: Writer, awards: Award[]) {
  for (const a of awards) {
    w.ensure(40);
    w.text(`${a.title}: ${a.winners.join(", ")}  (${a.value})`, { size: 10.5, font: w.bold });
    w.text(a.detail, { size: 9, font: w.italic, color: MUTED, indent: 12 });
    w.space(4);
  }
}

/** Build the end-of-party PDF from stored data. */
export async function buildReportPdf(data: PartyData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [regular, bold, italic] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.HelveticaOblique),
  ]);
  doc.setTitle(`${data.session.name}: rapport fra akevittsmakingen`);
  doc.setCreator("julebord26");

  const w = new Writer(doc, regular, bold, italic);
  const results = resultsFrom(data);
  const nameOf = new Map(data.attendees.map((a) => [a.id, a.name]));

  // ── Title ────────────────────────────────────────────────────────────────
  w.text(data.session.name, { size: 26, font: bold, color: WINE, gap: 6 });
  w.text("Rapport fra akevittsmakingen", { size: 15, font: bold, color: PINE });
  w.space(6);
  w.text(`Dato: ${fmtDate(data.session.event_date)}`, { size: 10, color: MUTED });
  w.text(
    `Laget: ${new Date().toLocaleString("nb-NO", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Oslo" })}`,
    { size: 10, color: MUTED },
  );
  if (data.session.tasting_status !== "finished") {
    w.space(6);
    w.text("Merk: Smakingen er ikke markert som ferdig, så resultatene under er foreløpige.", { size: 10, font: italic, color: WINE });
  }

  // ── Summary ──────────────────────────────────────────────────────────────
  w.heading("Sammendrag");
  w.table(
    [
      { label: "Deltakere", width: WIDTH / 4 },
      { label: "Akevitter", width: WIDTH / 4 },
      { label: "Karakterer", width: WIDTH / 4 },
      { label: "Snitt totalt", width: WIDTH / 4 },
    ],
    [[String(data.attendees.length), String(data.aquavits.length), String(results.overall.ratingCount), `${f2(results.overall.average)} / 10`]],
  );

  // ── Rankings ─────────────────────────────────────────────────────────────
  w.heading("Endelig rangering");
  if (results.leaderboard.length === 0) w.text("Ingen akevitter ble registrert.", { font: italic, color: MUTED });
  else
    w.table(
      [
        { label: "Plass", width: 48 },
        { label: "Akevitt", width: WIDTH - 48 - 70 - 70 - 70 },
        { label: "Snitt", width: 70, align: "right" },
        { label: "Karakterer", width: 70, align: "right" },
        { label: "Spenn", width: 70, align: "right" },
      ],
      results.leaderboard.map((e) => [
        e.rank === null ? "–" : `${e.rank}${e.tied ? "=" : ""}`,
        e.name,
        f2(e.average),
        String(e.count),
        e.min === null ? "–" : `${e.min}–${e.max}`,
      ]),
    );
  if (results.leaderboard.some((e) => e.tied)) {
    w.text("= delt plass på snittet. Ved delt plass står akevitten med flest karakterer først.", { size: 8.5, font: italic, color: MUTED });
  }

  // ── Statistics ───────────────────────────────────────────────────────────
  const serious = results.awards.filter((a) => a.category === "serious");
  const funny = results.awards.filter((a) => a.category === "funny");
  w.heading("Statistikk");
  if (serious.length) awardLines(w, serious);
  else w.text("For få karakterer til å lage pålitelig statistikk.", { font: italic, color: MUTED });

  w.heading("Priser (de morsomme)");
  if (funny.length) awardLines(w, funny);
  else w.text("For få karakterer til å dele ut priser.", { font: italic, color: MUTED });

  // ── Participants ─────────────────────────────────────────────────────────
  w.heading(`Deltakere (${data.attendees.length})`);
  if (data.attendees.length === 0) w.text("Ingen meldte seg på.", { font: italic, color: MUTED });
  else
    w.table(
      [
        { label: "Navn", width: WIDTH - 80 - 100 - 110 },
        { label: "Karakterer", width: 80, align: "right" },
        { label: "Snitt gitt", width: 100, align: "right" },
        { label: "Hemmelig nisse", width: 110, align: "right" },
      ],
      data.attendees.map((a) => {
        const mine = data.ratings.filter((r) => r.attendee_id === a.id);
        const avg = mine.length ? mine.reduce((s, r) => s + r.score, 0) / mine.length : null;
        return [a.name, String(mine.length), f2(avg), a.secret_santa ? "Ja" : "–"];
      }),
    );

  // ── Aquavits, scores & comments ──────────────────────────────────────────
  w.heading("Akevitter, karakterer og kommentarer");
  if (data.aquavits.length === 0) w.text("Ingen akevitter.", { font: italic, color: MUTED });
  data.aquavits.forEach((aq, i) => {
    const ratings = data.ratings
      .filter((r) => r.aquavit_id === aq.id && nameOf.has(r.attendee_id))
      .sort((a, b) => b.score - a.score || nameOf.get(a.attendee_id)!.localeCompare(nameOf.get(b.attendee_id)!));
    const avg = ratings.length ? ratings.reduce((s, r) => s + r.score, 0) / ratings.length : null;
    const status = aq.round_status === "closed" ? "" : aq.round_status === "open" ? " · runden er fortsatt åpen" : " · ikke smakt";

    w.ensure(70);
    w.space(6);
    w.text(`${i + 1}. ${aq.name}`, { size: 12.5, font: bold, color: PINE });
    if (aq.description) w.text(aq.description, { size: 9.5, font: italic, color: MUTED });
    w.text(`Snitt ${f2(avg)} / 10 fra ${ratings.length} ${ratingsWord(ratings.length)}${status}`, { size: 10, font: bold });
    if (ratings.length === 0) w.text("Ingen karakterer.", { size: 9.5, font: italic, color: MUTED, indent: 12 });
    for (const r of ratings) {
      const comment = r.comment?.trim();
      w.text(`${nameOf.get(r.attendee_id)}: ${r.score}/10${comment ? `, «${comment}»` : ""}`, { size: 9.5, indent: 12, gap: 3 });
    }
  });

  // ── Secret Santa ─────────────────────────────────────────────────────────
  const confirmed = data.draws.filter((d) => d.status === "confirmed").reverse();
  if (confirmed.length) {
    w.heading("Hemmelig nisse");
    for (const d of confirmed) {
      const when = d.decided_at
        ? new Date(d.decided_at).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" })
        : "";
      w.text(`${d.winner_name} ble trukket ut til å ta den første pakken${when ? ` (kl. ${when})` : ""}.`);
    }
  }

  // ── Page numbers ─────────────────────────────────────────────────────────
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const label = pdfSafe(`${data.session.name} · side ${i + 1} av ${pages.length}`);
    p.drawText(label, { x: MARGIN, y: MARGIN / 2, size: 8, font: regular, color: MUTED });
  });

  return doc.save();
}
