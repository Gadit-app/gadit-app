"use client";

/**
 * A printable page for a puzzle (2026-12-12, the Mehadedim scan: teachers
 * there live on paper; wave 1 of the council's plan). A "print" button opens
 * the browser's print dialog on a sheet made of the same puzzle the child
 * sees: name and date lines, the puzzle, the words, a QR code that opens the
 * game on a screen, and on a second page the answers.
 *
 * The sheet is rendered into <body> through a portal and hidden on screen;
 * the print stylesheet hides everything else, so nothing of the app's
 * chrome reaches the paper. Black on white, no backgrounds.
 */
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/lib/auth-context";
import { PREVIEW_LOCAL, WAVE1_OPEN } from "@/lib/preview-games";
import { hasPuzzleText, pzText } from "./puzzles-i18n";

/** Printing shows to testers until Gadi approves its wording, then on every interface that has its copy (he and en, the rest from puzzles-i18n, 2026-12-24). */
export function usePrintOpen(lang: string): boolean {
  const { tester } = useAuth();
  return tester || PREVIEW_LOCAL || (WAVE1_OPEN && (!!COPY[lang] || hasPuzzleText(lang, "print")));
}

type Copy = { print: string; name: string; date: string; scan: string; answers: string };
const COPY: Record<string, Copy> = {
  he: { print: "הדפסה", name: "שם", date: "תאריך", scan: "סורקים ומשחקים במסך", answers: "תשובות" },
  en: { print: "Print", name: "Name", date: "Date", scan: "Scan to play on a screen", answers: "Answers" },
};
export const printCopy = (lang: string): Copy => {
  if (COPY[lang]) return COPY[lang];
  if (!hasPuzzleText(lang, "print")) return COPY.en;
  return { print: pzText(lang, "print"), name: pzText(lang, "name"), date: pzText(lang, "date"), scan: pzText(lang, "scan"), answers: pzText(lang, "answers") };
};

/** The print button, as quiet as the puzzles' hint button. */
export function PrintButton({ lang }: { lang: string }) {
  return (
    <button type="button" className="gp-print-btn" onClick={() => window.print()}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" />
      </svg>
      {printCopy(lang).print}
    </button>
  );
}

/**
 * The sheet itself: `puzzle` on page 1 under the title, `answers` on page 2.
 * `game` is the /play id the QR code opens.
 */
export function PrintSheet({ title, game, lang, dir, puzzle, answers }: {
  title: string;
  game: string;
  lang: string;
  dir: "rtl" | "ltr";
  puzzle: ReactNode;
  answers: ReactNode;
}) {
  // <body> exists only in the browser; the server and the hydrating client render nothing.
  const onClient = useSyncExternalStore(noop, () => true, () => false);
  if (!onClient) return null;
  const host = document.body;
  const c = printCopy(lang);
  const url = `https://www.gadit.app/play?game=${game}`;
  return createPortal(
    <div className="gp-print-root" dir={dir} lang={lang}>
      <style>{PRINT_CSS}</style>
      <section className="gp-page">
        <header className="gp-head">
          <h1>{title}</h1>
          <div className="gp-lines"><span>{c.name}: ____________________</span><span>{c.date}: ____________</span></div>
        </header>
        <div className="gp-body">{puzzle}</div>
        <footer className="gp-foot">
          <QRCodeSVG value={url} size={72} level="M" />
          <span>{c.scan}</span>
          <b className="gp-brand" dir="ltr">Gadit</b>
        </footer>
      </section>
      <section className="gp-page">
        <header className="gp-head"><h1>{title}: {c.answers}</h1></header>
        <div className="gp-body">{answers}</div>
      </section>
    </div>,
    host,
  );
}

const noop = () => () => {};

const PRINT_CSS = `
.gp-print-root { display: none; }
.gp-print-btn { font: inherit; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 999px; border: 1.5px solid #0a7472; background: transparent; color: #0a7472; cursor: pointer; }
@media print {
  @page { size: A4; margin: 14mm; }
  html, body { background: #fff !important; }
  body > *:not(.gp-print-root) { display: none !important; }
  .gp-print-root { display: block !important; color: #000; font-family: "Rubik", "Heebo", Arial, sans-serif; }
  .gp-page { break-after: page; }
  .gp-page:last-child { break-after: auto; }
  .gp-head h1 { font-size: 24pt; margin: 0 0 6mm; }
  .gp-lines { display: flex; justify-content: space-between; gap: 10mm; font-size: 13pt; margin-bottom: 8mm; }
  .gp-body { font-size: 14pt; }
  .gp-foot { display: flex; align-items: center; gap: 5mm; margin-top: 10mm; font-size: 11pt; }
  .gp-brand { margin-inline-start: auto; font-size: 14pt; }
  .gp-grid { border-collapse: collapse; margin: 0 auto 8mm; direction: ltr; }
  .gp-grid td { width: 11mm; height: 11mm; border: 0.4mm solid #000; text-align: center; vertical-align: middle; font-size: 16pt; font-weight: 700; }
  .gp-grid td.is-on { background: #d9d9d9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .gp-words { display: flex; flex-wrap: wrap; gap: 4mm 8mm; justify-content: center; font-size: 14pt; font-weight: 700; }
  .gp-defs { margin: 0; padding: 0; list-style: none; font-size: 13pt; line-height: 1.6; }
  .gp-defs li { margin-bottom: 2mm; }
  .gp-cw td { position: relative; }
  .gp-cw td i { position: absolute; top: 0.4mm; inset-inline-start: 0.8mm; font-size: 7pt; font-style: normal; font-weight: 400; }
  .gp-cw td.is-void { border: none; }
  .gp-clues { columns: 2; column-gap: 10mm; }
  .gp-clues h2 { font-size: 14pt; margin: 0 0 2mm; break-after: avoid; }
  .gp-clues li { break-inside: avoid; }
  .gp-clues img { width: 18mm; height: 18mm; object-fit: contain; vertical-align: middle; }
  /* the arrowword: clue cells shaded with tiny words (or a picture) and the arrow in the corner nearest the word */
  .gp-grid.gp-aw td { width: var(--aw-side); height: var(--aw-side); padding: 0; position: relative; font-size: 15pt; }
  .gp-grid.gp-aw td.is-void { border: none; }
  .gp-grid.gp-aw td.is-clue { background: #e3e3e3 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; vertical-align: top; }
  .gp-grid.gp-aw td i { position: absolute; top: 0.4mm; inset-inline-start: 0.8mm; font-size: 7pt; font-style: normal; font-weight: 400; }
  .gp-aw-part { position: relative; box-sizing: border-box; height: var(--aw-side); display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 0.5mm 0.7mm 2.6mm; }
  .gp-aw td.is-two .gp-aw-part { height: calc(var(--aw-side) / 2); padding-bottom: 2.2mm; }
  .gp-aw-part + .gp-aw-part { border-top: 0.3mm solid #000; }
  .gp-aw-part span { font-size: 6.5pt; font-weight: 700; line-height: 1.1; text-align: center; word-break: break-word; }
  .gp-aw-part img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .gp-aw .aw-arrow { position: absolute; bottom: 0.2mm; inset-inline-end: 0.2mm; width: 2.6mm; height: 2.6mm; }
  .gp-aw-pic { width: 18mm; height: 18mm; object-fit: contain; vertical-align: middle; }
  .gp-grid.gp-aw td.is-hid { outline: 0.6mm solid #000; outline-offset: -1.2mm; }
  .gp-grid.gp-aw td b.gp-hid { position: absolute; bottom: 0.4mm; inset-inline-end: 0.8mm; font-size: 7pt; font-weight: 700; }
  .gp-hidden { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4mm; margin: 0 0 6mm; font-size: 12pt; font-weight: 700; }
  .gp-hidden-boxes { display: flex; gap: 1.5mm; direction: rtl; }
  .gp-hidden-boxes span { position: relative; width: 10mm; height: 10mm; border: 0.5mm solid #000; display: grid; place-items: center; font-size: 15pt; }
  .gp-hidden-boxes i { position: absolute; bottom: 0.3mm; inset-inline-end: 0.6mm; font-size: 6.5pt; font-style: normal; font-weight: 400; }
  .gp-bank { text-align: center; font-size: 13pt; margin: 0 0 6mm; }
  .gp-saying-meaning { flex-basis: 100%; text-align: center; font-size: 12pt; font-weight: 400; }
  /* a choose-the-right-word sheet: numbered sentences, the options to circle under each */
  .gp-choose { margin: 0; padding: 0; list-style: none; }
  .gp-choose li { break-inside: avoid; margin-bottom: 4mm; }
  .gp-choose .gp-sent { font-size: 14pt; line-height: 1.45; }
  .gp-choose .gp-blank { display: inline-block; min-width: 26mm; border-bottom: 0.4mm solid #000; margin: 0 1.5mm; }
  .gp-choose .gp-opts { display: flex; gap: 9mm; margin-top: 1.5mm; padding-inline-start: 7mm; font-size: 13pt; }
  .gp-choose .gp-opts span::before { content: "○"; margin-inline-end: 1.5mm; }
  .gp-choose .gp-right { font-weight: 700; text-decoration: underline; }
  .gp-sub { font-size: 14pt; margin: -3mm 0 5mm; }
  /* from niqqud to full spelling: each pointed word with a line to write it */
  .gp-fs { margin: 0; padding-inline-start: 9mm; columns: 2; column-gap: 14mm; }
  .gp-fs li { break-inside: avoid; margin-bottom: 8mm; font-size: 18pt; }
  .gp-fs-nq { display: inline-block; min-width: 30mm; font-weight: 700; }
  .gp-fs-line { display: inline-block; width: 40mm; height: 9mm; margin-inline-start: 4mm; border-bottom: 0.4mm solid #000; vertical-align: bottom; font-size: 17pt; text-align: center; }
  /* a story in order: a box for each sentence's number */
  .gp-story { break-inside: avoid; margin-bottom: 8mm; }
  .gp-story h2 { font-size: 15pt; margin: 0 0 3mm; }
  .gp-story ul { list-style: none; margin: 0; padding: 0; }
  .gp-story li { display: flex; align-items: flex-start; gap: 4mm; margin-bottom: 3mm; font-size: 13pt; line-height: 1.5; }
  .gp-box { flex: none; width: 9mm; height: 9mm; border: 0.5mm solid #000; display: inline-grid; place-items: center; font-size: 13pt; font-weight: 700; }
  /* sort into groups: the words, then a column per group with ruled rows */
  .gp-sort { break-inside: avoid; margin-bottom: 10mm; }
  .gp-sort table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .gp-sort th, .gp-sort td { border: 0.4mm solid #000; padding: 1.5mm 3mm; text-align: center; font-size: 13pt; height: 10mm; }
  .gp-sort th { font-size: 14pt; }
}
`;
