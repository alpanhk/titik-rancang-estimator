// Tinjauan biaya murni untuk Ringkasan proyek dan dialog ekspor (R7).
// Angka uang selalu dari mesin Rust lewat state c (direct/total/items);
// modul ini hanya mengelompokkan amount Rust per jalur harga, tidak
// menghitung ulang HSP dari harga langsung/koefisien AHSP. Satu lintasan
// O(n); contoh wajib dibatasi MAKS_CONTOH_WAJIB agar proyek besar ringan.
import { hasNonppn } from './WbsModel.ts'

export const MAKS_CONTOH_WAJIB = 6

export interface TinjauanTujuan {
  halaman: number
  route: Record<string, unknown>
  label: string
}

export interface PekerjaanWajib {
  id: string
  code: string
  name: string
  alasan: string[]
  tujuan: TinjauanTujuan
}

export interface TinjauanBiaya {
  dataMesinTersedia: boolean
  direct: number | null
  total: number | null
  selisihTotalDirect: number | null
  profil: { overhead: number; profit: number; tax: number; smkk: number; rounding: number; roundDown: boolean }
  jumlahPekerjaan: number
  jumlahLangsung: number
  jumlahAhsp: number
  jumlahAhspTidakDitemukan: number
  subtotalLangsung: number
  subtotalAhsp: number
  subtotalAhspTidakDitemukan: number
  jumlahDiLuarDasarPajak: number
  nilaiDiLuarDasarPajak: number
  jumlahPekerjaanWajib: number
  jumlahMasalahMesin: number
  jumlahPeringatan: number
  perJenis: {
    hargaLangsungNol: number
    sumberLangsungKosong: number
    ahspTidakDitemukan: number
    ahspHargaNol: number
    volumeTidakValid: number
    dataMesinBelumTersedia: number
  }
  contohWajib: PekerjaanWajib[]
  status: 'kosong' | 'draf-belum-lengkap' | 'bersih-ditinjau' | 'data-mesin-belum-tersedia'
  labelStatus: string
  dapatDinyatakanFinal: boolean
  tkdn: { mode: string; status: string; pesan: string }
}

const angka = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined
const teks = (v: unknown): string => (typeof v === 'string' ? v : '')

export function summarizeCostReview(p: any, c: any): TinjauanBiaya {
  const items: any[] = Array.isArray(p?.items) ? p.items : []
  const kodeAhsp = new Set<string>()
  for (const a of Array.isArray(p?.analyses) ? p.analyses : []) {
    if (typeof a?.code === 'string' && a.code !== '') kodeAhsp.add(a.code)
  }
  const centries: any[] | null = Array.isArray(c?.items) ? c.items : null
  const direct = angka(c?.direct) ?? null
  const total = angka(c?.total) ?? null
  const dataMesinTersedia = direct !== null && total !== null

  let jumlahLangsung = 0
  let jumlahAhsp = 0
  let jumlahAhspTidakDitemukan = 0
  let subtotalLangsung = 0
  let subtotalAhsp = 0
  let subtotalAhspTidakDitemukan = 0
  let jumlahDiLuarDasarPajak = 0
  let nilaiDiLuarDasarPajak = 0
  let jumlahPekerjaanWajib = 0
  const perJenis = {
    hargaLangsungNol: 0,
    sumberLangsungKosong: 0,
    ahspTidakDitemukan: 0,
    ahspHargaNol: 0,
    volumeTidakValid: 0,
    dataMesinBelumTersedia: 0,
  }
  const contohWajib: PekerjaanWajib[] = []

  for (let k = 0; k < items.length; k++) {
    const item = items[k] ?? {}
    const analysis = teks(item?.analysis)
    const jalur = analysis === '' ? 'langsung' : kodeAhsp.has(analysis) ? 'ahsp' : 'ahsp-hilang'
    const entri = centries?.[k]
    const punyaEntri = entri !== null && typeof entri === 'object'
    const qty = punyaEntri ? angka(entri?.qty) : undefined
    const hsp = punyaEntri ? angka(entri?.hsp) : undefined
    const amount = (punyaEntri ? angka(entri?.amount) : undefined) ?? 0

    if (jalur === 'langsung') { jumlahLangsung++; subtotalLangsung += amount }
    else if (jalur === 'ahsp') { jumlahAhsp++; subtotalAhsp += amount }
    else { jumlahAhspTidakDitemukan++; subtotalAhspTidakDitemukan += amount }

    if (hasNonppn(teks(item?.source))) {
      jumlahDiLuarDasarPajak++
      nilaiDiLuarDasarPajak += amount
    }

    const alasan: string[] = []
    let volumeTidakValid = false
    if (!punyaEntri) {
      perJenis.dataMesinBelumTersedia++
      alasan.push('Data mesin belum tersedia untuk pekerjaan ini — muat ulang proyek')
    } else {
      if (qty === undefined || !(qty > 0)) {
        volumeTidakValid = true
        perJenis.volumeTidakValid++
        alasan.push('Volume nol atau tidak valid — lengkapi volume di Volume & pemetaan')
      }
      if (jalur === 'langsung') {
        if (hsp === undefined || !(hsp > 0)) {
          perJenis.hargaLangsungNol++
          alasan.push('Harga langsung nol atau tidak valid — lengkapi harga satuan dan sumber di RAB')
        }
        if (!teks(item?.source).trim()) {
          perJenis.sumberLangsungKosong++
          alasan.push('Sumber harga langsung kosong — isi sumber harga di RAB')
        }
      } else if (jalur === 'ahsp-hilang') {
        perJenis.ahspTidakDitemukan++
        alasan.push(`AHSP ${analysis} tidak ditemukan — hubungkan ke AHSP di Harga & AHSP`)
      } else if (hsp === undefined || !(hsp > 0)) {
        perJenis.ahspHargaNol++
        alasan.push(`AHSP ${analysis} berharga nol — telusuri koefisien/HSD dan sumber di Harga & AHSP`)
      }
    }

    if (!alasan.length) continue
    jumlahPekerjaanWajib++
    if (contohWajib.length >= MAKS_CONTOH_WAJIB) continue
    const id = teks(item?.id)
    const tujuan: TinjauanTujuan = !punyaEntri
      ? { halaman: 3, route: { itemId: id }, label: 'RAB — buka pekerjaan' }
      : volumeTidakValid
        ? { halaman: 1, route: { itemId: id }, label: 'Volume & pemetaan' }
        : jalur !== 'langsung'
          ? { halaman: 2, route: { tab: 1, search: analysis }, label: 'Harga & AHSP' }
          : { halaman: 3, route: { itemId: id }, label: 'RAB — edit pekerjaan' }
    contohWajib.push({
      id,
      code: teks(item?.code) || '(tanpa kode)',
      name: teks(item?.name),
      alasan,
      tujuan,
    })
  }

  const jumlahMasalahMesin = Array.isArray(c?.issues) ? c.issues.filter((v: unknown) => typeof v === 'string' && v.trim()).length : 0
  const jumlahPeringatan = Array.isArray(p?.warnings) ? p.warnings.filter((v: unknown) => typeof v === 'string' && v.trim()).length : 0

  const status: TinjauanBiaya['status'] = !dataMesinTersedia
    ? 'data-mesin-belum-tersedia'
    : items.length === 0
      ? 'kosong'
      : jumlahPekerjaanWajib > 0 || jumlahMasalahMesin > 0 || jumlahPeringatan > 0
        ? 'draf-belum-lengkap'
        : 'bersih-ditinjau'
  const labelStatus =
    status === 'data-mesin-belum-tersedia'
      ? 'Data mesin biaya belum tersedia — status tidak dapat dinyatakan bersih'
      : status === 'kosong'
        ? 'Belum ada pekerjaan — belum ada evaluasi biaya'
        : status === 'draf-belum-lengkap'
          ? 'DRAF — belum lengkap, bukan penawaran final'
          : 'Bersih dari pemeriksaan mesin — tetap bukan penawaran final tanpa peninjauan'

  return {
    dataMesinTersedia,
    direct,
    total,
    selisihTotalDirect: direct !== null && total !== null ? total - direct : null,
    profil: {
      overhead: angka(p?.overhead) ?? 0,
      profit: angka(p?.profit) ?? 0,
      tax: angka(p?.tax) ?? 0,
      smkk: angka(p?.smkk) ?? 0,
      rounding: angka(p?.rounding) ?? 0,
      roundDown: p?.round_down === true,
    },
    jumlahPekerjaan: items.length,
    jumlahLangsung,
    jumlahAhsp,
    jumlahAhspTidakDitemukan,
    subtotalLangsung,
    subtotalAhsp,
    subtotalAhspTidakDitemukan,
    jumlahDiLuarDasarPajak,
    nilaiDiLuarDasarPajak,
    jumlahPekerjaanWajib,
    jumlahMasalahMesin,
    jumlahPeringatan,
    perJenis,
    contohWajib,
    status,
    labelStatus,
    // Tinjauan layar ini tidak pernah menyatakan final, termasuk saat bersih.
    dapatDinyatakanFinal: false,
    tkdn: {
      mode: 'manual',
      status: 'belum diverifikasi',
      pesan: 'TKDN diisi manual pada lembar ekspor; kosong bukan nol dan status tetap belum diverifikasi.',
    },
  }
}
