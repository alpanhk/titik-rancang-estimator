// Helper murni alur cepat ambil volume Revit (R3). Tanpa JSX/storage global langsung —
// storage disuntikkan agar dapat diuji dan tidak menyimpan path/data proyek.
import { parseRupiah } from './money.ts'

export interface GrupQuick {
  id: string; category: string; name: string; typeName: string; level: string; zone: string
  material: string; method: string; unit: string; qty: number; count: number
  issues: string[]; suggestions: string[]; primary: boolean; linked: boolean
}

export interface PilihanGrup { dipilih: boolean; analysis: string; price: string; keys?: string[]; qtySubset?: number; countSubset?: number }
export type PetaPilihan = Record<string, PilihanGrup>

export interface FilterQuick { kategori: string; level: string; zona: string; tipe: string; material: string; teks: string }
export const FILTER_KOSONG: FilterQuick = { kategori: '', level: '', zona: '', tipe: '', material: '', teks: '' }

export interface PilihanDibangun { id: string; analysis: string; price: number; keys?: string[] }

const teks = (v: unknown): string => (v == null ? '' : String(v).trim())

/** Saring kelompok menurut kategori/level/zona/tipe/material dan teks bebas berbahasa pengguna. */
export function saringGrup(groups: GrupQuick[] | undefined | null, filter: FilterQuick): GrupQuick[] {
  const q = filter.teks.trim().toLowerCase()
  return (groups ?? []).filter((g) => {
    if (filter.kategori && g.category !== filter.kategori) return false
    if (filter.level && g.level !== filter.level) return false
    if (filter.zona && g.zone !== filter.zona) return false
    if (filter.tipe && g.typeName !== filter.tipe) return false
    if (filter.material && g.material !== filter.material) return false
    if (!q) return true
    const hay = [g.name, g.typeName, g.category, g.level, g.zone, g.material, g.method, ...(g.suggestions ?? [])].join(' ').toLowerCase()
    return hay.includes(q)
  })
}

/** Nilai unik terurut untuk opsi saringan. */
export function daftarNilaiGrup(groups: GrupQuick[] | undefined | null, kunci: 'category' | 'level' | 'zone' | 'typeName' | 'material'): string[] {
  return [...new Set((groups ?? []).map((g) => teks(g?.[kunci])).filter(Boolean))].sort()
}

/** Kelompok yang dipilih pengguna (linked tidak pernah ikut — sudah ada di RAB). */
export function pilihanAktif(groups: GrupQuick[] | undefined | null, peta: PetaPilihan): GrupQuick[] {
  return (groups ?? []).filter((g) => !!peta[g.id]?.dipilih && !g.linked)
}

/** Kuantitas efektif satu pilihan: subset memakai qty/count subset, kelompok penuh memakai qty grup. */
export function kuantitasPilihan(g: GrupQuick, p: PilihanGrup | undefined): { qty: number; count: number } {
  if (p && Array.isArray(p.keys) && p.keys.length && typeof p.qtySubset === 'number' && Number.isFinite(p.qtySubset)) {
    return { qty: p.qtySubset, count: typeof p.countSubset === 'number' && Number.isFinite(p.countSubset) ? p.countSubset : p.keys.length }
  }
  return { qty: g.qty || 0, count: g.count || 0 }
}

/** Pilihan dari jadwal (kelompok penuh): hanya grup tsb terpilih; pilihan lain dan kunci subset lama dibersihkan. */
export function terapkanPilihanJadwalLama(peta: PetaPilihan, groupIds: string[]): PetaPilihan {
  const next: PetaPilihan = {}
  for (const k of Object.keys(peta)) next[k] = { ...peta[k], dipilih: false, keys: undefined, qtySubset: undefined, countSubset: undefined }
  for (const id of groupIds) next[id] = { ...(peta[id] || {}), dipilih: true, analysis: '', price: '', keys: undefined, qtySubset: undefined, countSubset: undefined }
  return next
}

/** Pilihan subset dari jadwal: hanya grup subset terpilih (dengan keys+qty subset); grup lain dimatikan dan kunci lamanya dibersihkan. */
export function terapkanSubsetJadwal(peta: PetaPilihan, subset: { id: string; keys: string[]; qty?: number }[]): PetaPilihan {
  const next: PetaPilihan = {}
  for (const k of Object.keys(peta)) next[k] = { ...peta[k], dipilih: false, keys: undefined, qtySubset: undefined, countSubset: undefined }
  for (const s of subset) {
    next[s.id] = {
      ...(peta[s.id] || {}), dipilih: true,
      analysis: peta[s.id]?.analysis || '', price: peta[s.id]?.price ?? '',
      keys: [...s.keys],
      qtySubset: typeof s.qty === 'number' && Number.isFinite(s.qty) ? s.qty : undefined,
      countSubset: s.keys.length,
    }
  }
  return next
}

/** Susun choices untuk quick_preview; kumpulkan kesalahan harga sekaligus. Harga dibaca parser rupiah resmi (100.000 = 100000). */
export function bangunChoices(groups: GrupQuick[] | undefined | null, peta: PetaPilihan): { choices: PilihanDibangun[]; kesalahan: string[] } {
  const choices: PilihanDibangun[] = []
  const kesalahan: string[] = []
  for (const g of pilihanAktif(groups, peta)) {
    const p = peta[g.id]
    const analysis = teks(p.analysis)
    // Subset per kunci baris hanya disertakan bila pilihan UX memang subset
    // (keys terisi); tanpa keys backend mengambil kelompok penuh seperti lama.
    // keys:[] eksplisit (array kosong dari pilihan subset) DITOLAK di sini —
    // jangan pernah melebar diam-diam ke seluruh kelompok.
    let keys: string[] | undefined = undefined
    if (Array.isArray(p.keys)) {
      keys = [...new Set(p.keys.map((k) => teks(k)).filter(Boolean))]
      if (!keys.length) { kesalahan.push(`Pilihan subset ${g.name || g.id} tidak memiliki kunci valid.`); continue }
    }
    if (analysis) { choices.push({ id: g.id, analysis, price: 0, ...(keys ? { keys } : {}) }); continue }
    const mentah = teks(p.price)
    if (mentah === '') { choices.push({ id: g.id, analysis: '', price: 0, ...(keys ? { keys } : {}) }); continue } // draf: belum ada harga
    const harga = parseRupiah(mentah)
    if (harga === null) kesalahan.push(`Harga ${g.name || g.id} tidak valid.`)
    else choices.push({ id: g.id, analysis: '', price: harga, ...(keys ? { keys } : {}) })
  }
  return { choices, kesalahan }
}

export interface RingkasanPilihan {
  grup: number; elemen: number
  perUnit: { unit: string; qty: number; count: number }[]
  estimasiLangsung: number; draf: number; ahsp: number
}

/** Ringkasan pilihan: jumlah per satuan terpisah, estimasi harga langsung, hitungan draf/AHSP. */
export function ringkasPilihan(groups: GrupQuick[] | undefined | null, peta: PetaPilihan): RingkasanPilihan {
  const aktif = pilihanAktif(groups, peta)
  const perUnit = new Map<string, { unit: string; qty: number; count: number }>()
  let estimasiLangsung = 0, draf = 0, ahsp = 0
  for (const g of aktif) {
    const efektif = kuantitasPilihan(g, peta[g.id])
    const u = perUnit.get(g.unit) ?? { unit: g.unit, qty: 0, count: 0 }
    u.qty += efektif.qty; u.count += efektif.count; perUnit.set(g.unit, u)
    const p = peta[g.id]
    if (teks(p.analysis)) ahsp++
    else {
      const harga = parseRupiah(teks(p.price)) ?? 0
      if (harga > 0) estimasiLangsung += efektif.qty * harga
      else draf++
    }
  }
  return {
    grup: aktif.length,
    elemen: aktif.reduce((s, g) => s + kuantitasPilihan(g, peta[g.id]).count, 0),
    perUnit: [...perUnit.values()].sort((a, b) => a.unit.localeCompare(b.unit)),
    estimasiLangsung, draf, ahsp,
  }
}

/** Kelompok utama yang aman dipilih massal: primary, belum masuk RAB, tanpa isu apa pun (termasuk informasional). */
export function grupAmanUtama(g: GrupQuick): boolean {
  return !!g.primary && !g.linked && !(g.issues && g.issues.length > 0)
}

export const BATAS_PILIH_OTOMATIS = 25

/** Id kelompok yang otomatis terpilih hanya bila lingkup aman kecil (daftar utama sedikit). */
export function idPilihanOtomatis(groups: GrupQuick[] | undefined | null): string[] {
  const aman = (groups ?? []).filter(grupAmanUtama)
  return aman.length > 0 && aman.length <= BATAS_PILIH_OTOMATIS ? aman.map((g) => g.id) : []
}

/** Jumlah kelompok terpilih yang tidak sedang tampil (halaman/saringan lain) — wajib diperingatkan. */
export function jumlahTersembunyi(grupTampil: GrupQuick[] | undefined | null, groups: GrupQuick[] | undefined | null, peta: PetaPilihan): number {
  const tampil = new Set((grupTampil ?? []).map((g) => g.id))
  return pilihanAktif(groups, peta).filter((g) => !tampil.has(g.id)).length
}

/** Paginasi daftar untuk membatasi DOM. Halaman 1-based dan dijepit ke rentang valid. */
export function halamanGrup<T>(list: T[], halaman: number, perHalaman: number): { items: T[]; halaman: number; totalHalaman: number; awal: number; akhir: number } {
  const per = Math.max(1, perHalaman)
  const totalHalaman = Math.max(1, Math.ceil(list.length / per))
  const hal = Math.min(Math.max(1, halaman || 1), totalHalaman)
  const awal0 = (hal - 1) * per
  return {
    items: list.slice(awal0, awal0 + per), halaman: hal, totalHalaman,
    awal: list.length ? awal0 + 1 : 0, akhir: Math.min(list.length, awal0 + per),
  }
}

/** Label metode yang ramah pengguna dari kode metode server. */
export function labelMetode(method: string): string {
  const m = teks(method)
  const peta: Record<string, string> = {
    area: 'Luas', material_area: 'Luas lapisan/material', volume: 'Volume',
    length: 'Panjang', count: 'Jumlah', perimeter: 'Keliling',
  }
  if (peta[m]) return peta[m]
  const bersih = m.replace(/[_-]+/g, ' ').trim()
  return bersih ? bersih.charAt(0).toUpperCase() + bersih.slice(1) : 'Ukuran'
}

// --- Pratinjau: bandingkan dua hasil quick_preview yang identik ---

export interface ItemBaruPratinjau {
  code: string; name: string; unit: string; qty: number; analysis: string; price: number
  kunciSumber: string[]
}

export function itemBaruDari(baseP: any, state: any): ItemBaruPratinjau[] {
  const lama = new Set<string>(((baseP?.items ?? []) as any[]).map((i) => String(i?.id ?? '')))
  const items: any[] = state?.p?.items ?? []
  const hitung: any[] = state?.c?.items ?? []
  return items
    .map((i: any, k: number) => ({
      code: String(i?.code ?? ''), name: String(i?.name ?? ''), unit: String(i?.unit ?? ''),
      qty: Number(hitung[k]?.qty ?? 0), analysis: String(i?.analysis ?? ''), price: Number(i?.price ?? 0),
      kunciSumber: ((i?.readings ?? []) as any[]).map((r) => String(r?.key ?? '')).sort(),
      _id: String(i?.id ?? ''),
    }))
    .filter((i: any) => i._id && !lama.has(i._id))
    .sort((a: any, b: any) => a.code.localeCompare(b.code))
    .map(({ _id, ...rest }: any) => rest)
}

/** Dua pratinjau dianggap sama bila total dan item baru (kode, kuantitas, sumber) persis sama. */
export function pratinjauSama(baseP: any, a: any, b: any): boolean {
  if (!a || !b) return false
  const ringkas = (s: any) => JSON.stringify({ total: s?.c?.total ?? null, itemBaru: itemBaruDari(baseP, s) })
  return ringkas(a) === ringkas(b)
}

/** Hitung pekerjaan baru dari pratinjau yang belum lengkap harganya (draf harga langsung nol). */
export function jumlahBelumLengkap(itemBaru: ItemBaruPratinjau[]): number {
  return itemBaru.filter((i) => !i.analysis && !(i.price > 0)).length
}

// --- Memori pemetaan terkonfirmasi (lokal per proyek + tipe/satuan) ---

export interface MemoriPemetaan { [kunci: string]: { analysis: string; price: number } }
export const KUNCI_MEMORI_STORAGE = 'quick-mappings-v1'

export function kunciMemori(kodeProyek: string, grup: { category?: unknown; typeName?: unknown; unit?: unknown }): string {
  return `${teks(kodeProyek)}|${teks(grup.category)}|${teks(grup.typeName)}|${teks(grup.unit)}`
}

export function unitKompatibel(a: unknown, b: unknown): boolean {
  const n = (v: unknown) => teks(v).toLowerCase().replace('²', '2').replace('³', '3')
  return n(a) !== '' && n(a) === n(b)
}

export function storageMemori(): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

export function bacaMemori(storage: { getItem(k: string): string | null } | null): MemoriPemetaan {
  try {
    const mentah = storage?.getItem(KUNCI_MEMORI_STORAGE)
    if (!mentah) return {}
    const parsed = JSON.parse(mentah)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as MemoriPemetaan) : {}
  } catch { return {} }
}

/** Saran dari memori hanya bila kode AHSP masih ada dan satuannya cocok; selain itu null. */
export function saranMemori(
  memori: MemoriPemetaan, kodeProyek: string, grup: GrupQuick,
  analyses: { code?: unknown; unit?: unknown }[] | undefined | null,
): { analysis: string; price: number } | null {
  if (!teks(kodeProyek)) return null // tanpa kode proyek: tidak pernah menyarankan analisis/harga lintas proyek
  const e = memori[kunciMemori(kodeProyek, grup)]
  if (!e) return null
  if (!teks(e.analysis)) return Number(e.price) > 0 ? { analysis: '', price: Number(e.price) } : null // ingatan harga langsung
  const cocok = (analyses ?? []).some((a) => teks(a.code) === teks(e.analysis) && unitKompatibel(a.unit, grup.unit))
  return cocok ? { analysis: teks(e.analysis), price: Number(e.price) || 0 } : null
}

/** Simpan pilihan terkonfirmasi saja: kode analisis/harga per kunci proyek+tipe/satuan (tanpa path/data proyek). */
export function simpanMemori(
  storage: { getItem(k: string): string | null; setItem(k: string, v: string): void } | null,
  kodeProyek: string,
  daftar: { grup: GrupQuick; analysis: string; price: number }[],
): void {
  if (!storage || !daftar.length || !teks(kodeProyek)) return // tanpa kode proyek tidak ada yang disimpan
  try {
    const memori = bacaMemori(storage)
    for (const d of daftar) { if (!d?.grup) continue; memori[kunciMemori(kodeProyek, d.grup)] = { analysis: teks(d.analysis), price: Number(d.price) || 0 } }
    storage.setItem(KUNCI_MEMORI_STORAGE, JSON.stringify(memori))
  } catch { /* penyimpanan lokal tidak tersedia: tawarkan dari saran server saja */ }
}

// --- R4: padanan AHSP (proyek bila ada, selain itu katalog CK dari quick_groups) ---

export interface PadananAHSP { code: string; name: string; unit: string }

/** Sumber padanan efektif: AHSP proyek bila ada; selain itu katalog bawaan hasil.catalog. */
export function sumberPadanan(
  analysesProyek: { code?: unknown; name?: unknown; unit?: unknown }[] | undefined | null,
  catalog: { code?: unknown; name?: unknown; unit?: unknown }[] | undefined | null,
): PadananAHSP[] {
  const normal = (list: typeof analysesProyek) => ((list ?? []) as any[])
    .filter((a) => a && teks(a.code))
    .map((a) => ({ code: teks(a.code), name: teks(a.name), unit: teks(a.unit) }))
  const proyek = normal(analysesProyek)
  return proyek.length ? proyek : normal(catalog as typeof analysesProyek)
}

const kataPenting = (teksSumber: string): string[] => {
  const berhenti = new Set(['dan', 'yang', 'untuk', 'dengan', 'atau', 'pada', 'dari', 'adalah'])
  const seen = new Set<string>()
  const out: string[] = []
  for (const k of teksSumber.toLowerCase().split(/[^a-z0-9]+/).filter((k) => k.length >= 4 && !berhenti.has(k))) {
    if (!seen.has(k)) { seen.add(k); out.push(k) }
  }
  return out
}

/** Alasan hati-hati untuk kandidat: satuan sama dan kata nama yang sama dengan kelompok. */
export function alasanPadanan(grup: GrupQuick, padanan: PadananAHSP): string {
  const bagian = [`Satuan sama (${grup.unit})`]
  const kataGrup = new Set(kataPenting([grup.name, grup.typeName, grup.material, grup.category].join(' ')))
  const sama = kataPenting(padanan.name).filter((k) => kataGrup.has(k))
  if (sama.length) bagian.push(`kata sama: ${sama.slice(0, 3).join(', ')}`)
  return bagian.join('; ')
}

/** Maksimal 2 saran teratas dari server yang valid di sumber efektif dan bersatuan cocok. */
export function saranTeratas(
  grup: GrupQuick,
  sumber: PadananAHSP[],
): (PadananAHSP & { alasan: string })[] {
  const byCode = new Map(sumber.map((s) => [s.code, s]))
  const hasil: (PadananAHSP & { alasan: string })[] = []
  for (const kode of grup.suggestions ?? []) {
    const s = byCode.get(teks(kode))
    if (!s || !unitKompatibel(s.unit, grup.unit)) continue
    hasil.push({ ...s, alasan: alasanPadanan(grup, s) })
    if (hasil.length >= 2) break
  }
  return hasil
}

/** Cari padanan manual: multi kata pada kode+uraian, hanya satuan cocok, hasil dibatasi. */
export function cariPadanan(
  sumber: PadananAHSP[],
  unit: string,
  query: string,
  batas: number = 8,
): { items: PadananAHSP[]; total: number } {
  const kata = teks(query).toLowerCase().split(/\s+/).filter(Boolean)
  const cocok = (sumber ?? []).filter((s) => unitKompatibel(s.unit, unit) &&
    kata.every((k) => `${s.code} ${s.name}`.toLowerCase().includes(k)))
  return { items: cocok.slice(0, Math.max(1, batas)), total: cocok.length }
}
