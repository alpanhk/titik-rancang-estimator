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
  // Acuan penyimpanan untuk menolak snapshot proyek yang sudah tertinggal.
  let persistedRaw: string | null | undefined;
  // Status persist awal: "idle" = belum pernah tertulis pada sesi ini,
  // "ok" hanya bila simpanan lama berhasil dimuat, "failed" bila simpanan rusak.
  let persist: PersistState = { status: persistKey && isBrowser ? "idle" : "none", error: null, at: null };
  if (persistKey && isBrowser) {
    try {
      const raw = localStorage.getItem(persistKey);
      persistedRaw = raw;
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
        // Periksa setiap penulisan, termasuk autosave dan beforeunload.
        // localStorage sendiri tidak menawarkan compare-and-swap atomik.
        if (persistKey === "tr.project.v1") {
          const current = localStorage.getItem(persistKey);
          if (current !== persistedRaw && current !== payload) {
            setPersist("failed", "Proyek tersimpan berubah di tab lain. Ekspor cadangan perubahan di tab ini sebelum memuat ulang.", persist.at);
            return;
          }
        }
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
        persistedRaw = back;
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

export type SaveKind = "saved" | "auto" | "saving" | "dirty" | "cancelled" | "failed" | "memory";

export interface SaveIndicatorResult {
  label: string;
  short: string;
  tone: "ok" | "warn" | "err";
  kind: SaveKind;
  title: string;
}

export interface DesktopSaveInfo {
  status: "idle" | "saving" | "ok" | "cancelled" | "failed";
  path?: string;
  fileName?: string;
  atLabel?: string;
  rev?: number;
  sha256?: string;
  error?: string;
}

/**
 * Label indikator simpan yang jujur (A17/A18/A19):
 * - "Tersimpan" hanya bila penulisan terverifikasi baca-balik (localStorage di browser,
 *   atau rename atomik + SHA-256 baca-balik di shell desktop) dan tidak ada ubahan tertunda.
 * - Membedakan jelas: tersimpan, otomatis (draf), menyimpan, belum tersimpan, dibatalkan, gagal.
 */
export function saveIndicator(
  dirty: number,
  persist: PersistState,
  savedLabel?: string | null,
  desktop?: DesktopSaveInfo | null,
): SaveIndicatorResult {
  if (desktop) {
    const fname = desktop.fileName ?? "berkas proyek";
    const loc = desktop.path ? `Berkas: ${desktop.path}` : "Belum tertaut ke berkas di disk";
    const meta = [
      desktop.rev ? `revisi #${desktop.rev}` : "",
      desktop.sha256 ? `SHA-256 ${desktop.sha256.slice(0, 12)}…` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (desktop.status === "saving") {
      return {
        label: "Menyimpan ke berkas…",
        short: "Menyimpan…",
        tone: "warn",
        kind: "saving",
        title: `Menulis atomik & memverifikasi baca-balik ke ${fname}…`,
      };
    }
    if (desktop.status === "failed") {
      return {
        label: dirty > 0 ? `Gagal simpan ke disk · ${dirty} ubahan` : "Gagal simpan ke disk",
        short: "Gagal simpan!",
        tone: "err",
        kind: "failed",
        title: `Penyimpanan berkas GAGAL${desktop.error ? `: ${desktop.error}` : ""}. ${loc}. Berkas lama (bila ada) tidak diubah. Klik untuk mencoba lagi atau Simpan Sebagai.`,
      };
    }
    if (desktop.status === "cancelled") {
      return {
        label: dirty > 0 ? `Simpan dibatalkan · ${dirty} belum disimpan` : "Simpan dibatalkan",
        short: "Dibatalkan",
        tone: "warn",
        kind: "cancelled",
        title: `Dialog penyimpanan dibatalkan pengguna — tidak ada berkas yang ditulis. ${dirty > 0 ? `Masih ada ${dirty} perubahan belum disimpan ke berkas.` : ""} Klik atau tekan Ctrl+S untuk menyimpan.`,
      };
    }
    if (desktop.status === "ok" && dirty === 0) {
      return {
        label: desktop.atLabel ? `Tersimpan ${desktop.atLabel} · ${fname}` : `Tersimpan · ${fname}`,
        short: desktop.atLabel ? `Tersimpan ${desktop.atLabel}` : "Tersimpan",
        tone: "ok",
        kind: "saved",
        title: `Terverifikasi baca-balik di disk. ${loc}${meta ? ` (${meta})` : ""}.`,
      };
    }
    if (persist.status === "failed") {
      return {
        label: dirty > 0 ? `Gagal simpan draf · ${dirty} ubahan` : "Gagal simpan draf",
        short: "Gagal simpan!",
        tone: "err",
        kind: "failed",
        title: `Gagal menulis draf lokal${persist.error ? `: ${persist.error}` : ""}. Klik atau tekan Ctrl+S untuk langsung menyimpan ke berkas .trnext.json di disk.`,
      };
    }
    if (!desktop.path) {
      return {
        label: dirty > 0 ? `Belum disimpan ke berkas · ${dirty} ubahan` : "Belum ada berkas disk",
        short: dirty > 0 ? `${dirty} belum disimpan` : "Belum ada berkas",
        tone: "warn",
        kind: "dirty",
        title: "Proyek belum disimpan ke berkas .trnext.json di disk (draf sementara tersimpan di profil lokal aplikasi). Klik atau tekan Ctrl+S untuk memilih lokasi berkas.",
      };
    }
    return {
      label: dirty > 0 ? `Belum disimpan · ${dirty} ubahan (${fname})` : `Siap simpan · ${fname}`,
      short: dirty > 0 ? `${dirty} belum disimpan` : "Siap simpan",
      tone: "warn",
      kind: "dirty",
      title: `${dirty > 0 ? `${dirty} perubahan belum ditulis ke ${desktop.path}. ` : ""}Draf otomatis aman di profil aplikasi. Klik atau tekan Ctrl+S untuk menulis atomik.`,
    };
  }

  if (persist.status === "failed") {
    return {
      label: dirty > 0 ? `Gagal simpan · ${dirty} ubahan` : "Gagal simpan",
      short: "Gagal simpan!",
      tone: "err",
      kind: "failed",
      title: `Gagal menulis ke penyimpanan browser lokal${persist.error ? `: ${persist.error}` : ""}. Data belum aman — klik untuk mencoba lagi atau ekspor Proyek (JSON) sebagai cadangan offline.`,
    };
  }
  if (persist.status === "pending") {
    return {
      label: dirty > 0 ? `Menyimpan otomatis… (${dirty} ubahan)` : "Menyimpan otomatis…",
      short: "Menyimpan…",
      tone: "warn",
      kind: "saving",
      title: "Perubahan sedang ditulis ke penyimpanan browser lokal…",
    };
  }
  if (persist.status === "ok") {
    return dirty > 0
      ? {
          label: `Otomatis tersimpan · ${dirty} belum ditandai`,
          short: `Otomatis · ${dirty} ubahan`,
          tone: "warn",
          kind: "auto",
          title: `Draf sudah tertulis dan terverifikasi otomatis di browser (${dirty} perubahan sejak simpan manual terakhir). Klik atau tekan Ctrl+S untuk menandai titik simpan.`,
        }
      : {
          label: savedLabel ? `Tersimpan ${savedLabel}` : "Tersimpan",
          short: savedLabel ? `Tersimpan ${savedLabel}` : "Tersimpan",
          tone: "ok",
          kind: "saved",
          title: "Semua perubahan tertulis dan terverifikasi di penyimpanan browser lokal.",
        };
  }
  return {
    label: dirty > 0 ? `Belum tersimpan · ${dirty} ubahan` : persist.status === "none" ? "Memori saja (ekspor JSON)" : "Belum tersimpan",
    short: persist.status === "none" ? "Memori saja" : "Belum tersimpan",
    tone: "warn",
    kind: persist.status === "none" ? "memory" : "dirty",
    title:
      persist.status === "none"
        ? "Penyimpanan lokal tidak tersedia di lingkungan ini. Gunakan File › Ekspor Proyek (JSON) sebagai cadangan offline."
        : "Data masih di memori aplikasi dan belum tertulis ke penyimpanan browser. Klik atau tekan Ctrl+S untuk menyimpan.",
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
