// Uang dan angka pengukuran dipisahkan: titik pada uang adalah pemisah ribuan
// Indonesia, titik/koma pada angka pengukuran adalah pemisah desimal.

const pinggir = (s: string) => s.replace(/^[ \u00A0]+/, '').replace(/[ \u00A0]+$/, '')
const BATAS_AMAN = Number.MAX_SAFE_INTEGER

/**
 * Baca teks uang Indonesia secara ketat. Terima: 140000, 140.000, Rp140.000,
 * "Rp 140.000" (spasi biasa/tak terputus di sekitar Rp), 1.234.567,89, 140000,50.
 * Desimal hanya koma dengan 1-2 digit sen. Tolak selain itu (termasuk minus,
 * "1,234", "140.00", "140,000.50") — tidak menghilangkan karakter sembarang.
 */
export function parseRupiah(raw: string): number | null {
  if (typeof raw !== 'string') return null
  let s = pinggir(raw)
  const prefiks = /^rp(?:[ \u00A0]+)?/i.exec(s)
  if (prefiks) s = pinggir(s.slice(prefiks[0].length))
  if (!s) return null
  const berkelompok = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(s)
  const polos = berkelompok ? null : /^(\d+)(?:,(\d{1,2}))?$/.exec(s)
  const cocok = berkelompok ?? polos
  if (!cocok) return null
  const bulat = cocok[1].replace(/\./g, '')
  const pecahan = cocok[2] ?? ''
  const nilai = Number(bulat + (pecahan ? '.' + pecahan : ''))
  return Number.isFinite(nilai) && nilai <= BATAS_AMAN ? nilai : null
}

/** Format rupiah Indonesia: 140000 -> "Rp140.000", -0 -> "Rp0", NaN -> "—". */
export function formatRupiah(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const sen = Math.round(value * 100)
  if (sen === 0) return 'Rp0'
  const terformat = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    .format(Math.abs(sen) / 100)
  return (sen < 0 ? '-Rp' : 'Rp') + terformat
}

/** Selisih bertanda: +Rp75.000 / -Rp75.000 / Rp0. */
export function formatSelisihRupiah(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const sen = Math.round(value * 100)
  if (sen === 0) return 'Rp0'
  return (sen > 0 ? '+' : '') + formatRupiah(value)
}

/**
 * Angka pengukuran/persentase/koefisien: 0,125 dan 0.125 sama-sama 0.125,
 * 1,25 berarti 1.25. Titik tidak pernah menjadi pemisah ribuan di sini.
 * Nilai JSON bertipe number dikembalikan apa adanya (tanpa konversi ganda).
 */
export function parseAngka(raw: string | number): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string') return null
  const s = pinggir(raw)
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s)) return null
  const nilai = Number(s.replace(',', '.'))
  return Number.isFinite(nilai) && Math.abs(nilai) <= BATAS_AMAN ? nilai : null
}

/**
 * Nilai uang dari isian yang dimulai sebagai number JSON, dibedakan dari teks
 * yang benar-benar diketik pengguna (R2):
 * - number JSON (belum pernah diketik) dikembalikan apa adanya;
 * - `diubah=false` (field dibuka, hanya field lain yang berubah): nilai asli
 *   dipertahankan persis, mis. 140.123 dan 1.001 tetap desimal utuh — teks
 *   tampilannya tidak boleh ditafsir ulang sebagai pemisah ribuan;
 * - `diubah=true` (pengguna mengetik): teks dibaca sebagai rupiah Indonesia
 *   yang ketat, mis. ketikan baru 140.000 berarti 140000.
 */
export function nilaiUangIsian(raw: string | number, asli?: number, diubah: boolean = true): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string') return null
  if (!diubah) return asli !== undefined && Number.isFinite(asli) ? asli : parseRupiah(raw)
  return parseRupiah(raw)
}

/** Gerbang simpan harga bersama antara modal dan commit (sumber tunggal). */
export function siapSimpanHarga(keadaan: {
  harga: number | null
  sumber: string
  terkunci: boolean
  pratinjauSiap: boolean
}): boolean {
  return keadaan.pratinjauSiap && keadaan.harga !== null && Number.isFinite(keadaan.harga) &&
    keadaan.harga >= 0 && keadaan.sumber.trim() !== '' && !keadaan.terkunci
}
