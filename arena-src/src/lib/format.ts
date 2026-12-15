import Decimal from "decimal.js";
/** Utilitas format Indonesia, uang, tanggal, dan terbilang. */

export const round2 = (n: number) => new Decimal(n).toDecimalPlaces(2,Decimal.ROUND_HALF_UP).toNumber();
export const round4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

export function num(value: number | string | null | undefined, fallback = 0): number {
  if (value === null || value === undefined) return fallback;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatVolume(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return formatNumber(value, digits);
}

export function rupiah(value: number | null | undefined, opts?: { decimals?: boolean }): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Perlu diperiksa";
  const showDecimals = opts?.decimals ?? Math.abs(value % 1) > 0.004;
  return `Rp${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

export function percent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${formatNumber(value, digits)}%`;
}

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function tanggalIndonesia(input: string | Date | null | undefined, withDay = false): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(`${input.slice(0, 10)}T00:00:00`) : input;
  if (Number.isNaN(d.getTime())) return "—";
  const label = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  if (!withDay) return label;
  const hari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][d.getDay()];
  return `${hari}, ${label}`;
}

export function tanggalWaktu(input: Date | string | null | undefined): string {
  if (!input) return "Belum pernah";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "Belum pernah";
  const jam = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d);
  return `${tanggalIndonesia(d)} ${jam} WIB`;
}

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

function terbilangInt(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilangInt(n - 10)} belas`;
  if (n < 100) return `${terbilangInt(Math.floor(n / 10))} puluh ${terbilangInt(n % 10)}`.trim();
  if (n < 200) return `seratus ${terbilangInt(n - 100)}`.trim();
  if (n < 1000) return `${terbilangInt(Math.floor(n / 100))} ratus ${terbilangInt(n % 100)}`.trim();
  if (n < 2000) return `seribu ${terbilangInt(n - 1000)}`.trim();
  if (n < 1_000_000) return `${terbilangInt(Math.floor(n / 1000))} ribu ${terbilangInt(n % 1000)}`.trim();
  if (n < 1_000_000_000) return `${terbilangInt(Math.floor(n / 1_000_000))} juta ${terbilangInt(n % 1_000_000)}`.trim();
  if (n < 1_000_000_000_000)
    return `${terbilangInt(Math.floor(n / 1_000_000_000))} miliar ${terbilangInt(n % 1_000_000_000)}`.trim();
  return `${terbilangInt(Math.floor(n / 1_000_000_000_000))} triliun ${terbilangInt(n % 1_000_000_000_000)}`.trim();
}

export function terbilang(value: number): string {
  const bulat = Math.floor(Math.abs(value));
  const sen = Math.round((Math.abs(value) - bulat) * 100);
  const utama = bulat === 0 ? "nol" : terbilangInt(bulat);
  const hasil = `${utama} rupiah${sen > 0 ? ` ${terbilangInt(sen)} sen` : ""}`;
  return hasil.charAt(0).toUpperCase() + hasil.slice(1);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Senin sebagai awal minggu kerja. */
export function mondayOf(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const a = new Date(`${startISO.slice(0, 10)}T00:00:00`).getTime();
  const b = new Date(`${endISO.slice(0, 10)}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Indeks minggu (1-based) dari tanggal relatif terhadap awal proyek. */
export function weekIndex(projectStart: string, iso: string): number {
  return Math.floor(diffDaysISO(mondayOf(projectStart), mondayOf(iso)) / 7) + 1;
}

export function weekRange(projectStart: string, index: number): { start: string; end: string } {
  const start = addDaysISO(mondayOf(projectStart), (index - 1) * 7);
  return { start, end: addDaysISO(start, 6) };
}
