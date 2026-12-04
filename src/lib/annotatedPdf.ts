// Builds a downloadable copy of a submission with the lecturer's marks burned in, plus a feedback
// summary at the end. This is the digital replacement for the marked-up paper copy.
import { PDFDocument, StandardFonts, rgb, LineCapStyle, type PDFFont, type PDFPage } from 'pdf-lib';
import type { SubmissionDetail, Comment } from '../../shared/types';
import { STATUS_LABEL, shortDate } from './format';
import { PAGE_UNITS } from './pdf';
import { strokePath } from '../components/review/geometry';

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { color: rgb(n(0), n(2), n(4)), opacity: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
}

/** Standard PDF fonts only cover Latin-1, so map common typography and drop the rest. */
function safe(text: string) {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/₦/g, 'N')
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, '?');
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of safe(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

export async function buildAnnotatedPdf(detail: SubmissionDetail, original: ArrayBuffer): Promise<Blob> {
  const pdf = await PDFDocument.load(original, { ignoreEncryption: true });
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages();
  const pinned = detail.comments.filter((c) => !c.parentId && c.page);
  const pinNumber = new Map(pinned.map((c, i) => [c.id, i + 1]));

  pages.forEach((page, idx) => {
    const box = page.getCropBox();
    const s = box.width / PAGE_UNITS;
    for (const a of detail.annotations.filter((x) => x.page === idx + 1)) {
      const { color, opacity } = hexToRgb(a.data.color);
      const scaled = a.data.points.map(([x, y]) => [x * s, y * s] as [number, number]);
      page.drawSvgPath(strokePath(scaled), {
        x: box.x,
        y: box.y + box.height,
        borderColor: color,
        borderOpacity: opacity,
        borderWidth: a.data.width * s,
        borderLineCap: LineCapStyle.Round,
      });
    }
    for (const c of pinned.filter((x) => x.page === idx + 1)) {
      const cx = box.x + (c.x ?? 0) * s;
      const cy = box.y + box.height - (c.y ?? 0) * s;
      page.drawCircle({ x: cx, y: cy, size: 8, color: rgb(0.86, 0.15, 0.15), borderColor: rgb(1, 1, 1), borderWidth: 1.2 });
      const label = String(pinNumber.get(c.id));
      page.drawText(label, { x: cx - helvBold.widthOfTextAtSize(label, 8) / 2, y: cy - 2.8, size: 8, font: helvBold, color: rgb(1, 1, 1) });
    }
  });

  // ---- Feedback summary pages ----
  const W = 595.28;
  const H = 841.89;
  const M = 56;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const ensure = (needed: number) => {
    if (y - needed < M) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (t: string, opts: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) => {
    const size = opts.size ?? 10.5;
    const font = opts.font ?? helv;
    const indent = opts.indent ?? 0;
    for (const line of wrap(t, font, size, W - 2 * M - indent)) {
      ensure(size + 4);
      page.drawText(line, { x: M + indent, y, size, font, color: opts.color ?? rgb(0.1, 0.12, 0.11) });
      y -= size + 4;
    }
    y -= opts.gap ?? 4;
  };
  const sub = detail.submission;
  const muted = rgb(0.42, 0.45, 0.43);

  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: rgb(0.02, 0.37, 0.27) });
  text('FEEDBACK SUMMARY', { size: 9, font: helvBold, color: rgb(0.02, 0.37, 0.27), gap: 6 });
  text(`${sub.milestoneTitle} - version ${sub.version}`, { size: 18, font: helvBold, gap: 2 });
  text(`${sub.studentName} · ${sub.workspaceName}`, { size: 10.5, color: muted, gap: 14 });

  const rows: [string, string][] = [
    ['Status', STATUS_LABEL[sub.status]],
    ['Score', sub.score === null ? '-' : `${sub.score} / 100`],
    ['Reviewed by', sub.reviewedByName ?? '-'],
    ['Returned', sub.reviewedAt ? shortDate(sub.reviewedAt) : '-'],
    ['Submitted', `${shortDate(sub.createdAt)}${sub.isLate ? ' (late)' : ''}`],
    ['Pages', String(sub.pageCount)],
  ];
  for (const [k, v] of rows) {
    ensure(16);
    page.drawText(k, { x: M, y, size: 10, font: helv, color: muted });
    page.drawText(safe(v), { x: M + 110, y, size: 10, font: helvBold, color: rgb(0.1, 0.12, 0.11) });
    y -= 16;
  }
  y -= 10;

  if (sub.feedback) {
    text('Overall feedback', { size: 12, font: helvBold, gap: 2 });
    text(sub.feedback, { gap: 12 });
  }

  const replies = (c: Comment) => detail.comments.filter((r) => r.parentId === c.id);
  if (pinned.length) {
    text('Comments on the document', { size: 12, font: helvBold, gap: 4 });
    for (const c of pinned) {
      text(`${pinNumber.get(c.id)}. Page ${c.page}${c.resolved ? '  [addressed]' : ''}`, { size: 9.5, font: helvBold, color: rgb(0.75, 0.13, 0.13), gap: 0 });
      text(c.body, { indent: 14, gap: 2 });
      for (const r of replies(c)) text(`${r.authorName}: ${r.body}`, { indent: 28, size: 9.5, color: muted, gap: 2 });
      y -= 4;
    }
  }
  const general = detail.comments.filter((c) => !c.parentId && !c.page);
  if (general.length) {
    text('General comments', { size: 12, font: helvBold, gap: 4 });
    for (const c of general) {
      text(`${c.authorName}: ${c.body}`, { gap: 2 });
      for (const r of replies(c)) text(`${r.authorName}: ${r.body}`, { indent: 14, size: 9.5, color: muted, gap: 2 });
    }
  }
  if (detail.voiceNotes.length) {
    y -= 6;
    text(`${detail.voiceNotes.length} voice note${detail.voiceNotes.length === 1 ? '' : 's'} available in EduFlow.`, { size: 9.5, color: muted });
  }
  ensure(30);
  page.drawText('Marked on EduFlow. No paper was printed for this review.', { x: M, y: M - 20, size: 8.5, font: helv, color: muted });

  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
