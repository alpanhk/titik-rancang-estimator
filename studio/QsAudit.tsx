import React from 'react'
import { formatRupiah } from './money'
import { splitGroup } from './WbsModel'
import './QsAudit.css'

// Audit kuantitas R12 (U-01 dimensi WBS khusus, U-02 mutu beton, satuan).
// Fungsi murni auditKuantitas membaca bidang nyata item/rows/analyses dan
// menghasilkan indikasi berkelompok untuk diperiksa estimator. Tidak ada
// nilai yang diubah, dipindah, atau diganti diam-diam di sini.

export type QsWarning = {
  id: string
  kind: 'dimensi' | 'mutu' | 'satuan'
  judul: string
  sebab: string
  bukti: string[]
  itemKeys: string[]
  codes: string[]
  count: number
  volumeLabel: string | null
  nominal: number
}

export type QsStats = {
  totalItems: number
  dimensi: { acuan: number; tipeTerbaca: number; belum: number }
  mutu: { sisiItem: number; sisiSumber: number; keduanya: number; belum: number }
  satuan: { terbaca: number; belum: number }
}

const fmt2 = (n: number) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const potong = (t: any, maks = 160) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim()
  return s.length > maks ? s.slice(0, maks - 1) + '…' : s
}
const angka = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0)

export function qsItemKey(item: any, idx: number): string {
  return item?.id ? String(item.id) : `__boq_${idx}`
}

export function qsNormUnit(u: any): string {
  const s = String(u ?? '').trim().toLowerCase().replace(/\s+/g, '')
    .replace(/²/g, '2').replace(/³/g, '3').replace(/\^/g, '')
  const peta: Record<string, string> = { buah: 'bh', satuan: 'unit', meterpersegi: 'm2', meterpersekat: 'm3' }
  const n = peta[s] || s
  return ['m', 'm2', 'm3', 'kg', 'ls', 'unit', 'bh', 'pcs'].includes(n) ? n : ''
}

type Dim = { a: number; b: number; key: string; label: string }

function normDimPair(aRaw: string, bRaw: string, unitRaw: string): Dim | null {
  const a = Number.parseFloat(aRaw.replace(',', '.'))
  const b = Number.parseFloat(bRaw.replace(',', '.'))
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  const u = (unitRaw || '').toLowerCase()
  let f = 1
  if (u === 'cm') f = 10
  else if (u === 'dm') f = 100
  else if (u === 'm') f = 1000
  else if (u === 'mm') f = 1
  else f = a < 100 && b < 100 ? 10 : 1
  let x = Math.round(a * f)
  let y = Math.round(b * f)
  if (x > y) { const t = x; x = y; y = t }
  if (x < 50 || y < 50 || x > 2000 || y > 2000) return null
  return { a: x, b: y, key: `${x}x${y}`, label: `${x}×${y} mm` }
}

export function qsParseDimensi(text: any): Dim[] {
  const s = String(text ?? '')
  if (!s || !/\d/.test(s)) return []
  const re = /(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:×|x|X|✕|\*)\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(mm|cm|dm|m)?(?![\dA-Za-z])/gi
  const out = new Map<string, Dim>()
  let m: RegExpExecArray | null
  while ((m = re.exec(s)) !== null) {
    const d = normDimPair(m[1], m[2], m[3] || '')
    if (d && !out.has(d.key)) out.set(d.key, d)
  }
  return [...out.values()]
}

export function qsParseMutu(text: any): number[] {
  const s = String(text ?? '')
  if (!s) return []
  // Didahului awal/spasi/(/-/:/ — bukan '!' agar referensi sel Sheet!K118
  // pada teks sumber tidak terbaca sebagai mutu.
  const re = /(?:^|[\s(:\-])K\s*-?\s*(\d{2,3})(?!\d)/gi
  const out = new Set<number>()
  let m: RegExpExecArray | null
  while ((m = re.exec(s)) !== null) out.add(Number.parseInt(m[1], 10))
  return [...out].sort((a, b) => a - b)
}

const BEAM_RE = /balok|beam|sloof|ring\s*balk/i

type AggBase = {
  count: number
  keys: string[]
  codes: string[]
  nominal: number
  vol: number
  volUnit: string
  volMixed: boolean
  bukti: string[]
}

function aggBaru(): AggBase {
  return { count: 0, keys: [], codes: [], nominal: 0, vol: 0, volUnit: '', volMixed: false, bukti: [] }
}
function aggTambah(agg: AggBase, key: string, code: any, qty: number, amount: number, unitRaw: string, bukti?: string) {
  agg.count++
  agg.keys.push(key)
  agg.codes.push(code ? String(code) : key)
  agg.nominal += amount
  const u = qsNormUnit(unitRaw) || String(unitRaw ?? '').trim()
  if (!agg.volUnit) agg.volUnit = u
  else if (u && u !== agg.volUnit) agg.volMixed = true
  agg.vol += qty
  if (bukti && agg.bukti.length < 3 && !agg.bukti.includes(bukti)) agg.bukti.push(bukti)
}
const volumeLabelDari = (agg: AggBase) => (agg.volMixed || !agg.volUnit ? null : `${fmt2(agg.vol)} ${agg.volUnit}`)

export function auditKuantitas(items: any[] = [], rows: any[] = [], analyses: any[] = []): { warnings: QsWarning[]; stats: QsStats } {
  const byCode = new Map<string, any>()
  ;(analyses || []).forEach((a: any) => { if (a?.code) byCode.set(a.code, a) })
  const gradeCache = new Map<string, number[]>()
  const gradeAnalisis = (code: any) => {
    const k = String(code ?? '')
    if (!k) return [] as number[]
    if (!gradeCache.has(k)) gradeCache.set(k, qsParseMutu(byCode.get(k)?.name ?? ''))
    return gradeCache.get(k) as number[]
  }
  const groupCache = new Map<string, { ref: Dim | null; seg: string }>()
  const refGroup = (group: any) => {
    const g = String(group ?? '')
    if (groupCache.has(g)) return groupCache.get(g) as { ref: Dim | null; seg: string }
    let hasil: { ref: Dim | null; seg: string } = { ref: null, seg: '' }
    const segs = splitGroup(g)
    for (let i = segs.length - 1; i >= 0; i--) {
      const dims = qsParseDimensi(segs[i])
      if (dims.length) { hasil = { ref: dims[0], seg: segs[i] }; break }
    }
    groupCache.set(g, hasil)
    return hasil
  }

  const stats: QsStats = {
    totalItems: (items || []).length,
    dimensi: { acuan: 0, tipeTerbaca: 0, belum: 0 },
    mutu: { sisiItem: 0, sisiSumber: 0, keduanya: 0, belum: 0 },
    satuan: { terbaca: 0, belum: 0 },
  }
  const dimAgg = new Map<string, any>()
  const branchAgg = new Map<string, AggBase>()
  const mutuAgg = new Map<string, any>()
  const satuanAgg = new Map<string, any>()

  ;(items || []).forEach((item: any, idx: number) => {
    if (!item) return
    const key = qsItemKey(item, idx)
    const row = rows?.[idx] || {}
    const qty = angka(row.qty)
    const amount = angka(row.amount)
    const details: any[] = Array.isArray(item.details) ? item.details : []
    const readings: any[] = Array.isArray(item.readings) ? item.readings : []
    const bars: any[] = Array.isArray(item.bars) ? item.bars : []

    // --- U-01 dimensi balok ---
    const ginfo = refGroup(item.group)
    if (ginfo.ref) {
      const teksTipe: { field: string; text: string }[] = []
      if (item.name) teksTipe.push({ field: 'nama', text: String(item.name) })
      if (item.location) teksTipe.push({ field: 'lokasi', text: String(item.location) })
      details.forEach((d: any) => {
        if (d?.note) teksTipe.push({ field: 'rincian', text: String(d.note) })
        if (d?.location) teksTipe.push({ field: 'rincian lokasi', text: String(d.location) })
      })
      readings.forEach((r: any) => {
        if (r?.label) teksTipe.push({ field: 'tipe bacaan', text: String(r.label) })
        if (r?.family) teksTipe.push({ field: 'famili bacaan', text: String(r.family) })
      })
      const konteks = [ginfo.seg, ...teksTipe.map((t) => t.text)].join(' ')
      if (BEAM_RE.test(konteks)) {
        stats.dimensi.acuan++
        const perTipe = new Map<string, { dim: Dim; contoh: string }>()
        teksTipe.forEach(({ field, text }) => {
          qsParseDimensi(text).forEach((d) => {
            if (!perTipe.has(d.key)) perTipe.set(d.key, { dim: d, contoh: `${field}: ${potong(text)}` })
          })
        })
        if (!perTipe.size) {
          stats.dimensi.belum++
        } else {
          stats.dimensi.tipeTerbaca++
          const bKey = `${String(item.group ?? '')}|${ginfo.ref.key}`
          // Satu peran per item per cabang: beda menang atas cocok; cocok hanya
          // bila semua tipe sama dengan acuan. Beda majemuk (>1 dimensi berbeda)
          // dihitung satu kali pada satu indikasi himpunan ambigu — volume dan
          // nominal tidak diganda per dimensi maupun sebagai pembanding cocok.
          const bedaDim = [...perTipe.values()].filter(({ dim }) => dim.key !== ginfo.ref!.key)
          if (!bedaDim.length) {
            let cocok = branchAgg.get(bKey)
            if (!cocok) { cocok = aggBaru(); branchAgg.set(bKey, cocok) }
            aggTambah(cocok as AggBase, key, item.code, qty, amount, item.unit)
          } else if (bedaDim.length === 1) {
            const { dim, contoh } = bedaDim[0]
            const aKey = `${bKey}|${dim.key}`
            let agg = dimAgg.get(aKey)
            if (!agg) {
              agg = { ...aggBaru(), group: String(item.group ?? ''), seg: ginfo.seg, ref: ginfo.ref, type: dim }
              dimAgg.set(aKey, agg)
            }
            aggTambah(agg, key, item.code, qty, amount, item.unit, contoh)
          } else {
            const kunciSet = bedaDim.map(({ dim }) => dim.key).sort().join(',')
            const aKey = `${bKey}|majemuk:${kunciSet}`
            let agg = dimAgg.get(aKey)
            if (!agg) {
              agg = { ...aggBaru(), group: String(item.group ?? ''), seg: ginfo.seg, ref: ginfo.ref, type: bedaDim[0].dim, majemuk: bedaDim.map(({ dim }) => dim), ambigu: true }
              dimAgg.set(aKey, agg)
            }
            aggTambah(agg, key, item.code, qty, amount, item.unit, bedaDim[0].contoh)
          }
        }
      }
    }

    // --- U-02 mutu beton ---
    const ana = item.analysis ? byCode.get(item.analysis) : null
    const sisiA: { field: string; text: string }[] = []
    if (item.name) sisiA.push({ field: 'nama item', text: String(item.name) })
    if (item.location) sisiA.push({ field: 'lokasi item', text: String(item.location) })
    if (item.source) sisiA.push({ field: 'source item', text: String(item.source) })
    if (ana?.name) sisiA.push({ field: `analisis ${ana.code}`, text: String(ana.name) })
    const sisiB: { field: string; text: string }[] = []
    readings.forEach((r: any) => {
      if (r?.label) sisiB.push({ field: 'tipe bacaan', text: String(r.label) })
      if (r?.family) sisiB.push({ field: 'famili bacaan', text: String(r.family) })
      if (r?.source) sisiB.push({ field: 'source bacaan', text: String(r.source) })
    })
    details.forEach((d: any) => {
      if (d?.note) sisiB.push({ field: 'catatan rincian', text: String(d.note) })
      if (d?.location) sisiB.push({ field: 'lokasi rincian', text: String(d.location) })
    })
    const gA = [...new Set([...sisiA.flatMap((t) => qsParseMutu(t.text)), ...gradeAnalisis(item.analysis)])].sort((a, b) => a - b)
    const gB = [...new Set(sisiB.flatMap((t) => qsParseMutu(t.text)))]
    if (gA.length) stats.mutu.sisiItem++
    if (gB.length) stats.mutu.sisiSumber++
    if (gA.length && gB.length) {
      stats.mutu.keduanya++
      const aSet = new Set(gA)
      const bSet = new Set(gB)
      // Satu indikasi per himpunan mutu tak-berpasangan (A\B, B\A): mutu yang
      // cocok di dua sisi tidak ditandai silang, nominal item dihitung sekali.
      // Bila satu sisi subset sisi lain, sisi penyeimbang ditampilkan utuh
      // (mis. A={K200,K300} vs B={K300} tetap satu indikasi K200 vs K300).
      const hanyaA = gA.filter((a) => !bSet.has(a))
      const hanyaB = gB.filter((b) => !aSet.has(b))
      if (hanyaA.length || hanyaB.length) {
        const gaTampil = hanyaA.length ? hanyaA : gA
        const gbTampil = hanyaB.length ? hanyaB : gB
        const aKey = `${hanyaA.join(',')}|${hanyaB.join(',')}`
        let agg = mutuAgg.get(aKey)
        if (!agg) { agg = { ...aggBaru(), ga: gaTampil[0], gb: gbTampil[0], gaSet: gaTampil, gbSet: gbTampil }; mutuAgg.set(aKey, agg) }
        const cA = sisiA.find((t) => qsParseMutu(t.text).includes(gaTampil[0]))
        const cB = sisiB.find((t) => qsParseMutu(t.text).includes(gbTampil[0]))
        aggTambah(agg, key, item.code, qty, amount, item.unit, cA ? `${cA.field}: ${potong(cA.text)}` : undefined)
        if (cB) {
          const bb = `sumber: ${cB.field}: ${potong(cB.text)}`
          if (agg.bukti.length < 6 && !agg.bukti.includes(bb)) agg.bukti.push(bb)
        }
      }
    } else if (gA.length || gB.length) {
      stats.mutu.belum++
    }

    // --- Satuan berbeda (hanya item tertaut murni: tanpa rincian manual & tanpa BBS) ---
    if (readings.length && !details.length && !bars.length) {
      const iu = qsNormUnit(item.unit)
      const ruSet = new Set(readings.map((r: any) => qsNormUnit(r?.unit)).filter(Boolean))
      if (iu && ruSet.size) {
        stats.satuan.terbaca++
        ruSet.forEach((ru) => {
          if (ru === iu) return
          const aKey = `${iu}|${ru}`
          let agg = satuanAgg.get(aKey)
          if (!agg) { agg = { ...aggBaru(), iu, ru, unitItem: String(item.unit).trim() }; satuanAgg.set(aKey, agg) }
          const r0 = readings.find((r: any) => qsNormUnit(r?.unit) === ru)
          aggTambah(agg, key, item.code, qty, amount, item.unit,
            r0 ? `bacaan ${potong(r0.label || r0.family || '')}: satuan ${r0.unit}` : undefined)
        })
      } else {
        stats.satuan.belum++
      }
    } else if (readings.length) {
      stats.satuan.belum++
    }
  })

  const warnings: QsWarning[] = []
  dimAgg.forEach((agg: any) => {
    const bKey = `${agg.group}|${agg.ref.key}`
    const cocok = branchAgg.get(bKey)
    const bukti = [...agg.bukti]
    if (cocok && cocok.count) {
      const vl = volumeLabelDari(cocok)
      bukti.push(`Tipe cocok acuan pada cabang ini: ${cocok.count} pekerjaan${vl ? ` · volume ${vl}` : ''} · nominal ${formatRupiah(cocok.nominal)}`)
    }
    const labelTipe = agg.ambigu ? `majemuk/ambigu (${(agg.majemuk || []).map((d: any) => d.label).join(', ')})` : agg.type.label
    warnings.push({
      id: '',
      kind: 'dimensi',
      judul: `Dimensi balok ${agg.ref.label} vs ${labelTipe}`,
      sebab: agg.ambigu
        ? `Cabang WBS khusus "${agg.seg}" beracuan ${agg.ref.label}, tetapi ${agg.count} pekerjaan terbaca majemuk/ambigu (${labelTipe}) — dimensi berbeda lebih dari satu pada pekerjaan yang sama. Volume/nominal dihitung satu kali pada indikasi majemuk ini, tidak diganda per dimensi. Periksa alokasi cabang; audit tidak memisah atau memindah otomatis.`
        : `Cabang WBS khusus "${agg.seg}" beracuan ${agg.ref.label}, tetapi rincian tipe pada ${agg.count} pekerjaan terbaca ${agg.type.label}. Periksa alokasi cabang; audit tidak memisah atau memindah otomatis.`,
      bukti,
      itemKeys: agg.keys,
      codes: agg.codes,
      count: agg.count,
      volumeLabel: volumeLabelDari(agg),
      nominal: agg.nominal,
    })
  })
  mutuAgg.forEach((agg: any) => {
    const gaLabel = agg.gaSet && agg.gaSet.length > 1 ? `K${agg.gaSet.join(', K')}` : `K${agg.ga}`
    const gbLabel = agg.gbSet && agg.gbSet.length > 1 ? `K${agg.gbSet.join(', K')}` : `K${agg.gb}`
    warnings.push({
      id: '',
      kind: 'mutu',
      judul: `Mutu beton ${gaLabel} vs ${gbLabel}`,
      sebab: `Sisi item/analisis terbaca ${gaLabel}, sedangkan tipe/rincian data sumber terbaca ${gbLabel}, pada ${agg.count} pekerjaan. Periksa parameter mutu berwenang; jangan mengganti hanya dari nama.`,
      bukti: agg.bukti,
      itemKeys: agg.keys,
      codes: agg.codes,
      count: agg.count,
      volumeLabel: volumeLabelDari(agg),
      nominal: agg.nominal,
    })
  })
  satuanAgg.forEach((agg: any) => {
    warnings.push({
      id: '',
      kind: 'satuan',
      judul: `Satuan item ${agg.iu} vs bacaan ${agg.ru}`,
      sebab: `Satuan item "${agg.unitItem}" berbeda dari satuan bacaan model "${agg.ru}" pada ${agg.count} pekerjaan tertaut murni. Periksa basis ukur sebelum memakai volume bacaan.`,
      bukti: agg.bukti,
      itemKeys: agg.keys,
      codes: agg.codes,
      count: agg.count,
      volumeLabel: volumeLabelDari(agg),
      nominal: agg.nominal,
    })
  })
  const urutKind: Record<string, number> = { dimensi: 0, mutu: 1, satuan: 2 }
  warnings.sort((x, y) => (urutKind[x.kind] - urutKind[y.kind]) || (y.count - x.count) || x.judul.localeCompare(y.judul, 'id'))
  warnings.forEach((w, i) => { w.id = `qs-${w.kind}-${i + 1}` })

  return { warnings, stats }
}

const labelKind: Record<string, string> = { dimensi: 'Dimensi', mutu: 'Mutu', satuan: 'Satuan' }

export function QsAuditPanel({ warnings = [], stats, onNavigate, onClose }: any) {
  return (
    <section id="boq-audit" className="qs-panel panel" aria-label="Audit kuantitas">
      <div className="qs-head">
        <strong>
          Audit kuantitas
          {warnings.length ? <span className="qs-badge" title={`${warnings.length} kelompok indikasi`}>{warnings.length} indikasi</span> : null}
        </strong>
        <button type="button" className="sbtn qs-mini" aria-expanded={true} aria-controls="boq-audit" onClick={() => onClose && onClose()}>Sembunyikan</button>
      </div>
      {stats && (
        <div className="qs-stats">
          <p>
            Dimensi balok: acuan WBS khusus pada {stats.dimensi.acuan} pekerjaan · tipe terbaca pada {stats.dimensi.tipeTerbaca} ·
            belum dapat diperiksa {stats.dimensi.belum} (acuan tanpa dimensi tipe).
          </p>
          <p>
            Mutu beton: sisi item/analisis {stats.mutu.sisiItem} · sisi sumber {stats.mutu.sisiSumber} · keduanya {stats.mutu.keduanya} ·
            belum dapat diperiksa {stats.mutu.belum} (mutu hanya di satu sisi).
          </p>
          <p>
            Satuan bacaan: terbaca valid pada {stats.satuan.terbaca} pekerjaan tertaut murni · belum dapat diperiksa {stats.satuan.belum}.
          </p>
        </div>
      )}
      {!warnings.length && (
        <p className="qs-empty">Tidak ada indikasi awal dari bidang yang terbaca. Baris “belum dapat diperiksa” di atas menunjukkan data yang belum cukup untuk dibandingkan.</p>
      )}
      {!!warnings.length && (
        <ul className="qs-list">
          {warnings.map((w: QsWarning) => (
            <li key={w.id} className="qs-item">
              <div className="qs-itemhead">
                <span className={`qs-kind qs-kind-${w.kind}`}>{labelKind[w.kind] || w.kind}</span>
                <b title={w.judul}>{w.judul}</b>
                <span className="qs-count">{w.count} pekerjaan</span>
              </div>
              <p className="qs-sebab">{w.sebab}</p>
              <p className="qs-meta">
                {!!w.volumeLabel && <span>Volume kelompok: {w.volumeLabel} · </span>}
                <span title={formatRupiah(w.nominal)}>Nominal kelompok: {formatRupiah(w.nominal)}</span>
              </p>
              {!!w.bukti.length && (
                <ul className="qs-bukti">
                  {w.bukti.slice(0, 4).map((b, i) => <li key={i} title={b}>{b}</li>)}
                </ul>
              )}
              <div className="qs-actions">
                <button type="button" className="sbtn qs-pilih" onClick={() => onNavigate && onNavigate(w.itemKeys[0])}>Pilih baris</button>
                {w.codes.slice(0, 20).map((c, i) => (
                  <button
                    key={i} type="button" className="sbtn qs-code" title={c}
                    onClick={() => onNavigate && onNavigate(w.itemKeys[i])}
                  >{c}</button>
                ))}
                {w.codes.length > 20 && <span className="qs-more">+{w.codes.length - 20} lainnya — pakai “Pilih baris” lalu telusuri tabel.</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default QsAuditPanel
