"use client";

import {
  DEVICE_STORE_KEY, HDR_CLASS, HDR_DEVICE, HDR_DEVICE_KEY, HUB_STORE_KEY,
  DEVICE_ID_RE, DEVICE_SECRET_RE, CLASS_ID_RE, isClassroomDenial, type ClassroomDenial,
} from "@/lib/classroom-account";

/**
 * The classroom computer's side (2026-12-13): the approved computer's
 * credentials and the class picked in the hub, kept in localStorage, and one
 * wrapper around window.fetch that adds them to every same-origin /api call.
 * Installed once when the classroom guard's module loads (before any page
 * effect asks the server for anything). On any other computer there are no
 * credentials and the wrapper changes nothing.
 */

export type DeviceCreds = { schoolId: string; deviceId: string; secret: string; name?: string };
export type HubChoice = { classId?: string; className?: string; topicId?: string; subject?: string; level?: string };

export function readDevice(): DeviceCreds | null {
  try {
    const raw = localStorage.getItem(DEVICE_STORE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as DeviceCreds;
    if (!d || typeof d.schoolId !== "string" || !DEVICE_ID_RE.test(d.deviceId ?? "") || !DEVICE_SECRET_RE.test(d.secret ?? "")) return null;
    return d;
  } catch {
    return null;
  }
}

export function saveDevice(d: DeviceCreds): void {
  try { localStorage.setItem(DEVICE_STORE_KEY, JSON.stringify(d)); } catch { /* storage blocked */ }
}

export function clearDevice(): void {
  try { localStorage.removeItem(DEVICE_STORE_KEY); } catch { /* storage blocked */ }
}

export function readHub(): HubChoice {
  try {
    const raw = localStorage.getItem(HUB_STORE_KEY);
    return raw ? (JSON.parse(raw) as HubChoice) ?? {} : {};
  } catch {
    return {};
  }
}

export function saveHub(patch: HubChoice): HubChoice {
  const next = { ...readHub(), ...patch };
  try { localStorage.setItem(HUB_STORE_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}

/** Fired on window when the server refuses the classroom account. */
export const CLASSROOM_API_EVENT = "gadit:classroom-api";
export type ClassroomApiDetail = { status: number; error?: ClassroomDenial };

function sameOriginApi(input: RequestInfo | URL): boolean {
  try {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const u = new URL(raw, window.location.href);
    return u.origin === window.location.origin && u.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

export function installClassroomFetch(): void {
  if (typeof window === "undefined") return;
  const w = window as Window & { __gaditClassroomFetch?: boolean };
  if (w.__gaditClassroomFetch) return;
  w.__gaditClassroomFetch = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const creds = readDevice();
    if (!creds || !sameOriginApi(input)) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(HDR_DEVICE, creds.deviceId);
    headers.set(HDR_DEVICE_KEY, creds.secret);
    const cls = readHub().classId;
    if (cls && CLASS_ID_RE.test(cls)) headers.set(HDR_CLASS, cls);
    const res = input instanceof Request && !init
      ? await original(new Request(input, { headers }))
      : await original(input, { ...init, headers });
    if (res.status === 401 || res.status === 403) {
      void res.clone().json().then(
        (j: { error?: unknown }) => announce({ status: res.status, error: isClassroomDenial(j?.error) ? j.error : undefined }),
        () => announce({ status: res.status }),
      );
    }
    return res;
  };
}

function announce(detail: ClassroomApiDetail) {
  try { window.dispatchEvent(new CustomEvent<ClassroomApiDetail>(CLASSROOM_API_EVENT, { detail })); } catch { /* old browser */ }
}
