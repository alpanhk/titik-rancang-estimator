"use client";
// Store mini (tanpa dependensi) + persistensi localStorage + pemulihan posisi scroll.
// Dipakai oleh Layout State, Project State, dan Document State secara terpisah.
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

/**
 * Status penulisan ke localStorage. "ok" hanya setelah isi yang ditulis dibaca
 * kembali dan cocok persis; "failed" berarti penulisan terakhir gagal
 * (mis. kuota penuh) sehingga data TIDAK boleh diklaim tersimpan.
 */
export type PersistStatus = "none" | "idle" | "pending" | "ok" | "failed";
export interface PersistState {
  status: PersistStatus;
  error: string | null;
  /** Waktu penulisan berhasil terakhir pada sesi ini; null bila dimuat dari simpanan lama. */
  at: number | null;
}

export interface Store<T> {
  get(): T;
  set(u: Partial<T> | ((s: T) => Partial<T>)): void;
  subscribe(fn: () => void): () => void;
  flush(): void;
  persistState(): PersistState;
}

const quotaMessage = (e: unknown) => {
  const name = e instanceof Error ? e.name : "";
  if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || /quota/i.test(name)) {
    return "Kuota penyimpanan browser penuh";
  }
  return e instanceof Error && e.message ? e.message : "Penyimpanan browser tidak tersedia";
};

const isBrowser = typeof window !== "undefined";
let frozen = false;
/** Hentikan seluruh penulisan localStorage (dipakai sebelum reset simulasi + reload). */
export const freezePersist = () => {
  frozen = true;
};

export function createStore<T extends object>(init: T, persistKey?: string, pick?: (s: T) => Partial<T>): Store<T> {
  let state = init;
  // Status persist awal: "idle" = belum pernah tertulis pada sesi ini,
  // "ok" hanya bila simpanan lama berhasil dimuat, "failed" bila simpanan rusak.
  let persist: PersistState = { status: persistKey && isBrowser ? "idle" : "none", error: null, at: null };
  if (persistKey && isBrowser) {
    try {
      const raw = localStorage.getItem(persistKey);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("bentuk data tidak dikenal");
        state = { ...init, ...(parsed as Partial<T>) };
        persist = { status: "ok", error: null, at: null };
      }
    } catch {
      persist = { status: "failed", error: "Data tersimpan di browser rusak dan tidak dimuat", at: null };
    }
  }
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());
  const setPersist = (status: PersistStatus, error: string | null, at: number | null) => {
    persist = { status, error, at };
    notify();
  };
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    if (!persistKey || !isBrowser || frozen) return;
    if (timer) clearTimeout(timer);
    timer = null;
    let payload: string;
    try {
      payload = JSON.stringify(pick ? pick(state) : state);
    } catch (e) {
      setPersist("failed", `Data tidak dapat ditulis: ${quotaMessage(e)}`, persist.at);
      return;
    }
    // Tulis lalu verifikasi dengan membaca kembali; cocok persis baru berstatus "ok".
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        localStorage.setItem(persistKey, payload);
      } catch (e) {
        setPersist("failed", quotaMessage(e), persist.at);
        return;
      }
      let back: string | null;
      try {
        back = localStorage.getItem(persistKey);
      } catch (e) {
        setPersist("failed", quotaMessage(e), persist.at);
        return;
      }
      if (back === payload) {
        setPersist("ok", null, Date.now());
        return;
      }
    }
    setPersist("failed", "Verifikasi gagal: isi tersimpan tidak cocok dengan data saat ini", persist.at);
  };
  if (persistKey && isBrowser) {
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
  }
  return {
    get: () => state,
    set(u) {
      const p = typeof u === "function" ? u(state) : u;
      state = { ...state, ...p };
      if (persistKey && isBrowser && !frozen) {
        persist = { status: "pending", error: null, at: persist.at };
        if (timer) clearTimeout(timer);
        timer = setTimeout(flush, 200);
      }
      notify();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    flush,
    persistState: () => persist,
  };
}

export function useStore<T, R>(store: Store<T>, sel: (s: T) => R): R {
  return useSyncExternalStore(
    store.subscribe,
    () => sel(store.get()),
    () => sel(store.get()),
  );
}

/** Berlangganan status persist; objeknya stabil sampai status berubah sehingga perubahan status memicu render ulang. */
export function usePersistState<T extends object>(store: Store<T>): PersistState {
  return useSyncExternalStore(
    store.subscribe,
    () => store.persistState(),
    () => store.persistState(),
  );
}

/**
 * Label indikator simpan yang jujur: "Tersimpan" hanya bila status persist "ok"
 * (penulisan terverifikasi / simpanan lama termuat) dan tidak ada perubahan tertunda.
 */
export function saveIndicator(dirty: number, persist: PersistState, savedLabel?: string | null): { label: string; tone: "ok" | "warn" | "err"; title: string } {
  if (persist.status === "failed") {
    return {
      label: dirty > 0 ? `● Penyimpanan gagal · ${dirty} perubahan` : "Penyimpanan gagal",
      tone: "err",
      title: `Gagal menulis ke penyimpanan browser lokal${persist.error ? `: ${persist.error}` : ""}. Data belum aman — kosongkan ruang lalu tekan Ctrl+S, atau segera gunakan File › Ekspor Proyek (JSON) sebagai cadangan offline.`,
    };
  }
  if (persist.status === "pending") {
    return {
      label: dirty > 0 ? `● ${dirty} perubahan belum disimpan` : "Menyimpan…",
      tone: "warn",
      title: "Perubahan sedang ditulis ke penyimpanan browser lokal…",
    };
  }
  if (persist.status === "ok") {
    return dirty > 0
      ? {
          label: `Draf tersimpan otomatis · ${dirty} perubahan belum ditandai`,
          tone: "warn",
          title: "Draf sudah tertulis dan terverifikasi di penyimpanan browser. Tekan Ctrl+S untuk menandai tersimpan.",
        }
      : {
          label: savedLabel ? `Tersimpan ${savedLabel}` : "Tersimpan",
          tone: "ok",
          title: "Semua perubahan tertulis dan terverifikasi di penyimpanan browser lokal.",
        };
  }
  return {
    label: dirty > 0 ? `● ${dirty} perubahan belum disimpan` : "Belum tersimpan di browser",
    tone: "warn",
    title:
      persist.status === "none"
        ? "Penyimpanan lokal tidak tersedia di lingkungan ini. Gunakan File › Ekspor Proyek (JSON) sebagai cadangan offline."
        : "Data masih di memori aplikasi dan belum tertulis ke penyimpanan browser. Perubahan berikutnya tersimpan otomatis; atau tekan Ctrl+S.",
  };
}

let uidSeq = 0;
export const uid = (p = "n") => `${p}${Date.now().toString(36)}${(uidSeq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

// ---- Pemulihan scroll (non-reaktif, disimpan per kunci panel) ----
const SCROLL_KEY = "tr.scroll.v1";
let scrollMap: Record<string, [number, number]> = {};
if (isBrowser) {
  try {
    scrollMap = JSON.parse(localStorage.getItem(SCROLL_KEY) || "{}");
  } catch {
    scrollMap = {};
  }
  const save = () => {
    if (frozen) return;
    try {
      localStorage.setItem(SCROLL_KEY, JSON.stringify(scrollMap));
    } catch {
      /* noop */
    }
  };
  window.addEventListener("beforeunload", save);
  window.addEventListener("pagehide", save);
  setInterval(save, 1500);
}
export const hasSavedScroll = (key: string) => !!scrollMap[key];
export const clearScroll = () => {
  scrollMap = {};
};

/** Mengembalikan ref untuk kontainer scroll; posisi dipulihkan saat mount (pindah dock, ganti workspace, reload). */
export function usePersistScroll<E extends HTMLElement = HTMLDivElement>(key: string) {
  const ref = useRef<E>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = scrollMap[key];
    if (s) {
      el.scrollTop = s[0];
      el.scrollLeft = s[1];
    }
    let ready = false;
    const t = setTimeout(() => (ready = true), 60);
    const on = () => {
      if (ready && el.isConnected && el.clientHeight > 0) scrollMap[key] = [el.scrollTop, el.scrollLeft];
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => {
      clearTimeout(t);
      el.removeEventListener("scroll", on);
    };
  }, [key]);
  return ref;
}
