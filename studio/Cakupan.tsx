import React, { useId, useMemo, useState } from 'react'
import { formatRupiah } from './money'
import { hasNonppn } from './WbsModel'
import './Cakupan.css'

// Tinjauan asal biaya ala OBQ-34 (%BIM): porsi biaya baris berhubungan BIM
// dari biaya langsung sebelum pajak. Klasifikasi hanya dari bukti eksplisit
// pada item (bacaan/rincian/BBS/koreksi/penanda impor); campuran, stale,
// atau tanpa bukti tidak pernah diklaim sebagai BIM. Persentase utama
// adalah batas bawah terverifikasi — bukan progres dan bukan cakupan objek.

export type SumberBiaya = 'bim' | 'manual' | 'impor' | 'campuran'

export interface KlasifikasiItem {
  bucket: SumberBiaya
  label: string
  bacaan: number
  rincian: number
  bars: number
  stale: number
  pendingBaca: number
  koreksi: boolean
  buktiImpor: string
}

export interface RingkasanBucket {
  amount: number
  count: number
  validCount: number
}

export interface RingkasanCakupan {
  totalItem: number
  penyebut: number
  pembilangTerverifikasi: number
  persenTerverifikasi: number | null
  alasanPersen: string[]
  perBucket: Record<SumberBiaya, RingkasanBucket>
  itemTanpaJumlah: number
  hargaLangsung: { amount: number; count: number; tanpaJumlah: number }
  nonppn: { amount: number; count: number }
  sublabel: { bucket: SumberBiaya; label: string; count: number }[]
}

const arr = (v: any): any[] => (Array.isArray(v) ? v : [])
const finite = (v: any): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const teks = (v: any): string => (v == null ? '' : String(v))

/** Nilai bacaan cermin Rust `Reading::value` (choice=2 memakai dimensi). */
export function nilaiBaca(r: any): number | null {
  const q = finite(r?.qty)
  if (r?.choice === 2 && Array.isArray(r?.dimensions)) {
    const pos = (r.dimensions as any[]).map(finite).filter((v) => v !== null && v > 0) as number[]
    return pos.reduce((a, b) => a * b, 1)
  }
  return q
}

function pendingBaca(r: any): boolean {
  const q = finite(r?.qty)
  if (!Array.isArray(r?.dimensions) || q === null) return false
  const pos = (r.dimensions as any[]).map(finite).filter((v) => v !== null && v > 0) as number[]
  const calc = pos.reduce((a, b) => a * b, 1)
  // Basis toleransi = calculated (produk dimensi positif), cermin Rust
  // measure.rs Reading::conflict: |calc - qty| > 1e-6 * max(|calc|, 1).
  const conflict = Math.abs(calc - q) > 1e-6 * Math.max(Math.abs(calc), 1)
  return conflict && r?.choice !== 1 && r?.choice !== 2
}

/** Bukti impor eksplisit saja: flag, penanda AHSP pada sumber (impor Lampung), atau rantai sel. */
export function buktiImpor(item: any): string {
  if (item?.imported === true) return 'flag imported pada item'
  const sk = teks(item?.sourceKind ?? item?.source_kind).trim().toLowerCase()
  if (sk === 'impor' || sk === 'import') return 'sourceKind impor pada item'
  const sumber = [teks(item?.source), ...arr(item?.details).map((d: any) => teks(d?.note))].join(' ')
  if (/(?:^|\s)AHSP\s/.test(sumber)) return 'penanda AHSP pada sumber'
  if (/!\s*[A-Z]+\d+\s*→/.test(sumber)) return 'rantai referensi sel impor pada sumber'
  return ''
}

export function klasifikasiSumber(item: any): KlasifikasiItem {
  const readings = arr(item?.readings)
  const details = arr(item?.details)
  const bars = arr(item?.bars)
  const stale = readings.filter((r: any) => r?.stale === true).length
  const pending = readings.filter(pendingBaca).length
  const koreksi = item?.override_qty != null
  const impor = buktiImpor(item)
  const dasar: KlasifikasiItem = {
    bucket: 'campuran', label: '', bacaan: readings.length, rincian: details.length,
    bars: bars.length, stale, pendingBaca: pending, koreksi, buktiImpor: impor,
  }
  const jawab = (bucket: SumberBiaya, label: string): KlasifikasiItem => ({ ...dasar, bucket, label })

  if (readings.length) {
    if (koreksi) return jawab('campuran', 'Bacaan BIM + koreksi volume (override)')
    if (bars.length) return jawab('campuran', 'Bacaan BIM + baris BBS/pembesian')
    if (details.length) return jawab('campuran', 'Bacaan BIM + rincian item')
    if (impor) return jawab('campuran', 'Bacaan BIM + penanda impor')
    if (stale) return jawab('campuran', 'Bacaan BIM kedaluwarsa (stale)')
    if (pending) return jawab('campuran', 'Bacaan BIM perlu keputusan (dimensi ≠ qty)')
    return jawab('bim', 'Bacaan model terhubung, tanpa koreksi/rincian/stale')
  }
  if (bars.length) return jawab('campuran', 'Pembesian/BBS tanpa bukti bacaan pada item')
  if (koreksi && impor) return jawab('campuran', 'Koreksi volume atas dasar impor')
  if (impor) return jawab('impor', 'Bukti impor: ' + impor)
  if (koreksi) return jawab('manual', 'Koreksi volume manual tanpa bacaan')
  return jawab('manual', details.length ? 'Volume rincian/isian tanpa bacaan BIM' : 'Tanpa bacaan, rincian, atau bukti volume lain')
}

/** Jumlah rupiah item dari hitungan proyek bila diteruskan; lalu qty×hsp; selain itu null. */
export function jumlahItem(item: any): number | null {
  const amount = finite(item?.amount)
  if (amount !== null) return amount
  const qty = finite(item?.qty), hsp = finite(item?.hsp)
  return qty !== null && hsp !== null ? qty * hsp : null
}

export function ringkasanCakupan(project: any, items: readonly any[]): RingkasanCakupan {
  const list: any[] = Array.isArray(items) ? (items as any[]) : []
  const perBucket: Record<SumberBiaya, RingkasanBucket> = {
    bim: { amount: 0, count: 0, validCount: 0 },
    manual: { amount: 0, count: 0, validCount: 0 },
    impor: { amount: 0, count: 0, validCount: 0 },
    campuran: { amount: 0, count: 0, validCount: 0 },
  }
  const subMap = new Map<string, { bucket: SumberBiaya; label: string; count: number }>()
  let penyebut = 0, pembilang = 0, tanpaJumlah = 0
  let hlAmount = 0, hlCount = 0, hlTanpa = 0
  let nonppnAmount = 0, nonppnCount = 0

  for (const item of list) {
    const k = klasifikasiSumber(item)
    const amt = jumlahItem(item)
    const b = perBucket[k.bucket]
    b.count++
    if (amt === null) tanpaJumlah++
    else {
      b.amount += amt
      b.validCount++
      penyebut += amt
      if (k.bucket === 'bim') pembilang += amt
    }
    const subKunci = `${k.bucket}\0${k.label}`
    const sub = subMap.get(subKunci) || { bucket: k.bucket, label: k.label, count: 0 }
    sub.count++
    subMap.set(subKunci, sub)

    if (!teks(item?.analysis).trim() && Number(item?.price) > 0) {
      hlCount++
      if (amt === null) hlTanpa++
      else hlAmount += amt
    }
    if (hasNonppn(teks(item?.source))) {
      nonppnCount++
      if (amt !== null) nonppnAmount += amt
    }
  }

  const alasan: string[] = []
  if (!list.length) alasan.push('Tidak ada pekerjaan pada items.')
  if (tanpaJumlah > 0) alasan.push(`${tanpaJumlah} item tanpa jumlah rupiah valid — penyebut tidak lengkap.`)
  if (list.length && penyebut <= 0) alasan.push('Penyebut biaya langsung Rp0 atau tidak positif.')
  const persen = list.length && tanpaJumlah === 0 && penyebut > 0 ? (pembilang / penyebut) * 100 : null

  return {
    totalItem: list.length,
    penyebut,
    pembilangTerverifikasi: pembilang,
    persenTerverifikasi: persen,
    alasanPersen: alasan,
    perBucket,
    itemTanpaJumlah: tanpaJumlah,
    hargaLangsung: { amount: hlAmount, count: hlCount, tanpaJumlah: hlTanpa },
    nonppn: { amount: nonppnAmount, count: nonppnCount },
    sublabel: [...subMap.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id')),
  }
}

const LABEL: Record<SumberBiaya, { nama: string; dasar: string }> = {
  bim: { nama: 'BIM terhubung (terverifikasi)', dasar: 'Bacaan model, tanpa koreksi, rincian, BBS, stale, atau pending' },
  manual: { nama: 'Manual, tanpa tautan BIM', dasar: 'Tanpa bacaan model; volume dari rincian, isian, atau koreksi manual' },
  impor: { nama: 'Impor', dasar: 'Penanda impor eksplisit pada sumber item, tanpa bacaan model' },
  campuran: { nama: 'Campuran / tak pasti', dasar: 'Bukti bertabrakan atau tak lengkap: koreksi, rincian+Bacaan, BBS, stale, atau pending' },
}

const fmtPersen = (v: number | null) => (v === null ? '—' : v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%')
const pctdari = (amount: number, penyebut: number) => (penyebut > 0 ? (amount / penyebut) * 100 : null)

export default function Cakupan({ project, items }: { project: any; items: readonly any[] }) {
  const r = useMemo(() => ringkasanCakupan(project, items), [project, items])
  const [buka, setBuka] = useState(true)
  const idPanel = useId().replace(/:/g, '')
  const overhead = finite(project?.overhead), profit = finite(project?.profit), tax = finite(project?.tax), smkk = finite(project?.smkk)
  const urutan: SumberBiaya[] = ['bim', 'manual', 'impor', 'campuran']

  return (
    <section className="ckp" aria-label="Tinjauan asal biaya, porsi BIM terverifikasi">
      <div className="ckp-head">
        <h3>Asal biaya — porsi BIM terverifikasi</h3>
        <span className="ckp-sub">OBQ-34 · batas bawah biaya, bukan progres</span>
        <button
          type="button" className="sbtn ckp-mini" aria-expanded={buka} aria-controls={'ckp-body-' + idPanel}
          onClick={() => setBuka((v) => !v)}
        >
          {buka ? 'Ciutkan' : 'Tampilkan'}
        </button>
      </div>

      <div className="ckp-utama" role="status">
        <strong className="ckp-persen">{r.persenTerverifikasi === null ? 'Tidak tersedia' : fmtPersen(r.persenTerverifikasi)}</strong>
        <span>
          Batas bawah terverifikasi <b>{formatRupiah(r.pembilangTerverifikasi)}</b> dari penyebut{' '}
          <b>{formatRupiah(r.penyebut)}</b> biaya langsung sebelum pajak
          {r.itemTanpaJumlah > 0 ? ' (parsial — ada item tanpa jumlah valid)' : ''}
        </span>
      </div>

      {buka && (
        <div id={'ckp-body-' + idPanel} className="ckp-body">
          <p className="ckp-definisi">
            Penyebut = jumlah rupiah seluruh baris pekerjaan (biaya langsung), sebelum biaya umum, keuntungan, SMKK, dan pajak
            {(overhead !== null || profit !== null || tax !== null || smkk !== null) && (
              <>
                {' '}(proyek: overhead {overhead ?? '—'}%, profit {profit ?? '—'}%, pajak {tax ?? '—'}%
                {smkk !== null ? `, SMKK ${formatRupiah(smkk)}` : ''} — tidak termasuk penyebut)
              </>
            )}
            . Item [NONPPN] tetap dalam penyebut langsung: {formatRupiah(r.nonppn.amount)} dari {r.nonppn.count} item
            (pengecualian hanya mengurangi dasar pajak).
          </p>

          {r.persenTerverifikasi !== null && r.penyebut > 0 && (
            <div className="ckp-bar" aria-hidden="true" title="Komposisi biaya langsung per sumber">
              {urutan.map((b) => (
                <span key={b} className={`ckp-seg ckp-seg-${b}`} style={{ width: `${Math.max(0, (r.perBucket[b].amount / r.penyebut) * 100)}%` }} />
              ))}
            </div>
          )}

          <div className="ckp-scroll">
            <table aria-label="Jumlah rupiah per sumber asal biaya">
              <thead>
                <tr><th>Sumber volume</th><th>Dasar bukti ringkas</th><th className="num">Item</th><th className="num">Rupiah</th><th className="num">% penyebut</th></tr>
              </thead>
              <tbody>
                {urutan.map((b) => (
                  <tr key={b}>
                    <td><b>{LABEL[b].nama}</b></td>
                    <td>{LABEL[b].dasar}</td>
                    <td className="num">{r.perBucket[b].count}{r.perBucket[b].validCount < r.perBucket[b].count ? ` (${r.perBucket[b].validCount} berjumlah)` : ''}</td>
                    <td className="num">{formatRupiah(r.perBucket[b].amount)}</td>
                    <td className="num">{r.persenTerverifikasi === null ? '—' : fmtPersen(pctdari(r.perBucket[b].amount, r.penyebut))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Penyebut (biaya langsung sebelum pajak)</td>
                  <td className="num">{r.totalItem}</td>
                  <td className="num"><b>{formatRupiah(r.penyebut)}</b></td>
                  <td className="num">{r.persenTerverifikasi === null ? '—' : '100,00%'}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {r.sublabel.length > 0 && (
            <p className="ckp-note">
              Rincian bukti: {r.sublabel.map((s) => `${s.label} (${s.count})`).join(' · ')}.
            </p>
          )}
          <p className="ckp-note">
            Harga langsung (metode harga, bukan asal volume): {formatRupiah(r.hargaLangsung.amount)} dari {r.hargaLangsung.count} item
            {r.hargaLangsung.tanpaJumlah > 0 ? ` (${r.hargaLangsung.tanpaJumlah} tanpa jumlah valid)` : ''} —
            tumpang tindih dengan bucket volume di atas dan tidak dijumlahkan lagi ke penyebut. Campuran/tak pasti tidak masuk pembilang terverifikasi.
          </p>
          {r.alasanPersen.length > 0 && (
            <div className="ckp-alasan" role="alert">
              <strong>Persentase tidak tersedia:</strong>
              <ul>{r.alasanPersen.map((a, i) => <li key={i}>{a}</li>)}</ul>
              <span>Batas bawah terverifikasi tetap {formatRupiah(r.pembilangTerverifikasi)}.</span>
            </div>
          )}
          <p className="ckp-note">Indikator ini porsi biaya berhubungan BIM — bukan progres pekerjaan dan bukan cakupan objek fisik.</p>
        </div>
      )}
    </section>
  )
}
