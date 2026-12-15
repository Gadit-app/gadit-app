"use client";

/**
 * Plays recorded clips one after another (2026-12-16, wave 7: the numbers and
 * the made-up words are recorded once in the site's Hebrew voice, so they play
 * on every plan and never wait on the speech service).
 *
 * One audio element is reused for every clip: the first play comes from a
 * tap, and a reused element stays allowed to play on phones that ask for a
 * tap before sound. A clip that does not end (an error, a blocked play) is
 * given up after a few seconds, and the caller hears that the list did not
 * play through.
 */
import { useCallback, useEffect, useRef } from "react";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useClipPlayer() {
  const el = useRef<HTMLAudioElement | null>(null);
  const gen = useRef(0);
  const warm = useRef(new Map<string, HTMLAudioElement>());

  const audio = () => {
    if (!el.current) {
      el.current = new Audio();
      el.current.preload = "auto";
    }
    return el.current;
  };

  const playOne = (src: string) => new Promise<boolean>((resolve) => {
    const a = audio();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(tm);
      a.onended = null;
      a.onerror = null;
      resolve(ok);
    };
    const tm = setTimeout(() => finish(false), 5000);
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.src = src;
    try { a.currentTime = 0; } catch { /* not loaded yet */ }
    a.play().catch(() => finish(false));
  });

  /** Plays the clips in order with `gap` ms between them; `onClip(i)` as each starts. True when all played through. */
  const playList = useCallback(async (srcs: string[], gap = 600, onClip?: (i: number) => void): Promise<boolean> => {
    const mine = ++gen.current;
    let ok = true;
    for (let i = 0; i < srcs.length; i++) {
      if (gen.current !== mine) return false;
      onClip?.(i);
      ok = (await playOne(srcs[i])) && ok;
      if (gen.current !== mine) return false;
      if (i < srcs.length - 1) await sleep(gap);
    }
    return ok && gen.current === mine;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stop = useCallback(() => {
    gen.current++;
    try { el.current?.pause(); } catch { /* nothing playing */ }
  }, []);

  /** Starts loading the clips of the next round, so they play without a wait. */
  const preload = useCallback((srcs: string[]) => {
    for (const s of srcs) {
      if (warm.current.has(s)) continue;
      const a = new Audio();
      a.preload = "auto";
      a.src = s;
      warm.current.set(s, a);
    }
  }, []);

  useEffect(() => () => { gen.current++; try { el.current?.pause(); } catch { /* gone */ } }, []);
  return { playList, stop, preload };
}
