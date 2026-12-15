// Lot Input13 — AHSP F2 + Tempel Excel untuk mode utama RAB (Kontrak13 §4.3).
// Lapisan tipis di atas model nyata: semua angka dari project.analyses/resources
// apa adanya; parser uang/angka hanya money.ts; cari hanya search.ts matcher.
// Dialog ini TIDAK menyimpan apa pun sendiri: Terapkan memanggil onTransact
// (set-analysis / add-items-batch) dan menutup hanya bila dikembalikan true.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { JSX } from 'react'
import type { RabProject, RabSelection, RabTransaction } from './RabTypes'
import { parseAngka, parseRupiah, formatRupiah } from './money'
import { matcher, norm } from './search'
import { cariIndeksByCode, priceHealth } from './priceHealth'
import './RabInput.css'

export interface RabInputProps {
  project: RabProject
  selection: RabSelection
  kind: 'ahsp' | 'paste'
  onTransact: (tx: RabTransaction) => boolean
  onClose: () => void
}

// ---------------------------------------------------------------------------
// Util satuan (pola Editor unit(): ²→2, ³→3, lower, trim) + tampil kanonis.
// ---------------------------------------------------------------------------
export function rabUnitKey(u: any): string {
  return String(u ?? '').toLowerCase().replace(/²/g, '2').replace(/³/g, '3').replace(/\s+/g, '').trim()
}
export function rabUnitDisplay(u: any): string {
  const t = String(u ?? '').trim()
  const low = t.toLowerCase().replace(/\s+/g, '')
  if (low === 'm2') return 'm²'
  if (low === 'm3') return 'm³'
  if (low === 'm1') return 'm'
  return t
}
const SATUAN_UMUM = new Set([
  'm', 'm²', 'm2', 'm³', 'm3', 'cm', 'mm', 'km', 'ha', 'kg', 'g', 't', 'ton',
  'ls', 'unit', 'titik', 'buah', 'pcs', 'org', 'oh', 'bh', 'set', 'lot', 'l', 'liter', 'pasang', 'roll', 'sak', 'duplek',
])
export function rabKnownUnitKeys(project: RabProject): Set<string> {
  const out = new Set<string>(SATUAN_UMUM)
  const add = (u: any) => { const k = rabUnitKey(u); if (k) out.add(k) }
  for (const it of project?.items ?? []) add(it?.unit)
  for (const a of project?.analyses ?? []) add(a?.unit)
  for (const r of project?.resources ?? []) add(r?.unit)
  return out
}
const fmtQty = (n: any) => (n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 4 }))

function rabItemOf(project: RabProject, selection: RabSelection): any | null {
  const items: any[] = project?.items ?? []
  if (selection?.itemIndex >= 0 && items[selection.itemIndex]) return items[selection.itemIndex]
  if (selection?.itemKey) return items.find((i) => String(i?.id ?? '') === selection.itemKey) ?? null
  return null
}
function rabSectionOf(project: RabProject, selection: RabSelection): string {
  if (selection?.sectionPath) return selection.sectionPath
  return String(rabItemOf(project, selection)?.group ?? '')
}
function rabLastSegment(sectionPath: string): string {
  const segs = String(sectionPath ?? '').split(' > ').map((s) => s.trim()).filter(Boolean)
  return segs.length ? segs[segs.length - 1] : ''
}

// ---------------------------------------------------------------------------
// AHSP: peringkat kandidat + pratinjau angka dari pustaka asli (murni).
// ---------------------------------------------------------------------------
export interface RabAhspRow {
  analysis: any
  tier: number
  compatible: boolean
  isCurrent: boolean
}
export function rankAhspCandidates(analyses: any[], q: string, itemUnit: string, currentCode: string): RabAhspRow[] {
  const list = Array.isArray(analyses) ? analyses : []
  const itemKeyU = rabUnitKey(itemUnit)
  const cur = String(currentCode ?? '').trim()
  const query = String(q ?? '').trim()
  const qNorm = norm(query)
  const qCompact = qNorm.replace(/ /g, '')
  const match = query ? matcher(query) : null
  const rows: RabAhspRow[] = []
  for (const a of list) {
    if (!a || !a.code) continue
    const isCurrent = cur !== '' && String(a.code) === cur
    const compatible = isCurrent || rabUnitKey(a.unit) === itemKeyU
    if (match) {
      const more = (Array.isArray(a.components) ? a.components : []).map((c: any) => c?.code).filter(Boolean).join(' ')
      if (!match({ ...a, more })) continue
    }
    let tier = 5
    if (!query) tier = isCurrent ? 0 : 1
    else {
      const codeN = norm(String(a.code)).replace(/ /g, '')
      const nameN = norm(String(a.name ?? ''))
      if (qCompact && codeN === qCompact) tier = 1
      else if (qCompact && codeN.startsWith(qCompact)) tier = 2
      else if (qCompact && codeN.includes(qCompact)) tier = 3
      else if (qNorm && nameN.includes(qNorm)) tier = 4
      else tier = 5
    }
    rows.push({ analysis: a, tier, compatible, isCurrent })
  }
  rows.sort((x, y) =>
    x.tier - y.tier ||
    Number(y.compatible) - Number(x.compatible) ||
    Number(y.isCurrent) - Number(x.isCurrent) ||
    String(x.analysis.code).localeCompare(String(y.analysis.code), 'id'))
  return rows
}

export interface RabAhspPreviewLine {
  code: string; name: string; coef: number | null; divisor: number | null
  price: number | null; amount: number | null; missing: boolean; zero: boolean
}
export interface RabAhspPreview {
  hsp: number | null
  lines: RabAhspPreviewLine[]
  missingCodes: string[]
  zeroCount: number
  activeCount: number
}
export function computeAhspPreview(analysis: any, resources: any[], projectOverheadProfitAktif: boolean): RabAhspPreview {
  const res = new Map<string, any>((resources ?? []).map((r: any) => [String(r?.code ?? ''), r]))
  const comps: any[] = Array.isArray(analysis?.components) ? analysis.components : []
  const lines: RabAhspPreviewLine[] = comps.map((c: any) => {
    const code = String(c?.code ?? '')
    const r = res.get(code)
    const coef = parseAngka(c?.coef)
    const divisorRaw = c?.divisor === undefined || c?.divisor === null ? 1 : parseAngka(c?.divisor)
    const price = r ? parseAngka(r.price) : null
    const missing = !r
    const zero = !!r && price === 0
    const amount = coef != null && price != null && divisorRaw != null && divisorRaw !== 0
      ? (coef * price) / (divisorRaw > 0 ? divisorRaw : 1) : null
    const amountFinal = amount != null && analysis?.round_components ? Math.round(amount * 100) / 100 : amount
    return { code, name: String(r?.name ?? ''), coef, divisor: divisorRaw, price, amount: amountFinal, missing, zero }
  })
  const active = lines.filter((l) => (l.coef ?? 0) > 0)
  const missingCodes = [...new Set(lines.filter((l) => l.missing).map((l) => l.code))]
  // HSP pola Editor.tsx:60 — tarif proyek aktif menonaktifkan tarif AHSP per analisis.
  const raw = lines.reduce((s, l) => s + (l.amount ?? 0), 0)
  const overhead = projectOverheadProfitAktif ? 0 : (parseAngka(analysis?.overhead) ?? 0)
  const hsp = comps.length && lines.every((l) => l.amount != null) ? raw * (1 + overhead / 100) : null
  return { hsp, lines, missingCodes, zeroCount: active.filter((l) => l.zero).length, activeCount: active.length }
}

// ---------------------------------------------------------------------------
// Tempel Excel: parser TSV/CSV Indonesia (murni, tanpa menjalankan rumus).
// Kolom baku kontrak: Uraian | Satuan | Volume | Harga. Header lazim (termasuk
// Kode opsional dan Jumlah yang diabaikan-terbaca) dipetakan bila baris pertama
// dikenali sebagai header; tanpa header, 5 kolom dibaca Kode|Uraian|Sat|Vol|Harga.
// ---------------------------------------------------------------------------
export interface RabPasteRow {
  line: number; code: string; codeProvided: boolean
  desc: string; unit: string; unitRaw: string
  volRaw: string; priceRaw: string; vol: number | null; price: number | null; amount: number | null
  errors: string[]; warnings: string[]
}
export interface RabPasteResult {
  rows: RabPasteRow[]
  headerSkipped: boolean
  headerNote: string
  validCount: number
  errorCount: number
  total: number
  sectionPath: string
  canApply: boolean
  blockers: string[]
}

function rabSplitLine(line: string): { cells: string[]; sep: string | null } {
  const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : line.includes(',') ? ',' : null
  if (!sep) return { cells: [line.trim()], sep: null }
  return { cells: line.split(sep).map((c) => {
    let t = c.trim()
    if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) t = t.slice(1, -1).trim()
    return t
  }), sep }
}
const HEADER_WORDS: Record<string, string> = {
  kode: 'code', code: 'code', uraian: 'desc', nama: 'desc', deskripsi: 'desc', pekerjaan: 'desc',
  satuan: 'unit', sat: 'unit', unit: 'unit', volume: 'vol', vol: 'vol', qty: 'vol', kuantitas: 'vol', jumlahvol: 'vol',
  harga: 'price', hargasatuan: 'price', price: 'price', jumlah: 'amount', amount: 'amount', total: 'amount',
}
function rabHeaderKey(cell: string): string {
  const k = String(cell ?? '').toLowerCase().replace(/[^a-z]/g, '')
  return HEADER_WORDS[k] ?? ''
}
export function proposePasteCodes(project: RabProject, sectionPath: string, count: number): string[] {
  const items: any[] = project?.items ?? []
  const used = new Set(items.map((i) => String(i?.code ?? '').trim().toLowerCase()).filter(Boolean))
  const inSection = items.filter((i) => {
    const g = String(i?.group ?? '')
    return sectionPath && (g === sectionPath || g.startsWith(sectionPath + ' > '))
  })
  // Kelompokkan kode seksi menurut awalan sebelum angka akhir (mis. "1." dari 1.01, "SEL-..-" dari ..-43).
  const groups = new Map<string, { prefix: string; max: number; width: number; n: number }>()
  for (const it of inSection) {
    const code = String(it?.code ?? '')
    const m = /^(.*?)(\d+)$/.exec(code)
    if (!m) continue
    const g = groups.get(m[1]) ?? { prefix: m[1], max: 0, width: 0, n: 0 }
    g.max = Math.max(g.max, parseInt(m[2], 10)); g.width = Math.max(g.width, m[2].length); g.n += 1
    groups.set(m[1], g)
  }
  let prefix: string; let start: number; let width: number
  if (groups.size) {
    let best = [...groups.values()].sort((a, b) => b.n - a.n || b.max - a.max)[0]
    prefix = best.prefix; start = best.max + 1; width = Math.max(2, best.width)
  } else {
    const stem = rabLastSegment(sectionPath).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 10).replace(/-+$/g, '') || 'ITEM'
    prefix = stem + '-'; start = 1; width = 2
  }
  const out: string[] = []
  let n = start
  while (out.length < count) {
    const cand = prefix + String(n).padStart(width, '0')
    n += 1
    if (!used.has(cand.toLowerCase())) { used.add(cand.toLowerCase()); out.push(cand) }
  }
  return out
}

export function parseRabPaste(text: string, project: RabProject, sectionPath: string): RabPasteResult {
  const section = String(sectionPath ?? '')
  const blockers: string[] = []
  if (!section) blockers.push('Tidak ada bab aktif — pilih bab di grid dulu, baru tempel diterapkan ke bab itu.')
  const known = rabKnownUnitKeys(project)
  const lines = String(text ?? '').split(/\r\n|\n|\r/)
  let colMap: Record<string, number> | null = null
  let headerSkipped = false
  let headerNote = ''
  const rows: RabPasteRow[] = []
  let sawFirst = false
  let expectedCols: number | null = null
  lines.forEach((line, idx) => {
    if (!line.trim()) return
    const { cells, sep } = rabSplitLine(line)
    if (!sawFirst) {
      sawFirst = true
      const keys = cells.map(rabHeaderKey)
      const recognised = keys.filter(Boolean)
      if (recognised.length >= 2 && recognised.includes('desc') && (recognised.includes('vol') || recognised.includes('price'))) {
        headerSkipped = true
        colMap = {}
        keys.forEach((k, i) => { if (k && colMap![k] === undefined) colMap![k] = i })
        expectedCols = cells.length
        const missing = (['desc', 'unit', 'vol', 'price'] as const).filter((k) => colMap![k] === undefined)
        headerNote = missing.length
          ? 'Header dikenali tetapi kolom wajib hilang: ' + missing.join(', ') + '. Baris akan ditolak sampai header diperbaiki.'
          : 'Header dilewati dan dipetakan: ' + cells.join(' · ') + '.'
        if (missing.length) blockers.push(headerNote)
        return
      }
    }
    const r: RabPasteRow = {
      line: idx + 1, code: '', codeProvided: false, desc: '', unit: '', unitRaw: '',
      volRaw: '', priceRaw: '', vol: null, price: null, amount: null, errors: [], warnings: [],
    }
    let desc = '', unitRaw = '', volRaw = '', priceRaw = '', codeRaw = '', amountRaw = ''
    if (!sep) r.errors.push('pemisah kolom tidak ditemukan — salin dari Excel (Tab), gunakan ;, atau ,')
    if (colMap) {
      if (cells.length < expectedCols!) r.errors.push(`kolom kurang (${cells.length}/${expectedCols}) — samakan dengan header`)
      if (cells.length > expectedCols!) r.errors.push(`kolom berlebih (${cells.length}/${expectedCols}) — samakan dengan header`)
      desc = cells[colMap.desc] ?? ''; unitRaw = cells[colMap.unit] ?? ''
      volRaw = cells[colMap.vol] ?? ''; priceRaw = cells[colMap.price] ?? ''
      codeRaw = colMap.code !== undefined ? (cells[colMap.code] ?? '') : ''
      amountRaw = colMap.amount !== undefined ? (cells[colMap.amount] ?? '') : ''
    } else if (cells.length === 4) {
      ;[desc, unitRaw, volRaw, priceRaw] = cells
    } else if (cells.length === 5) {
      ;[codeRaw, desc, unitRaw, volRaw, priceRaw] = cells
    } else if (sep) {
      r.errors.push(cells.length < 4
        ? `kolom kurang (${cells.length}/4) — perlu Uraian, Satuan, Volume, Harga`
        : `kolom berlebih (${cells.length}/4) — perlu 4 kolom Uraian|Satuan|Volume|Harga atau 5 dengan Kode di depan`)
      desc = cells[0] ?? ''; unitRaw = cells[1] ?? ''; volRaw = cells[2] ?? ''; priceRaw = cells[3] ?? ''
    }
    const isFormula = (s: string) => s.trim().startsWith('=')
    r.desc = desc.trim()
    r.unitRaw = unitRaw.trim()
    r.volRaw = volRaw.trim(); r.priceRaw = priceRaw.trim()
    r.codeProvided = codeRaw.trim() !== ''
    if (!r.desc) r.errors.push('uraian kosong')
    if (isFormula(r.volRaw) || isFormula(r.priceRaw) || isFormula(r.desc)) r.errors.push('rumus tidak dijalankan — tempel nilai hasilnya dari Excel')
    if (!r.unitRaw) r.errors.push('satuan kosong')
    else {
      r.unit = rabUnitDisplay(r.unitRaw)
      if (!known.has(rabUnitKey(r.unitRaw))) r.errors.push(`satuan tidak dikenal: “${r.unitRaw}” — gunakan satuan pada proyek/umum (m², m³, kg, ls, unit, …)`)
    }
    const vol = parseAngka(r.volRaw)
    if (vol == null) r.errors.push(`volume tidak valid: “${r.volRaw}” — contoh: 120 atau 18,50`)
    else if (vol < 0) r.errors.push(`volume negatif tidak diterima: “${r.volRaw}”`)
    else if (vol === 0) r.errors.push('volume harus lebih dari 0 untuk item tempelan baru')
    else r.vol = vol
    const price = parseRupiah(r.priceRaw)
    if (price == null) r.errors.push(`harga tidak valid: “${r.priceRaw}” — contoh: 15000, 15.000, atau 140000,50`)
    else if (price === 0) { r.price = 0; r.warnings.push('harga nol — belum terverifikasi') }
    else r.price = price
    if (r.vol != null && r.price != null) r.amount = r.vol * r.price
    if (amountRaw.trim() && r.amount != null) {
      const j = parseAngka(amountRaw)
      if (j != null && Math.abs(j - r.amount) > 0.005) r.warnings.push(`Jumlah tempelan (${amountRaw}) berbeda dari Volume×Harga — yang dipakai Volume×Harga = ${formatRupiah(r.amount)}`)
    }
    ;(r as any).__codeRaw = codeRaw.trim()
    rows.push(r)
  })
  // Kode: dari tempelan bila ada, selain itu usulan berurutan pada bab aktif.
  const needProposal = rows.filter((r) => !(r as any).__codeRaw).length
  const proposals = needProposal && section ? proposePasteCodes(project, section, needProposal) : []
  let pIdx = 0
  const usedCodes = new Set<string>((project?.items ?? []).map((i: any) => String(i?.code ?? '').trim().toLowerCase()).filter(Boolean))
  const seenBatch = new Set<string>()
  for (const r of rows) {
    const rawCode = String((r as any).__codeRaw ?? '')
    if (rawCode) {
      r.code = rawCode
      if (cariIndeksByCode(project?.items ?? [], rawCode) >= 0) r.errors.push(`kode ${rawCode} sudah dipakai`)
    } else {
      r.code = proposals[pIdx++] ?? '—'
      if (!section) r.errors.push('tidak ada bab aktif untuk kode usulan')
    }
    const lk = r.code.toLowerCase()
    if (seenBatch.has(lk)) r.errors.push(`kode ${r.code} ganda dalam tempelan`)
    seenBatch.add(lk)
    delete (r as any).__codeRaw
  }
  const valid = rows.filter((r) => !r.errors.length)
  const total = valid.reduce((s, r) => s + (r.amount ?? 0), 0)
  const errorCount = rows.length - valid.length
  if (!section) blockers.push('Pilih bab aktif di grid sebelum menerapkan tempelan.')
  return {
    rows, headerSkipped, headerNote, validCount: valid.length, errorCount, total,
    sectionPath: section, canApply: rows.length > 0 && errorCount === 0 && !blockers.length, blockers,
  }
}

export function buildPasteItems(result: RabPasteResult): Record<string, any>[] {
  return result.rows.map((r) => ({
    id: (globalThis.crypto as any)?.randomUUID?.() ?? `tempel-${r.line}-${Math.random().toString(36).slice(2, 10)}`,
    name: r.desc, code: r.code, group: result.sectionPath, unit: r.unit, location: '',
    analysis: '', price: r.price ?? 0, source: 'Manual',
    details: [{ qty: r.vol ?? 0, location: '', note: 'Tempel Excel' }],
    readings: [], override_qty: null, reason: '', weekly: [], predecessor: '', rap: 0, rules: [], bars: [],
  }))
}

const CONTOH_LABEL = 'DATA UJI LOKAL — contoh tempel, bukan data proyek. Hapus/perbaiki baris yang tidak dipakai sebelum Terapkan.'
const CONTOH_SATUAN = ['m2', 'm3', 'kg', 'unit']
export function rabPasteSample(): string {
  const lines: string[] = []
  for (let i = 1; i <= 20; i++) {
    lines.push([`Pekerjaan contoh tempel ${String(i).padStart(2, '0')}`, CONTOH_SATUAN[(i - 1) % 4], String(i), String(i * 1000)].join('\t'))
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Komponen dialog.
// ---------------------------------------------------------------------------
function useRabDialog(openerFallbackKey: string, onClose: () => void) {
  const openerRef = useRef<HTMLElement | null>(null)
  if (openerRef.current === null) {
    openerRef.current = (typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null)
  }
  const closeRef = useRef(onClose); closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRef.current() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      const el = openerRef.current
      if (el && document.contains(el) && typeof el.focus === 'function') el.focus()
      else if (openerFallbackKey) {
        const row = document.querySelector(`[data-item-id="${openerFallbackKey}"]`) as HTMLElement | null
        row?.scrollIntoView?.({ block: 'center' })
      }
    }
  }, [openerFallbackKey])
}

function AhspDialog({ project, selection, onTransact, onClose }: Omit<RabInputProps, 'kind'>) {
  const item = rabItemOf(project, selection)
  const analyses: any[] = project?.analyses ?? []
  const resources: any[] = project?.resources ?? []
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const [msg, setMsg] = useState('')
  const [applying, setApplying] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const itemUnit = String(item?.unit ?? '')
  const rows = useMemo(
    () => rankAhspCandidates(analyses, q, itemUnit, String(item?.analysis ?? '')),
    [analyses, q, itemUnit, item?.analysis])
  const health = useMemo(() => { try { return priceHealth(resources, analyses) } catch { return null } }, [resources, analyses])
  const proyekTarifAktif = Boolean((project?.overhead || 0) || (project?.profit || 0))
  useEffect(() => { setHi(0) }, [q])
  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 30); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (hi > rows.length - 1) setHi(Math.max(0, rows.length - 1))
  }, [rows.length, hi])
  const aktif = rows[hi] ?? null
  const preview = useMemo(
    () => (aktif ? computeAhspPreview(aktif.analysis, resources, proyekTarifAktif) : null),
    [aktif, resources, proyekTarifAktif])
  const terkunci = Boolean(project?.rates_locked)
  const terproteksi = Boolean(item && ((item.readings?.length ?? 0) > 0 || (item.bars?.length ?? 0) > 0))

  const terapkan = (row: RabAhspRow | null) => {
    if (applying || !row || !item) return
    if (terkunci) { setMsg('Harga terkunci pada proyek — buka kunci harga di pengaturan proyek dulu. Dialog tetap terbuka; tidak ada data berubah.'); return }
    if (!row.compatible) {
      setMsg(`AHSP ${row.analysis.code} bersatuan ${row.analysis.unit || '—'} sedangkan item bersatuan ${itemUnit || '—'} — tidak diterapkan. Pilih AHSP se-satuan.`); return
    }
    setApplying(true)
    let ok = false
    try { ok = onTransact({ kind: 'set-analysis', itemKey: selection.itemKey || String(item.id ?? ''), analysisCode: String(row.analysis.code) }) }
    catch { ok = false }
    setApplying(false)
    if (ok) onClose()
    else setMsg('Transaksi ditolak — AHSP tidak diterapkan. Periksa kunci harga/proteksi item, lalu coba lagi atau Batal.')
  }
  const statusTeks = (a: any) => {
    const h = health?.byKodeAnalisis?.get(String(a?.code ?? ''))
    return h ? h.status : ''
  }

  if (!item) {
    return (
      <div className="rab-in-dlg" role="dialog" aria-modal="true" aria-labelledby="rab-in-ahsp-title">
        <header className="rab-in-head"><h3 id="rab-in-ahsp-title">Pilih harga AHSP</h3></header>
        <div className="rab-in-body"><p role="alert">Pilih item di grid dulu — AHSP diterapkan ke item aktif. Dialog ini tidak mengubah data apa pun.</p></div>
        <footer className="rab-in-foot"><button type="button" className="rab-in-btn" onClick={onClose} autoFocus>Tutup</button></footer>
      </div>
    )
  }
  return (
    <div className="rab-in-dlg rab-in-dlg-ahsp" role="dialog" aria-modal="true" aria-labelledby="rab-in-ahsp-title">
      <header className="rab-in-head">
        <h3 id="rab-in-ahsp-title">Pilih harga AHSP — {item.code || 'item'} · {item.name || ''} ({itemUnit || 'satuan kosong'})</h3>
        <div className="rab-in-sub">
          Cari kode, sebagian kode, uraian, atau sinonim. ↑/↓ memilih · Enter menerapkan AHSP se-satuan · Esc batal tanpa perubahan.
          {terkunci && <span className="rab-in-warn"> Harga proyek terkunci — penerapan dinonaktifkan.</span>}
          {terproteksi && <span className="rab-in-warn"> Item ini tertaut model/BBS — penolakan dapat terjadi dari proteksi sumber.</span>}
        </div>
      </header>
      <div className="rab-in-body rab-in-ahsp-body">
        <div className="rab-in-ahsp-main">
          <input
            ref={inputRef} type="search" className="rab-in-search" data-rab-ahsp-search
            aria-label="Saring AHSP berdasarkan kode, uraian, atau sinonim"
            placeholder="Saring kode / uraian / sinonim, lalu ↑ ↓ dan Enter …"
            value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(rows.length - 1, h + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) }
              else if (e.key === 'Enter') { e.preventDefault(); terapkan(aktif) }
            }}
          />
          <div className="rab-in-ahsp-list" data-rab-ahsp-list role="listbox" aria-label="Daftar AHSP" aria-live="polite">
            {!rows.length && <p className="rab-in-empty">Tidak ada AHSP cocok untuk “{q}”. Ubah kata saringan.</p>}
            {rows.slice(0, 60).map((row, i) => {
              const a = row.analysis
              const st = statusTeks(a)
              return (
                <button
                  key={String(a.code)} type="button" role="option" aria-selected={i === hi}
                  className={'rab-in-ahsp-row' + (i === hi ? ' on' : '') + (!row.compatible ? ' off' : '')}
                  onMouseEnter={() => setHi(i)} onClick={() => terapkan(row)}
                  title={row.compatible ? String(a.code) : `Satuan beda: AHSP ${a.unit || '—'} vs item ${itemUnit || '—'}`}>
                  <span className="rab-in-ahsp-code">{a.code}</span>
                  <span className="rab-in-ahsp-name">{a.name || '—'}{row.isCurrent ? ' · terpakai kini' : ''}</span>
                  <span className="rab-in-ahsp-unit">{a.unit || '—'}</span>
                  <span className="rab-in-ahsp-st">{st || '—'}{row.compatible ? '' : ' · satuan beda'}</span>
                </button>
              )
            })}
            {rows.length > 60 && <p className="rab-in-empty">Menampilkan 60 dari {rows.length} hasil — persempit saringan.</p>}
          </div>
          <p className="rab-in-live" role="status" aria-live="polite">
            {aktif ? `${aktif.analysis.code} — ${aktif.analysis.name || ''} · ${aktif.analysis.unit || '—'}${aktif.compatible ? '' : ' · SATUAN BEDA, tidak dapat diterapkan'}` : 'Belum ada AHSP terpilih.'}
          </p>
          {msg && <p className="rab-in-msg" role="alert">{msg}</p>}
        </div>
        <aside className="rab-in-ahsp-preview" data-rab-ahsp-preview aria-label="Pratinjau AHSP terpilih">
          <h4>Pratinjau dari pustaka proyek</h4>
          {!aktif || !preview ? <p className="rab-in-empty">Pilih AHSP untuk melihat komponen dan harga satuan.</p> : (
            <>
              <p className="rab-in-prevline"><b>{aktif.analysis.code}</b> · {aktif.analysis.name || '—'} · per {aktif.analysis.unit || '—'}</p>
              <p className="rab-in-prevline">Harga satuan terhitung: <b>{preview.hsp != null ? formatRupiah(preview.hsp) : 'belum dapat dihitung (komponen hilang/tak valid)'}</b>
                {statusTeks(aktif.analysis) ? ` · status: ${statusTeks(aktif.analysis)}` : ''}</p>
              <div className="rab-in-prevscroll">
                {preview.lines.length ? preview.lines.map((l, i) => (
                  <div key={i} className="rab-in-prevrow">
                    <span>{l.code} · {l.name || (l.missing ? 'kode belum ada di pustaka' : '—')}</span>
                    <b>{l.missing ? 'hilang' : `${fmtQty(l.coef)}${l.divisor && l.divisor !== 1 ? ' ÷ ' + fmtQty(l.divisor) : ''} × ${formatRupiah(l.price ?? NaN)}${l.zero ? ' · harga nol' : ''} = ${l.amount != null ? formatRupiah(l.amount) : '—'}`}</b>
                  </div>
                )) : <p className="rab-in-empty">AHSP ini belum memiliki komponen.</p>}
              </div>
              {preview.missingCodes.length > 0 && <p className="rab-in-warn" role="alert">Komponen hilang: {preview.missingCodes.join(', ')} — harga di atas belum lengkap.</p>}
              {preview.zeroCount > 0 && <p className="rab-in-warn">Ada {preview.zeroCount} komponen aktif berharga nol — ditandai, bukan dianggap gratis.</p>}
              <p className="rab-in-empty">Pratinjau baca-saja dari project.analyses/resources. Penerapan hanya menautkan kode AHSP; total dihitung ulang sesudah simpan.</p>
            </>
          )}
        </aside>
      </div>
      <footer className="rab-in-foot">
        <button type="button" className="rab-in-btn" onClick={onClose}>Batal (Esc)</button>
        <button type="button" className="rab-in-btn rab-in-primary" data-action="ahsp-apply"
          disabled={!aktif || !aktif.compatible || terkunci || applying} onClick={() => terapkan(aktif)}>
          {applying ? 'Menerapkan…' : 'Terapkan AHSP terpilih'}
        </button>
      </footer>
    </div>
  )
}

function PasteDialog({ project, selection, onTransact, onClose }: Omit<RabInputProps, 'kind'>) {
  const sectionPath = rabSectionOf(project, selection)
  const [text, setText] = useState('')
  const [applying, setApplying] = useState(false)
  const [msg, setMsg] = useState('')
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  useEffect(() => { const t = setTimeout(() => areaRef.current?.focus(), 30); return () => clearTimeout(t) }, [])
  const result = useMemo(() => parseRabPaste(text, project, sectionPath), [text, project, sectionPath])
  const babLabel = sectionPath ? `Bab aktif: ${rabLastSegment(sectionPath)} (${sectionPath})` : ''
  const tampil = result.rows.slice(0, 20)

  const terapkan = () => {
    if (applying || !result.canApply) return
    setApplying(true)
    let ok = false
    try { ok = onTransact({ kind: 'add-items-batch', sectionPath, items: buildPasteItems(result) }) }
    catch { ok = false }
    setApplying(false)
    if (ok) onClose()
    else setMsg('Transaksi batch ditolak — tidak ada baris yang masuk. Periksa pratinjau lalu coba lagi, atau Batal (Esc) untuk keluar tanpa perubahan.')
  }
  const isiContoh = () => { setText(rabPasteSample()); setMsg(CONTOH_LABEL) }
  const salinContoh = async () => {
    try { await navigator.clipboard.writeText(rabPasteSample()); setMsg('Contoh 20 baris disalin ke papan klip — tempel (Ctrl+V) di Excel atau di kotak tempel. Itu data uji lokal, bukan data proyek.') }
    catch { setText(rabPasteSample()); setMsg('Salin otomatis tidak tersedia — contoh dimuat ke kotak tempel sebagai data uji lokal. Periksa pratinjau sebelum Terapkan.') }
  }

  return (
    <div className="rab-in-dlg" role="dialog" aria-modal="true" aria-labelledby="rab-in-paste-title">
      <header className="rab-in-head">
        <h3 id="rab-in-paste-title">Tempel Excel — pratinjau sebelum simpan</h3>
        <div className="rab-in-sub">
          Salin dari Excel: <b>Uraian · Satuan · Volume · Harga satuan</b> (Tab; ; dan , juga diterima, header lazim dipetakan).
          Semua baris divalidasi dulu — rumus tidak dijalankan dan nominal tidak diubah diam-diam.
          Terapkan satu kali sebagai satu batch (satu Ctrl+Z di shell membatalkan seluruh batch). Esc/Batal = tanpa perubahan.
          {result.headerNote && <span> {result.headerNote}</span>}
        </div>
      </header>
      <div className="rab-in-body">
        <label className="rab-in-lab" htmlFor="rab-in-paste-text">Kotak tempel — volume koma desimal (1,50), harga titik ribuan (15.000)</label>
        <textarea
          id="rab-in-paste-text" ref={areaRef} className="rab-in-area" rows={5} spellcheck={false}
          aria-label="Kotak tempel data Excel" aria-invalid={result.errorCount > 0 || undefined}
          placeholder={'Tempel baris Excel di sini (Ctrl+V)…\nPembersihan lahan\tm2\t120\t15.000'}
          value={text}
          onChange={(e) => { setText(e.target.value); setMsg('') }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); terapkan() }
          }}
        />
        <div className="rab-in-btns">
          <button type="button" className="rab-in-btn" onClick={isiContoh} title="Isi kotak tempel dengan 20 baris contoh uji lokal">Isi contoh uji 20 baris</button>
          <button type="button" className="rab-in-btn" onClick={salinContoh} title="Salin contoh uji ke papan klip">Salin contoh</button>
          <span className="rab-in-bab" role="status" aria-live="polite">{babLabel || 'Belum ada bab aktif — pilih bab di grid dulu.'}</span>
        </div>
        {result.blockers.map((b, i) => <p key={i} className="rab-in-msg" role="alert">{b}</p>)}
        {msg && <p className="rab-in-msg" role="status">{msg}</p>}
        <div className={'rab-in-summary' + (result.errorCount ? ' haserr' : '')} role="status" aria-live="polite">
          {!result.rows.length
            ? 'Belum ada data — tempel baris atau klik “Isi contoh uji 20 baris”.'
            : result.errorCount
              ? `${result.validCount} baris siap, ${result.errorCount} baris SALAH (lihat kolom Status). Perbaiki semua baris dulu — Terapkan nonaktif agar tidak ada jumlah keliru yang masuk.`
              : `${result.validCount} baris lolos validasi${result.headerSkipped ? ' (header dilewati)' : ''} · Jumlah batch (Volume×Harga) ${formatRupiah(result.total)} · masuk ke bab aktif. Nominal tempelan tidak diubah; total proyek dihitung ulang sesudah simpan.`}
        </div>
        <div className="rab-in-prevscroll" data-paste-preview>
          <table className="rab-in-prev" aria-label="Pratinjau baris tempel">
            <thead><tr><th>Kode*</th><th>Uraian</th><th>Sat.</th><th>Volume</th><th>Harga</th><th>Jumlah</th><th>Status</th></tr></thead>
            <tbody>
              {tampil.map((r, i) => (
                <tr key={i} className={r.errors.length ? 'badrow' : ''}>
                  <td>{r.code}{r.codeProvided ? '' : '*'}</td>
                  <td>{r.desc || '—'}</td><td>{r.unit || r.unitRaw || '—'}</td>
                  <td>{r.vol != null ? fmtQty(r.vol) : (r.volRaw || '—')}</td>
                  <td>{r.price != null ? formatRupiah(r.price) : (r.priceRaw || '—')}</td>
                  <td>{r.amount != null ? formatRupiah(r.amount) : '—'}</td>
                  <td className={r.errors.length ? 'bad' : 'ok'}>
                    {r.errors.length ? 'Salah: ' + r.errors.join(' ') : 'Siap'}
                    {!r.errors.length && r.warnings.length ? ' · Perhatian: ' + r.warnings.join(' ') : ''}
                  </td>
                </tr>
              ))}
              {!tampil.length && <tr><td colSpan={7} className="rab-in-empty">Belum ada baris untuk dipratinjau.</td></tr>}
              {result.rows.length > 20 && (
                <tr><td colSpan={7} className="rab-in-empty">… dan {result.rows.length - 20} baris lagi tidak ditampilkan pada pratinjau ini (tetap divalidasi penuh sebelum diterapkan).</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="rab-in-hint">*Kode tanpa tanda dari tempelan dipakai apa adanya; kode usulan (*) dibuat berurutan pada bab aktif dan diperiksa unik. Tempel teks biasa ke sel grid tetap berlaku di luar dialog ini — pemisah di sini khusus kotak tempel batch.</p>
      </div>
      <footer className="rab-in-foot">
        <button type="button" className="rab-in-btn" onClick={onClose}>Batal — jangan terapkan (Esc)</button>
        <button type="button" className="rab-in-btn rab-in-primary" data-action="paste-apply"
          disabled={!result.canApply || applying} onClick={terapkan}>
          {applying ? 'Menerapkan…' : 'Terapkan ke bab aktif'}
        </button>
      </footer>
    </div>
  )
}

export default function RabInput(props: RabInputProps): JSX.Element | null {
  useRabDialog(String(props.selection?.itemKey ?? ''), props.onClose)
  if (!props.project) return null
  return (
    <div className="rab-in-overlay" data-rab-input data-input-kind={props.kind}>
      {props.kind === 'ahsp'
        ? <AhspDialog project={props.project} selection={props.selection} onTransact={props.onTransact} onClose={props.onClose} />
        : <PasteDialog project={props.project} selection={props.selection} onTransact={props.onTransact} onClose={props.onClose} />}
    </div>
  )
}
