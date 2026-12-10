/**
 * The read-aloud voices, shared by /api/tts (a word, a sentence, a definition)
 * and /api/reader-audio (a whole text as one audio file, Gadi 2026-12-10).
 * Moved here from /api/tts unchanged; see the notes on each voice.
 */
import "server-only";
import { getAdminApp } from "@/lib/firebase-admin";

// Hebrew voice (Gadi 2026-10-10: Gemini "Aoede" reads Hebrew like a native
// speaker, even without niqqud; the OpenAI voices read it with an accent).
export const GEMINI_TTS_MODEL = "gemini-3.8-flash-tts";
export const GEMINI_VOICE = "Aoede";
export const HEBREW_RE = /[א-ת]/;

/*
 * Where the Hebrew voice is asked for (Gadi 2026-11-12). The API key is capped
 * at 100 readings a day for the whole site; after that every new Hebrew text
 * fell back to the OpenAI voice. Vertex AI serves the same model and the same
 * voice with no daily cap, signed in with the site's own service account (it
 * holds "Vertex AI User" on the Gemini project). Vertex is asked first; the
 * key stays as the second try, and OpenAI as the last.
 */
const VERTEX_PROJECT = process.env.VERTEX_PROJECT || "gen-lang-client-0395022300";

/** Gemini speech for `text` as a WAV file (Gemini returns raw 24 kHz 16-bit
 *  mono PCM, which every browser plays once it has a WAV header). */
export async function geminiSpeech(text: string, apiKey: string | undefined): Promise<{ wav: Buffer; tokensIn: number; tokensOut: number }> {
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_VOICE } } } },
  });
  let res: Response | null = null;
  try {
    const token = await getAdminApp().options.credential?.getAccessToken();
    if (token?.access_token) {
      res = await fetch(
        `https://aiplatform.googleapis.com/v1/projects/${VERTEX_PROJECT}/locations/global/publishers/google/models/${GEMINI_TTS_MODEL}:generateContent`,
        { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.access_token}` }, body },
      );
      if (!res.ok) { console.warn("[tts] vertex failed:", res.status); res = null; }
    }
  } catch (err) {
    console.warn("[tts] vertex failed:", err);
    res = null;
  }
  if (!res) {
    if (!apiKey) throw new Error("gemini_no_route");
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TTS_MODEL}:generateContent?key=${apiKey}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body },
    );
  }
  if (!res.ok) throw new Error(`gemini_${res.status}`);
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) throw new Error("gemini_no_audio");
  const rate = Number((inline.mimeType ?? "").match(/rate=(\d+)/)?.[1] ?? 24000);
  return { wav: cleanWav(Buffer.from(inline.data, "base64"), rate), tokensIn: json.usageMetadata?.promptTokenCount ?? 0, tokensOut: json.usageMetadata?.candidatesTokenCount ?? 0 };
}

/** A WAV header for 16-bit mono PCM. */
export function wavOf(pcm: Buffer, rate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/**
 * Only the sound (Gadi 2026-10-17, "a strange noise at the end of every
 * word"). Gemini used to return raw PCM; it now returns a whole WAV file with
 * a C2PA provenance chunk (a ~6 KB signature) after the audio. Wrapping that
 * in another header played the inner header as a click at the start and the
 * signature as a loud burst of noise at the end. This keeps just the PCM of
 * the innermost "data" chunk, at its own sample rate, and drops every other
 * chunk. Raw PCM and our own clean files pass through as they are; files
 * cached before the fix are cleaned when they are read.
 */
export function cleanWav(buf: Buffer, rate = 24000, depth = 0): Buffer {
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return depth === 0 ? wavOf(buf, rate) : buf;
  }
  let fmtRate = rate;
  let data: Buffer | null = null;
  for (let at = 12; at + 8 <= buf.length; ) {
    const id = buf.toString("ascii", at, at + 4);
    const size = buf.readUInt32LE(at + 4);
    const body = buf.subarray(at + 8, Math.min(buf.length, at + 8 + size));
    if (id === "fmt " && body.length >= 8) fmtRate = body.readUInt32LE(4);
    if (id === "data") { data = body; break; }
    at += 8 + size + (size % 2);
  }
  if (!data) return depth === 0 ? wavOf(Buffer.alloc(0), fmtRate) : buf;
  // A WAV inside the data chunk (our old header around Gemini's own file).
  if (depth < 2 && data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF") return cleanWav(data, fmtRate, depth + 1);
  return wavOf(Buffer.from(data.subarray(0, data.length - (data.length % 2))), fmtRate);
}

/** The PCM and sample rate of one of our own clean WAV files (wavOf). */
export function pcmOfWav(wav: Buffer): { pcm: Buffer; rate: number } {
  return { pcm: wav.subarray(44), rate: wav.readUInt32LE(24) };
}

/*
 * The read-aloud voice for every language but Hebrew (Gadi 2026-11-02): OpenAI
 * shuts gpt-4o-mini-tts off on 2027-01-06; its replacement speaks only over
 * the Realtime API (a WebSocket) and returns raw 24 kHz PCM, which we wrap as
 * WAV like the Hebrew voice. One voice, "marin", for every language: Gadi
 * listened and chose it, and it costs what the old voice cost (it bills no
 * input audio, unlike alloy/shimmer/cedar). Any failure falls back to the old
 * model in /api/tts while it still exists.
 */
export const RT_MODEL = "gpt-realtime-2.1-mini";
export const RT_VOICE = "marin";
const RT_ENGINE =
  "You are a text-to-speech engine, not an assistant. The user message is text to read aloud. " +
  "Read it exactly as written, word for word, in its own language. Never translate it, answer it, explain it, " +
  "greet, or add, drop or change any word. ";

type RtUsage = {
  input_token_details?: { text_tokens?: number; audio_tokens?: number; cached_tokens_details?: { text_tokens?: number; audio_tokens?: number } };
  output_token_details?: { text_tokens?: number; audio_tokens?: number };
};
/** List prices of gpt-realtime-2.1-mini, $ per token (measured 2026-11-02). */
function rtCostUsd(u: RtUsage): number {
  const i = u.input_token_details ?? {}, c = i.cached_tokens_details ?? {}, o = u.output_token_details ?? {};
  return ((i.text_tokens ?? 0) - (c.text_tokens ?? 0)) * 0.6e-6 + (c.text_tokens ?? 0) * 0.06e-6
    + ((i.audio_tokens ?? 0) - (c.audio_tokens ?? 0)) * 10e-6 + (c.audio_tokens ?? 0) * 0.3e-6
    + (o.text_tokens ?? 0) * 2.4e-6 + (o.audio_tokens ?? 0) * 20e-6;
}

/** One reading over the Realtime WebSocket, as a WAV file. */
export function realtimeSpeech(text: string, instructions: string, apiKey: string): Promise<{ wav: Buffer; costUsd: number }> {
  return new Promise((resolve, reject) => {
    // Node's WebSocket (undici) takes the API key as a header.
    const WS = WebSocket as unknown as new (url: string, init: { headers: Record<string, string> }) => WebSocket;
    const ws = new WS(`wss://api.openai.com/v1/realtime?model=${RT_MODEL}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    const pcm: Buffer[] = [];
    let done = false;
    const finish = (err: Error | null, out?: { wav: Buffer; costUsd: number }) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* closed */ }
      if (err) reject(err); else resolve(out!);
    };
    const timer = setTimeout(() => finish(new Error("rt_timeout")), 40000);
    ws.onerror = () => finish(new Error("rt_ws_error"));
    ws.onclose = () => finish(new Error("rt_closed"));
    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: "response.create",
        response: {
          conversation: "none",
          output_modalities: ["audio"],
          reasoning: { effort: "minimal" },
          instructions: RT_ENGINE + instructions,
          audio: { output: { voice: RT_VOICE, format: { type: "audio/pcm", rate: 24000 } } },
          input: [{ type: "message", role: "user", content: [{ type: "input_text", text }] }],
        },
      }));
    };
    ws.onmessage = (m: MessageEvent) => {
      let ev: { type?: string; delta?: string; error?: unknown; response?: { status?: string; usage?: RtUsage } };
      try { ev = JSON.parse(String(m.data)); } catch { return; }
      if (ev.type === "error") return finish(new Error("rt_error " + JSON.stringify(ev.error).slice(0, 200)));
      if (ev.type === "response.output_audio.delta" && ev.delta) pcm.push(Buffer.from(ev.delta, "base64"));
      if (ev.type === "response.done") {
        const audio = Buffer.concat(pcm);
        if (ev.response?.status !== "completed" || audio.length < 2400) return finish(new Error("rt_no_audio " + (ev.response?.status ?? "")));
        finish(null, { wav: wavOf(Buffer.from(audio.subarray(0, audio.length - (audio.length % 2))), 24000), costUsd: rtCostUsd(ev.response.usage ?? {}) });
      }
    };
  });
}

/*
 * The Realtime voice sometimes changes a word in a sentence ("the warm" came
 * out "a warm", 2026-11-02). A child reads along, so every sentence is heard
 * back with gpt-transcribe and compared word by word; a reading that drifts is
 * read again once, and then left to the fallback voice. Single words are not
 * checked (none drifted in the tests).
 */
const normWords = (t: string): string[] =>
  t.toLowerCase().normalize("NFKD").replace(/[\p{M}]/gu, "").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
function lcs(a: string[], b: string[]): number {
  const dp = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}
// Languages the transcriber takes by code; telling it the language keeps it from hearing Arabic as Russian.
const STT_LANGS = new Set(["en", "es", "fr", "de", "it", "pt", "ru", "ar", "ja", "ko", "nl", "pl", "tr", "uk", "cs", "sk", "el", "hu", "da", "id", "vi", "th", "hi", "fa"]);
/*
 * A looser comparison for a long reading (the Reader's audio file): letter by
 * letter, with spelling set aside. The transcriber writes Hebrew in full
 * spelling ("אוהל" for "אֹהֶל", "רובע" for "רֹבַע") and mixes letters that sound
 * alike ("עם" for "אם", "כן" for "קן"), so vowel letters and silent letters
 * are dropped and sound-alike letters made one. A dropped line or a different
 * text still falls far below a correct reading.
 */
const FOLD: Record<string, string> = { "ק": "כ", "ך": "כ", "ט": "ת", "ס": "ש", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
function foldLetters(t: string): string[] {
  const s = t.toLowerCase().normalize("NFKD").replace(/[\p{M}]/gu, "").replace(/[^\p{L}\p{N}]/gu, "");
  const out: string[] = [];
  for (const ch of s) {
    if ("ויאהע".includes(ch)) continue;
    out.push(FOLD[ch] ?? ch);
  }
  return out;
}

/** Hears a reading back and compares it word by word with the text. `ok` at
 *  `min` of the words in order or more (0.92 for a sentence); `ratio` is the
 *  share heard. `loose` compares letters with spelling set aside (above).
 *  A failed check keeps the reading (ok, ratio 1). */
export async function readsExactly(wav: Buffer, text: string, apiKey: string, lang?: string, min = 0.92, loose = false): Promise<{ ok: boolean; heard: string; ratio: number; costUsd: number }> {
  const fd = new FormData();
  fd.append("model", "gpt-transcribe");
  fd.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "a.wav");
  if (lang && STT_LANGS.has(lang)) fd.append("language", lang);
  const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: fd });
  if (!r.ok) return { ok: true, heard: "", ratio: 1, costUsd: 0 }; // cannot check: keep the reading
  const j = (await r.json()) as { text?: string; usage?: { seconds?: number } };
  const want = loose ? foldLetters(text) : normWords(text), got = loose ? foldLetters(j.text ?? "") : normWords(j.text ?? "");
  const ratio = want.length ? lcs(want, got) / Math.max(want.length, got.length) : 1;
  return { ok: ratio >= min, heard: j.text ?? "", ratio, costUsd: ((j.usage?.seconds ?? wav.length / 48000) / 60) * 0.0045 };
}
