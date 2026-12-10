/**
 * The Reader's "audio file" of a whole text (Gadi 2026-12-10, /api/reader-audio):
 * the pasted text read aloud in its OWN language (a Hebrew poem in Hebrew, an
 * English story in English: Gadit reads, it does not translate), as one MP3.
 *
 * The text goes in pieces of a few lines to the site's Hebrew voice, Gemini
 * "Aoede" (lib/speech.ts; it reads other languages well too, and the file
 * keeps one voice). All pieces are read at the same time, so a poem is ready
 * in seconds. Each piece is heard back and compared with its text; a piece
 * that came out short or wrong is read again once, then by the OpenAI voice.
 * The pieces are joined with a short pause (a longer one between stanzas) and
 * made into an MP3: 24 kHz mono, 48 kbps, about 360 KB a minute.
 */
import "server-only";
import crypto from "node:crypto";
import { geminiSpeech, GEMINI_TTS_MODEL, GEMINI_VOICE, pcmOfWav, readsExactly, realtimeSpeech } from "@/lib/speech";
import { UNSURE_MARK } from "@/lib/tokenize-words";

/** The longest text read: about 12 minutes of speech. */
export const AUDIO_MAX_CHARS = 9000;
/** The longest piece sent to the voice at once. */
const PIECE_CHARS = 600;
const RATE = 24000;
const KBPS = 48;
/** Pieces read at the same time. */
const PARALLEL = 8;

export type Piece = { text: string; gap: boolean };

/** A blank line, also when it holds invisible marks (text copied from a web page). */
const BLANK_LINE = /\n[\s​-‏‪-‮⁠-⁩﻿]*\n/;

/** The text's sentences as the Reader split them, untrimmed (a sentence keeps
 *  the line breaks after it), joined back into pieces of at most PIECE_CHARS
 *  (a long line is cut after a sentence or a comma). `gap` marks a blank line
 *  after the piece (a new stanza). Up to AUDIO_MAX_CHARS, whole lines only. */
export function piecesOf(sentences: string[]): Piece[] {
  const lines: Piece[] = [];
  let total = 0;
  for (const raw of sentences) {
    if (total + raw.length > AUDIO_MAX_CHARS) break;
    total += raw.length;
    const t = raw.split(UNSURE_MARK).join(" ").replace(/\s+/g, " ").trim();
    if (!/[\p{L}\p{N}]/u.test(t)) {
      if (lines.length && (BLANK_LINE.test(raw) || /\n/.test(raw))) lines[lines.length - 1].gap = true;
      continue;
    }
    const blankAfter = BLANK_LINE.test(raw.replace(/^\s+/, ""));
    let rest = t;
    while (rest.length > PIECE_CHARS) {
      const head = rest.slice(0, PIECE_CHARS);
      const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "));
      const comma = head.lastIndexOf(", ");
      const space = head.lastIndexOf(" ");
      const at = end > PIECE_CHARS / 2 ? end + 1 : comma > PIECE_CHARS / 2 ? comma + 1 : space > 0 ? space : PIECE_CHARS;
      lines.push({ text: rest.slice(0, at).trim(), gap: false });
      rest = rest.slice(at).trim();
    }
    if (rest) lines.push({ text: rest, gap: false });
    if (blankAfter && lines.length) lines[lines.length - 1].gap = true;
  }
  const pieces: Piece[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const l of lines) {
    if (cur.length && len + l.text.length + 1 > PIECE_CHARS) {
      pieces.push({ text: cur.join("\n"), gap: false });
      cur = []; len = 0;
    }
    cur.push(l.text);
    len += l.text.length + 1;
    // A stanza ends a piece, so the pause between stanzas is a real one.
    if (l.gap) {
      pieces.push({ text: cur.join("\n"), gap: true });
      cur = []; len = 0;
    }
  }
  if (cur.length) pieces.push({ text: cur.join("\n"), gap: false });
  return pieces;
}

/** The cache key of a text's audio (voice and format included). */
export function audioKeyOf(pieces: Piece[]): string {
  return crypto
    .createHash("sha256")
    .update(`ra1:${GEMINI_TTS_MODEL}:${GEMINI_VOICE}:${KBPS}:` + pieces.map((p) => p.text + (p.gap ? "\n" : "")).join("\n"))
    .digest("hex")
    .slice(0, 40);
}

/** Linear resampling of 16-bit mono PCM to RATE (all voices give 24 kHz today). */
function toRate(pcm: Buffer, rate: number): Int16Array {
  const copy = Buffer.from(pcm); // aligned, owned
  const src = new Int16Array(copy.buffer, copy.byteOffset, Math.floor(copy.length / 2));
  if (rate === RATE) return src;
  const n = Math.floor((src.length * RATE) / rate);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * rate) / RATE, a = Math.floor(x), f = x - a;
    out[i] = Math.round((src[a] ?? 0) * (1 - f) + (src[a + 1] ?? src[a] ?? 0) * f);
  }
  return out;
}

/** Leading and trailing near-silence off a piece, so the pauses we add are even. */
function trimSilence(s: Int16Array): Int16Array {
  const quiet = 300;
  let a = 0, b = s.length;
  while (a < b && Math.abs(s[a]) < quiet) a++;
  while (b > a && Math.abs(s[b - 1]) < quiet) b--;
  return s.subarray(Math.max(0, a - RATE / 50), Math.min(s.length, b + RATE / 20));
}

/** Runs `fn` on every item, at most `n` at a time, keeping the order. */
async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }));
  return out;
}

export type ReaderAudio = {
  mp3: Buffer;
  seconds: number;
  /** Gemini tokens, for the cost log. */
  tokensIn: number;
  tokensOut: number;
  /** The checks and any OpenAI readings, in dollars. */
  otherCostUsd: number;
  /** Pieces read by the OpenAI voice after Aoede failed twice. */
  fallbacks: number;
};

/** The whole text as one MP3. `textLang` helps the check hear the right language. */
export async function makeReaderAudio(pieces: Piece[], textLang: string, keys: { gemini?: string; openai?: string }): Promise<ReaderAudio> {
  let tokensIn = 0, tokensOut = 0, otherCostUsd = 0, fallbacks = 0;
  async function readPiece(text: string): Promise<Int16Array> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const g = await geminiSpeech(text, keys.gemini);
        tokensIn += g.tokensIn; tokensOut += g.tokensOut;
        const { pcm, rate } = pcmOfWav(g.wav);
        // Under 30 ms a letter is a reading that stopped early.
        if (pcm.length / 2 / rate < text.replace(/\s+/g, "").length * 0.03) {
          console.warn("[reader-audio] piece too short:", text.slice(0, 60));
          continue;
        }
        if (keys.openai) {
          // Letters with spelling set aside: on the piyyut a right reading
          // scored 0.94 to 1.00, one with a line missing 0.72 to 0.84, a
          // different text 0.2 to 0.4 (2026-12-10).
          const check = await readsExactly(g.wav, text, keys.openai, textLang || undefined, 0.88, true);
          otherCostUsd += check.costUsd;
          if (!check.ok) { console.warn("[reader-audio] piece drifted:", check.ratio.toFixed(2), text.slice(0, 60)); continue; }
        }
        return trimSilence(toRate(pcm, rate));
      } catch (err) {
        console.warn("[reader-audio] gemini failed:", String(err).slice(0, 120));
      }
    }
    if (!keys.openai) throw new Error("no_voice");
    fallbacks++;
    const r = await realtimeSpeech(text, "Read it calmly and clearly, at an easy pace for a student following the text.", keys.openai);
    otherCostUsd += r.costUsd;
    const { pcm, rate } = pcmOfWav(r.wav);
    return trimSilence(toRate(pcm, rate));
  }

  const parts = await pool(pieces, PARALLEL, (p) => readPiece(p.text));

  // The pieces in order, a short pause between them and a longer one between stanzas.
  const pause = (sec: number) => new Int16Array(Math.round(RATE * sec));
  const seq: Int16Array[] = [pause(0.3)];
  parts.forEach((p, i) => {
    seq.push(p);
    if (i < parts.length - 1) seq.push(pause(pieces[i].gap ? 0.9 : 0.5));
  });
  seq.push(pause(0.6));
  const samples = seq.reduce((a, s) => a + s.length, 0);

  // The package's ESM build (its require() build exports nothing).
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const enc = new Mp3Encoder(1, RATE, KBPS);
  const out: Buffer[] = [];
  for (const s of seq) {
    for (let i = 0; i < s.length; i += 1152 * 32) {
      const m = enc.encodeBuffer(s.subarray(i, i + 1152 * 32));
      if (m.length) out.push(Buffer.from(m));
    }
  }
  const tail = enc.flush();
  if (tail.length) out.push(Buffer.from(tail));
  return { mp3: Buffer.concat(out), seconds: Math.round(samples / RATE), tokensIn, tokensOut, otherCostUsd, fallbacks };
}

/** A download name in the reader's own words (the title, else the first words). */
export function audioFileName(title: string, first: string): string {
  const base = (title || first || "Gadit").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Gadit";
  return `${base}.mp3`;
}
