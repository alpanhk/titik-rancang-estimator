// R11 Rules: logika murni panel "Aturan ukur" (OBQ-18–26, 30).
// Tanpa JSX dan tanpa storage global langsung — storage disuntikkan agar
// dapat diuji. Aturan hanya MEMILIH kelompok nyata dari quick_groups:
// metode/satuan bukan karangan, melainkan pasangan yang benar-benar ada
// pada kelompok; harga hanya dirujuk lewat kode AHSP aktif atau diisi
// ulang tiap pemakaian. Tak ada kuantitas/harga lama yang disimpan preset.
import { parseRupiah } from './money.ts'
import { daftarNilaiGrup, kuantitasPilihan, unitKompatibel, type GrupQuick, type PetaPilihan } from './quickState.ts'

export interface KriteriaAturan { kategori: string; tipe: string; level: string; metode: string; satuan: string }
export const KRITERIA_KOSONG: KriteriaAturan = { kategori: '', tipe: '', level: '', metode: '', satuan: '' }

export type JenisHargaAturan = 'ahsp' | 'langsung' | 'draf'
export interface PilihanAturan { id: string; analysis: string; price: string }

export interface PresetAturan {
  nama: string; proyek: string; kriteria: KriteriaAturan; kodeAhsp: string; wbsTujuan: string
}

const teks = (v: unknown): string => (v == null ? '' : String(v).trim())

/** Opsi kriteria dari data nyata: nilai unik terurut + pasangan metode/satuan yang ada. */
export function opsiKriteria(groups: GrupQuick[] | undefined | null): {
  kategori: string[]; tipe: string[]; level: string[]; metode: { method: string; unit: string }[]
} {
  const seen = new Map<string, { method: string; unit: string }>()
  for (const g of groups ?? []) {
    const m = teks((g as any)?.method), u = teks((g as any)?.unit)
    if (m) seen.set(`${m}|${u}`, { method: m, unit: u })
  }
  return {
    kategori: daftarNilaiGrup(groups, 'category'),
    tipe: daftarNilaiGrup(groups, 'typeName'),
    level: daftarNilaiGrup(groups, 'level'),
    metode: [...seen.values()].sort((a, b) => a.method.localeCompare(b.method) || a.unit.localeCompare(b.unit)),
  }
}

export interface KelompokCocokAturan {
  id: string; nama: string; kategori: string; tipe: string; level: string
  metode: string; satuan: string; qty: number; count: number
  alternatif: boolean; issues: string[]; subset: boolean
  wbsBackend: string; wbsTujuan: string; selisihWbs: boolean
}

export interface PratinjauAturan {
  cocok: KelompokCocokAturan[]
  ditolak: { nama: string; alasan: string }[]
  tidakCocokKriteria: number
  perUnit: { unit: string; qty: number; count: number; grup: number }[]
  kesalahan: string[]
}

/**
 * Nilai aturan terhadap kelompok nyata + peta pilihan kini.
 * Kelompok yang lolos kriteria tetapi gagal guard dimasukkan ke `ditolak`
 * dengan alasan eksplisit (tertaut, subset kosong, kuantitas tak valid,
 * satuan tak cocok, AHSP tak ada/tak cocok) — tidak pernah ditebak/dilebarkan.
 */
export function nilaiAturan(
  groups: GrupQuick[] | undefined | null,
  peta: PetaPilihan,
  kriteria: KriteriaAturan,
  harga: { jenis: JenisHargaAturan; kodeAhsp: string; hargaLangsung: string; sumberAHSP: { code?: unknown; unit?: unknown }[]; wbsTujuan: string },
): PratinjauAturan {
  const kesalahan: string[] = []
  let ahsp: { code?: unknown; unit?: unknown } | undefined
  if (harga.jenis === 'ahsp') {
    if (!teks(harga.kodeAhsp)) kesalahan.push('Kode AHSP belum dipilih.')
    else {
      ahsp = (harga.sumberAHSP ?? []).find((a) => teks(a?.code) === teks(harga.kodeAhsp))
      if (!ahsp) kesalahan.push(`AHSP ${teks(harga.kodeAhsp)} tidak ditemukan pada sumber harga aktif.`)
    }
  } else if (harga.jenis === 'langsung') {
    const mentah = teks(harga.hargaLangsung)
    if (!mentah) kesalahan.push('Harga langsung belum diisi — isi harga baru atau pilih Draf tanpa harga.')
    else {
      const nilai = parseRupiah(mentah)
      if (nilai === null || !(nilai > 0)) kesalahan.push('Harga langsung tidak valid. Gunakan format 100.000 atau 100000,50.')
    }
  }

  const cocok: KelompokCocokAturan[] = [], ditolak: PratinjauAturan['ditolak'] = []
  let tidakCocokKriteria = 0
  for (const g of groups ?? []) {
    if (!g?.id) { ditolak.push({ nama: teks((g as any)?.name) || '(kelompok tanpa nama)', alasan: 'Kelompok tanpa ID — tidak dapat diterapkan.' }); continue }
    if (kriteria.kategori && g.category !== kriteria.kategori) { tidakCocokKriteria++; continue }
    if (kriteria.tipe && g.typeName !== kriteria.tipe) { tidakCocokKriteria++; continue }
    if (kriteria.level && g.level !== kriteria.level) { tidakCococKriteria++; continue }
    if (kriteria.metode && g.method !== kriteria.metode) { tidakCocokKriteria++; continue }
    if (kriteria.satuan && !unitKompatibel(g.unit, kriteria.satuan)) { tidakCocokKriteria++; continue }

    const nama = teks(g.name) || g.id
    if (g.linked) { ditolak.push({ nama, alasan: 'Sudah tertaut di RAB.' }); continue }
    const p = peta?.[g.id]
    const subset = Array.isArray(p?.keys) && p.keys.length > 0
    if (Array.isArray(p?.keys) && p.keys.length === 0) { ditolak.push({ nama, alasan: 'Subset per elemen kosong — perbaiki pilihan di daftar dahulu.' }); continue }
    const efektif = kuantitasPilihan(g, p)
    if (!Number.isFinite(efektif.qty) || efektif.qty <= 0 || !Number.isFinite(efektif.count) || efektif.count < 0) {
      ditolak.push({ nama, alasan: 'Kuantitas kosong/tidak valid — tidak ditebak.' }); continue
    }
    if (harga.jenis === 'ahsp' && ahsp) {
      if (!unitKompatibel(ahsp.unit, g.unit)) {
        ditolak.push({ nama, alasan: `Satuan AHSP ${teks(harga.kodeAhsp)} (${teks(ahsp.unit) || '—'}) tidak cocok dengan satuan kelompok (${teks(g.unit) || '—'}).` }); continue
      }
    }
    const wbsTujuan = teks(harga.wbsTujuan)
    cocok.push({
      id: g.id, nama, kategori: teks(g.category), tipe: teks(g.typeName), level: teks(g.level),
      metode: teks(g.method), satuan: teks(g.unit), qty: efektif.qty, count: efektif.count,
      alternatif: !g.primary, issues: [...(g.issues ?? [])], subset,
      wbsBackend: teks(g.category), wbsTujuan, selisihWbs: !!wbsTujuan && wbsTujuan !== teks(g.category),
    })
  }

  const perUnit = new Map<string, PratinjauAturan['perUnit'][number]>()
  for (const c of cocok) {
    const u = perUnit.get(c.satuan) ?? { unit: c.satuan, qty: 0, count: 0, grup: 0 }
    u.qty += c.qty; u.count += c.count; u.grup++; perUnit.set(c.satuan, u)
  }
  return { cocok, ditolak, tidakCocokKriteria, perUnit: [...perUnit.values()].sort((a, b) => a.unit.localeCompare(b.unit)), kesalahan }
}

/** Pilihan hasil aturan digabung ke peta: kunci subset lama WAJIB dipertahankan. */
export function gabungPilihanAturan(peta: PetaPilihan, pilihan: PilihanAturan[]): PetaPilihan {
  const next: PetaPilihan = { ...(peta ?? {}) }
  for (const c of pilihan ?? []) {
    if (!c || !teks(c.id)) continue
    const lama = next[c.id] ?? { dipilih: false, analysis: '', price: '' }
    next[c.id] = { ...lama, dipilih: true, analysis: teks(c.analysis), price: teks(c.price) }
  }
  return next
}

export function ringkasanKriteria(k: KriteriaAturan): string {
  const bagian = [
    k.kategori && `Kategori ${k.kategori}`, k.tipe && `Tipe ${k.tipe}`, k.level && `Level ${k.level}`,
    k.metode && `Metode ${k.metode}${k.satuan ? ` (${k.satuan})` : ''}`,
  ].filter(Boolean)
  return bagian.length ? bagian.join(' · ') : 'Tanpa kriteria (semua kelompok nyata)'
}

// --- Preset per proyek: hanya kriteria non-sensitif. Kuantitas, harga,
// kunci baris, dan ID kelompok DITOLAK oleh validator (bukan dibuang diam-diam).

export const KUNCI_PRESET_STORAGE = 'rule-desk-presets-v1'
const FIELD_PRESET = new Set(['nama', 'proyek', 'kriteria', 'kodeAhsp', 'wbsTujuan'])
const DAFTAR_KRITERIA: (keyof KriteriaAturan)[] = ['kategori', 'tipe', 'level', 'metode', 'satuan']
const FIELD_KRITERIA = new Set<string>(DAFTAR_KRITERIA)

function teksKetat(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t.length <= maks ? t : null
}

export function validasiPreset(x: unknown): PresetAturan | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const kunci = Object.keys(x as object)
  if (kunci.some((k) => !FIELD_PRESET.has(k))) return null // qty/price/keys/id → tolak mentah
  const o = x as Record<string, unknown>
  const nama = teksKetat(o.nama, 80), proyek = teksKetat(o.proyek, 80)
  if (!nama || !proyek) return null
  if (!o.kriteria || typeof o.kriteria !== 'object' || Array.isArray(o.kriteria)) return null
  const ko = o.kriteria as Record<string, unknown>
  if (Object.keys(ko).some((k) => !FIELD_KRITERIA.has(k))) return null
  const kriteria: KriteriaAturan = { kategori: '', tipe: '', level: '', metode: '', satuan: '' }
  for (const k of DAFTAR_KRITERIA) {
    if (ko[k] === undefined) continue
    const v = teksKetat(ko[k], 120)
    if (v === null) return null
    kriteria[k] = v
  }
  const kodeAhsp = o.kodeAhsp === undefined ? '' : teksKetat(o.kodeAhsp, 80)
  const wbsTujuan = o.wbsTujuan === undefined ? '' : teksKetat(o.wbsTujuan, 160)
  if (kodeAhsp === null || wbsTujuan === null) return null
  return { nama, proyek, kriteria, kodeAhsp, wbsTujuan }
}

export function storagePreset(): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

function bacaSemua(storage: { getItem(k: string): string | null } | null): PresetAturan[] {
  try {
    const mentah = storage?.getItem(KUNCI_PRESET_STORAGE)
    if (!mentah) return []
    const parsed = JSON.parse(mentah)
    if (!Array.isArray(parsed)) return []
    return parsed.map(validasiPreset).filter((p): p is PresetAturan => !!p)
  } catch { return [] }
}

/** Preset hanya untuk proyek yang sama — tak pernah dipanggil lintas proyek. */
export function bacaPreset(storage: { getItem(k: string): string | null } | null, kodeProyek: string): PresetAturan[] {
  const kode = teks(kodeProyek)
  if (!storage || !kode) return []
  return bacaSemua(storage).filter((p) => p.proyek === kode)
}

/** Simpan preset (maks. 50 per proyek). Harga langsung TIDAK ikut disimpan oleh pemanggil. */
export function simpanPreset(storage: { getItem(k: string): string | null; setItem(k: string, v: string): void } | null, preset: unknown): boolean {
  const v = validasiPreset(preset)
  if (!storage || !v) return false
  try {
    const semua = bacaSemua(storage)
    const samaProyek = semua.filter((p) => p.proyek === v.proyek)
    const ada = samaProyek.some((p) => p.nama === v.nama)
    if (!ada && samaProyek.length >= 50) return false
    const berikut = [...semua.filter((p) => !(p.proyek === v.proyek && p.nama === v.nama)), v]
    storage.setItem(KUNCI_PRESET_STORAGE, JSON.stringify(berikut))
    return true
  } catch { return false }
}

export function hapusPreset(storage: { getItem(k: string): string | null; setItem(k: string, v: string): void } | null, kodeProyek: string, nama: string): boolean {
  if (!storage || !teks(kodeProyek) || !teks(nama)) return false
  try {
    const berikut = bacaSemua(storage).filter((p) => !(p.proyek === teks(kodeProyek) && p.nama === teks(nama)))
    storage.setItem(KUNCI_PRESET_STORAGE, JSON.stringify(berikut))
    return true
  } catch { return false }
}
