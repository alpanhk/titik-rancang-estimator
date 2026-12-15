// Kesehatan harga murni untuk UI master dan proyek. Tidak mengubah data dan
// tidak mengasumsikan harga substitusi: temuan hanya ditandai apa adanya.
import { parseAngka } from './money.ts'

export type SumberDaya = { code?: unknown; name?: unknown; kind?: unknown; unit?: unknown; price?: unknown; source?: unknown }
export type Komponen = { code?: unknown; coef?: unknown; divisor?: unknown }
export type Analisis = { code?: unknown; name?: unknown; unit?: unknown; overhead?: unknown; components?: unknown }
export type ItemPekerjaan = { id?: unknown; code?: unknown; analysis?: unknown }

export type StatusAnalisis = 'lengkap' | 'parsial' | 'nol' | 'bermasalah'
export type JenisMasalahSumber = 'ganda' | 'nol' | 'negatif' | 'sumber-kosong' | 'tidak-valid' | 'kode-kosong'

export interface MasalahSumberDaya {
  code: string
  jenis: JenisMasalahSumber
  pesan: string
}

export interface KesehatanAnalisis {
  code: string
  nama: string
  status: StatusAnalisis
  jumlahKomponen: number
  komponenAktif: number
  komponenBerhargaPositif: number
  komponenHargaNol: number
  komponenKoefisienNol: number
  kodeHargaNol: string[]
  kodeHilang: string[]
  kodeGanda: string[]
  kodeNegatif: string[]
  kodeSumberKosong: string[]
  kodeKoefisienSalah: string[]
  tarifBermasalah: boolean
  pesan: string[]
}

export interface HasilKesehatanHarga {
  totalSumberDaya: number
  totalAnalisis: number
  byKodeSumberDaya: Map<string, SumberDaya>
  kodeSumberDayaGanda: string[]
  kodeAnalisisGanda: string[]
  masalahSumberDaya: MasalahSumberDaya[]
  masalahSumberDayaTerpakai: MasalahSumberDaya[]
  kesehatanAnalisis: KesehatanAnalisis[]
  byKodeAnalisis: Map<string, KesehatanAnalisis>
  total: {
    sumberDayaNol: number
    sumberDayaNegatif: number
    sumberDayaSumberKosong: number
    analisisLengkap: number
    analisisParsial: number
    analisisNol: number
    analisisBermasalah: number
    analisisTerdampakHargaNol: number
  }
}

const teks = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim())
const kunci = (v: unknown): string => teks(v).toLowerCase()
const unik = (arr: string[]): string[] => [...new Set(arr)]

function priceHealth(resources: SumberDaya[] | undefined | null, analyses: Analisis[] | undefined | null): HasilKesehatanHarga {
  const daftarSumber = resources ?? []
  const daftarAnalisis = analyses ?? []

  const grupSumber = new Map<string, SumberDaya[]>()
  for (const r of daftarSumber) {
    const k = kunci(r?.code)
    grupSumber.set(k, [...(grupSumber.get(k) ?? []), r])
  }
  const kodeSumberDayaGanda: string[] = []
  const byKodeSumberDaya = new Map<string, SumberDaya>()
  const masalahSumberDaya: MasalahSumberDaya[] = []
  let sumberDayaNol = 0, sumberDayaNegatif = 0, sumberDayaSumberKosong = 0

  for (const r of daftarSumber) {
    const kode = teks(r?.code) || '(tanpa kode)'
    if (!byKodeSumberDaya.has(kode)) byKodeSumberDaya.set(kode, r)
    if (!teks(r?.code)) masalahSumberDaya.push({ code: kode, jenis: 'kode-kosong', pesan: `${kode}: kode sumber daya kosong` })
    const harga = parseAngka(r?.price as string | number)
    if (harga === null) masalahSumberDaya.push({ code: kode, jenis: 'tidak-valid', pesan: `${kode}: harga tidak valid` })
    else if (harga < 0) { sumberDayaNegatif++; masalahSumberDaya.push({ code: kode, jenis: 'negatif', pesan: `${kode}: harga negatif (${harga})` }) }
    else if (harga === 0) { sumberDayaNol++; masalahSumberDaya.push({ code: kode, jenis: 'nol', pesan: `${kode}: harga nol — belum terverifikasi, bukan bukti gratis` }) }
    if (!teks(r?.source)) { sumberDayaSumberKosong++; masalahSumberDaya.push({ code: kode, jenis: 'sumber-kosong', pesan: `${kode}: sumber harga kosong` }) }
  }
  for (const [k, grup] of grupSumber) {
    if (k && grup.length > 1) {
      const kode = teks(grup[0]?.code)
      kodeSumberDayaGanda.push(kode)
      masalahSumberDaya.push({ code: kode, jenis: 'ganda', pesan: `${kode}: kode sumber daya ganda (${grup.length} baris)` })
    }
  }

  const grupAnalisis = new Map<string, number>()
  for (const a of daftarAnalisis) grupAnalisis.set(kunci(a?.code), (grupAnalisis.get(kunci(a?.code)) ?? 0) + 1)
  const kodeAnalisisGanda = daftarAnalisis
    .filter((a) => teks(a?.code) && (grupAnalisis.get(kunci(a?.code)) ?? 0) > 1)
    .map((a) => teks(a?.code))
    .filter((v, i, arr) => arr.indexOf(v) === i)

  const kodeTerpakai = new Set<string>()
  const kesehatanAnalisis: KesehatanAnalisis[] = daftarAnalisis.map((a) => {
    const kode = teks(a?.code) || '(tanpa kode)'
    const komponen = (Array.isArray(a?.components) ? a.components : []) as Komponen[]
    const kodeHargaNol: string[] = [], kodeHilang: string[] = [], kodeGanda: string[] = []
    const kodeNegatif: string[] = [], kodeSumberKosong: string[] = [], kodeKoefisienSalah: string[] = []
    let aktif = 0, berhargaPositif = 0, hargaNol = 0, koefisienNol = 0

    for (const c of komponen) {
      const kodeC = teks(c?.code)
      if (kodeC) kodeTerpakai.add(kodeC)
      const coef = parseAngka(c?.coef as string | number)
      const divisorMentah = c?.divisor === undefined || c?.divisor === null ? 1 : parseAngka(c.divisor as string | number)
      if (coef === null || coef < 0 || divisorMentah === null || divisorMentah < 0) {
        kodeKoefisienSalah.push(kodeC || '(tanpa kode)')
        continue
      }
      if (coef === 0) { koefisienNol++; continue }
      aktif++
      if (!kodeC) { kodeHilang.push('(tanpa kode)'); continue }
      const grup = grupSumber.get(kunci(kodeC)) ?? []
      if (grup.length === 0) { kodeHilang.push(kodeC); continue }
      if (grup.length > 1) { kodeGanda.push(kodeC); continue }
      const r = grup[0]
      const harga = parseAngka(r?.price as string | number)
      if (harga === null) { kodeKoefisienSalah.push(kodeC); continue }
      if (harga < 0) { kodeNegatif.push(kodeC); continue }
      if (!teks(r?.source)) kodeSumberKosong.push(kodeC)
      if (harga === 0) { hargaNol++; kodeHargaNol.push(kodeC) }
      else berhargaPositif++
    }

    const tarifMentah = a?.overhead === undefined || a?.overhead === null ? 0 : parseAngka(a.overhead as string | number)
    const tarifBermasalah = tarifMentah === null || tarifMentah < 0 || tarifMentah > 100
    const kodeGandaAnalisis = teks(a?.code) && (grupAnalisis.get(kunci(a?.code)) ?? 0) > 1
    const struktural = kodeHilang.length > 0 || kodeGanda.length > 0 || kodeNegatif.length > 0 ||
      kodeKoefisienSalah.length > 0 || tarifBermasalah || komponen.length === 0 || kodeGandaAnalisis

    const status: StatusAnalisis = struktural ? 'bermasalah'
      : berhargaPositif > 0 && hargaNol > 0 ? 'parsial'
      : hargaNol > 0 ? 'nol'
      : 'lengkap'

    const pesan: string[] = []
    if (komponen.length === 0) pesan.push(`${kode}: tidak ada komponen`)
    if (kodeGandaAnalisis) pesan.push(`${kode}: kode analisis ganda`)
    if (kodeHilang.length) pesan.push(`${kode}: komponen tidak ada di pustaka harga — ${unik(kodeHilang).join(', ')}`)
    if (kodeGanda.length) pesan.push(`${kode}: kode sumber daya ganda — ${unik(kodeGanda).join(', ')}`)
    if (kodeNegatif.length) pesan.push(`${kode}: harga sumber daya negatif — ${unik(kodeNegatif).join(', ')}`)
    if (kodeKoefisienSalah.length) pesan.push(`${kode}: koefisien/pembagi salah — ${unik(kodeKoefisienSalah).join(', ')}`)
    if (tarifBermasalah) pesan.push(`${kode}: tarif biaya umum+keuntungan di luar 0–100% (${teks(a?.overhead)})`)
    if (hargaNol > 0) pesan.push(`${kode}: ${hargaNol} komponen berkoefisien positif berharga nol — ${unik(kodeHargaNol).join(', ')}`)
    if (kodeSumberKosong.length) pesan.push(`${kode}: sumber harga kosong pada — ${unik(kodeSumberKosong).join(', ')}`)

    return {
      code: kode, nama: teks(a?.name), status, jumlahKomponen: komponen.length,
      komponenAktif: aktif, komponenBerhargaPositif: berhargaPositif, komponenHargaNol: hargaNol,
      komponenKoefisienNol: koefisienNol,
      kodeHargaNol: unik(kodeHargaNol), kodeHilang: unik(kodeHilang), kodeGanda: unik(kodeGanda),
      kodeNegatif: unik(kodeNegatif), kodeSumberKosong: unik(kodeSumberKosong),
      kodeKoefisienSalah: unik(kodeKoefisienSalah), tarifBermasalah, pesan,
    }
  })

  const byKodeAnalisis = new Map<string, KesehatanAnalisis>()
  for (const h of kesehatanAnalisis) if (!byKodeAnalisis.has(h.code)) byKodeAnalisis.set(h.code, h)

  const total = {
    sumberDayaNol, sumberDayaNegatif, sumberDayaSumberKosong,
    analisisLengkap: kesehatanAnalisis.filter((h) => h.status === 'lengkap').length,
    analisisParsial: kesehatanAnalisis.filter((h) => h.status === 'parsial').length,
    analisisNol: kesehatanAnalisis.filter((h) => h.status === 'nol').length,
    analisisBermasalah: kesehatanAnalisis.filter((h) => h.status === 'bermasalah').length,
    analisisTerdampakHargaNol: kesehatanAnalisis.filter((h) => h.komponenHargaNol > 0).length,
  }

  return {
    totalSumberDaya: daftarSumber.length, totalAnalisis: daftarAnalisis.length,
    byKodeSumberDaya, kodeSumberDayaGanda, kodeAnalisisGanda, masalahSumberDaya,
    masalahSumberDayaTerpakai: masalahSumberDaya.filter((m) => kodeTerpakai.has(m.code)),
    kesehatanAnalisis, byKodeAnalisis, total,
  }
}

export { priceHealth }

/** Pekerjaan yang memakai sumber daya tertentu lewat AHSP-nya (koefisien positif). */
export function pekerjaanTerdampakHarga(analyses: Analisis[] | undefined | null, items: ItemPekerjaan[] | undefined | null, kode: string) {
  const affected = new Set<string>()
  for (const a of analyses ?? []) {
    const komponen = (Array.isArray(a?.components) ? a.components : []) as Komponen[]
    if (komponen.some((c) => teks(c?.code) === kode && (parseAngka(c?.coef as string | number) ?? -1) > 0)) affected.add(teks(a?.code))
  }
  const pekerjaan = (items ?? []).filter((i) => affected.has(teks(i?.analysis)))
  return { kodeAnalisis: [...affected], jumlahPekerjaan: pekerjaan.length, kodePekerjaan: pekerjaan.map((i) => teks(i?.code)) }
}

/** Indeks stabil berdasarkan id (bukan indeks terfilter). -1 bila tidak ditemukan. */
export function cariIndeksById<T extends { id?: unknown }>(list: T[] | undefined | null, id: unknown): number {
  const target = teks(id)
  return target ? (list ?? []).findIndex((x) => teks(x?.id) === target) : -1
}

/** Indeks stabil berdasarkan kode analisis. -1 bila tidak ditemukan. */
export function cariIndeksByCode<T extends { code?: unknown }>(list: T[] | undefined | null, code: unknown): number {
  const target = teks(code)
  return target ? (list ?? []).findIndex((x) => teks(x?.code) === target) : -1
}

// --- R2: master aman untuk null/kosong/kunci undefined, edit RAB, dan cache filter ---

export type MasterLike = {
  id?: unknown; name?: unknown; province?: unknown; city?: unknown; year?: unknown
  period?: unknown; source?: unknown; url?: unknown; archived?: unknown; analyses?: unknown; prices?: unknown
}

/** Dua kunci undefined/kosong tidak pernah dianggap sama (akar crash Master R1). */
export function kunciMasterSama(a: unknown, b: unknown): boolean {
  const ka = teks(a), kb = teks(b)
  return ka !== '' && ka === kb
}

/** Master terpilih dari katalog; null bila katalog kosong/belum tiba. */
export function pilihMaster(list: MasterLike[] | undefined | null, idTerpilih: unknown): MasterLike | null {
  const arr = ((list ?? []) as (MasterLike | null | undefined)[]).filter((m) => !!m && typeof m === 'object')
  if (!arr.length) return null
  const id = teks(idTerpilih)
  return arr.find((m) => id && teks(m?.id) === id) ?? arr[0]
}

export function periodeMaster(m: MasterLike | undefined | null): string {
  return [teks(m?.period), teks(m?.year)].filter(Boolean).join(' ') || 'belum terverifikasi'
}

export function wilayahMaster(m: MasterLike | undefined | null): string {
  return [teks(m?.province), teks(m?.city)].filter(Boolean).join(' · ') || 'belum terverifikasi'
}

/** Tujuan Edit di RAB: pekerjaan berbatang selalu ke editor Pembesian, bukan editor umum. */
export function tujuanEditRab(item: { bars?: unknown } | undefined | null): 'pembesian' | 'pekerjaan' {
  return Array.isArray(item?.bars) && item.bars.length > 0 ? 'pembesian' : 'pekerjaan'
}

/**
 * Bars yang disimpan dari Editor. Mode umum mempertahankan bars draf apa adanya
 * (hanya properti tampilan segmentText dibuang) — tidak pernah menjadi [].
 * Mode pembesian memakai hasil konversi editor BBS. Mode AHSP tidak menyentuh items.
 */
export function barsUntukSimpan(
  mode: 'umum' | 'pembesian' | 'ahsp',
  drafBars: Record<string, unknown>[] | undefined | null,
  barsPembesian: Record<string, unknown>[] | undefined | null,
): Record<string, unknown>[] | undefined {
  if (mode === 'ahsp') return undefined
  if (mode === 'pembesian') return barsPembesian ?? []
  return (drafBars ?? []).map(({ segmentText, ...b }) => b)
}

export interface FilterRab {
  search: string; group: string; tab: number; used: boolean
  masalah: string; hanyaMasalah: boolean; itemId: string; gulir: number
}

/** Kunci proyek stabil untuk cache filter RAB (tanpa revisi, agar pulih sesudah simpan). */
export function kunciProyekFilter(p: { code?: unknown; name?: unknown; address?: unknown } | undefined | null): string {
  return `${teks(p?.code)}|${teks(p?.name)}|${teks(p?.address)}`
}

/** Cache filter RAB dalam memori (bertahan selama sesi, tidak bocor lintas proyek). */
export function buatCacheFilterRab() {
  const map = new Map<string, FilterRab>()
  return {
    simpan(kunci: string, entry: FilterRab) { if (kunci) map.set(kunci, { ...entry }) },
    pulihkan(kunci: string): FilterRab | null {
      const e = kunci ? map.get(kunci) : undefined
      return e ? { ...e } : null
    },
    get ukuran() { return map.size },
  }
}

export const cacheFilterRab = buatCacheFilterRab()
