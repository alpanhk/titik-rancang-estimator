import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { RabProject, RabComputedRow, RabSelection, RabActions } from './RabTypes'
import { formatRupiah, formatSelisihRupiah, parseAngka, parseRupiah } from './money'
import { parseItemBadges, isInBranch, buildWbsTree, findNode, NO_GROUP, auditRingkasan } from './WbsModel'
import { rabWbsPetaCaption, rabWbsSubtotalCabang, rabWbsSegmenTerakhir } from './RabWbs'
import { rabBolehEditField } from './RabEdit'
import { tujuanEditRab } from './priceHealth'
import './RabDetail.css'

// Panel detail bawah-kiri R13 (Kontrak13 §4.4): tab Data/Rincian/Limbah/
// Sertifikat mengikuti satu seleksi SHELL, plus grafik biaya nyata dari
// rows[].amount. Semua angka volume/harga/jumlah adalah hasil hitung proyek
// (rows) apa adanya — panel ini tidak menghitung ulang total, tidak menambah
// overhead, dan tidak mengubah bacaan BIM. Tulis hanya lewat transaksi
// RabActions.onTransact; field kompleks diarahkan ke halaman/editor lama.

export interface RabDetailProps {
  project: RabProject; rows: RabComputedRow[]; selection: RabSelection
  actions: RabActions // onTransact, onNavigateItem, onOpenLegacy
  selectionVisible?: boolean
  visibleItemKeys?: string[] | null
  initialTab?: string
  onTabChange?: (tab: string) => void
  onOpenAdvanced?: (idx: number, route?: any) => void
  // Kontrak SHELL Recap13: konteks klik grid terakhir — '' = akar (rekap proyek),
  // string path penuh = bab/subbab (rekap cabang), null/undefined = item biasa.
  pickedGroup?: string | null
  // c hasil perhitungan backend utuh (direct/total/items/…); angka rekap akar
  // diambil dari sini bila tersedia, tidak dihitung ulang dari tarif hardcode.
  projectTotals?: any
}

interface RecapBar {
  key: string; label: string; title: string; amount: number | null
  targetIdx: number; sort: number; isSection: boolean; sectionPath?: string
}

type DetailTab = 'data' | 'rincian' | 'limbah' | 'sertifikat'
const TABS: { key: DetailTab; label: string }[] = [
  { key: 'data', label: 'Data' },
  { key: 'rincian', label: 'Rincian' },
  { key: 'limbah', label: 'Limbah' },
  { key: 'sertifikat', label: 'Sertifikat' },
]
const MAX_BARS = 16

const arr = (v: any): any[] => (Array.isArray(v) ? v : [])
const finite = (v: any): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const fmtQty = (n: any): string => {
  const v = finite(typeof n === 'number' ? n : Number(n))
  return v === null ? '—' : v.toLocaleString('id-ID', { maximumFractionDigits: 4 })
}
const keyOf = (item: any, idx: number) => (item?.id ? String(item.id) : `__rab_${idx}`)

// Cermin Pages.tsx `source(i)` R12 — satu definisi label asal, bukan klasifikasi kedua.
function labelSumber(item: any): string {
  if (!item) return '—'
  const details = arr(item.details), readings = arr(item.readings), bars = arr(item.bars)
  if (item.override_qty != null) return 'Koreksi'
  if (bars.length) return 'Pembesian'
  if (readings.length) return details.length ? 'Campuran' : 'Revit'
  if (details.some((d: any) => typeof d?.note === 'string' && d.note.includes(' = '))) return 'Rumus'
  return 'Manual'
}

// Cermin BoqRab `boqElementId` — identitas elemen terbaca pertama pada bacaan.
function elementIdOf(r: any): string {
  for (const raw of [r?.element_id, r?.uid, r?.key, r?.id]) {
    const id = String(raw ?? '').trim()
    if (id) return id
  }
  return ''
}

function rpSingkat(v: number): string {
  const abs = Math.abs(v)
  const potong = (x: number) => x.toLocaleString('id-ID', { maximumFractionDigits: 2 }).replace(/,\d*0$/, '').replace(/,$/, '')
  if (abs >= 1e9) return `Rp${potong(v / 1e9)} M`
  if (abs >= 1e6) return `Rp${potong(v / 1e6)} jt`
  if (abs >= 1e3) return `Rp${potong(v / 1e3)} rb`
  return formatRupiah(v)
}

export default function RabDetail(props: RabDetailProps): JSX.Element {
  const { project, rows, selection, actions } = props
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const rowsArr: any[] = Array.isArray(rows) ? rows : []
  const sel: RabSelection = selection || { itemKey: '', itemIndex: -1, sectionPath: '', detailIndex: -1, elementId: '', origin: 'grid' }

  // Resolusi seleksi: itemKey stabil didahulukan; itemIndex hanya cadangan
  // bila kunci cocok/kosong (sesudah hapus, indeks bergeser ke tetangga).
  let idx = -1
  if (sel.itemKey) idx = items.findIndex((it: any, i: number) => keyOf(it, i) === sel.itemKey)
  if (idx < 0 && sel.itemIndex >= 0 && sel.itemIndex < items.length) {
    if (!sel.itemKey || keyOf(items[sel.itemIndex], sel.itemIndex) === sel.itemKey) idx = sel.itemIndex
  }
  const item: any = idx >= 0 ? items[idx] : null
  const itemKey = item ? keyOf(item, idx) : ''
  const row: any = idx >= 0 ? rowsArr[idx] || {} : {}
  const qty = finite(row.qty), hsp = finite(row.hsp), amount = finite(row.amount)
  const unit = String(item?.unit || '')
  const details: any[] = arr(item?.details)
  const readings: any[] = arr(item?.readings)
  const bars: any[] = arr(item?.bars)
  const locked = !!project?.rates_locked
  // Cermin Editor.tsx `protectedVolume` — sumber BIM/koreksi/rumus/BBS dijaga.
  const protectedVolume = !!item && (
    readings.length > 0 || item?.override_qty != null ||
    details.some((d: any) => typeof d?.note === 'string' && d.note.includes(' = ')) ||
    bars.some((b: any) => b?.key || b?.stale)
  )
  // Guard tunggal RabEdit (dipakai GRID/SHELL): terproteksi menolak semua field;
  // terkunci menolak identitas/harga tetapi rincian volume manual tetap boleh.
  const canEditItemFields = !!item && rabBolehEditField(project, item, 'name').ok
  const canEditDetails = !!item && rabBolehEditField(project, item, 'detail').ok
  const analysisCode = item?.analysis ? String(item.analysis) : ''
  const analysis = analysisCode ? arr(project?.analyses).find((a: any) => a?.code === analysisCode) : null
  const badges = item ? parseItemBadges(item) : null

  // ----- Mode rekap (Recap13): pickedGroup string = akar '' / bab path penuh.
  // Angka akar dari projectTotals (c mesin) bila ada; turunan rekap mengikuti
  // kontrak laporan Rust (reports.rs Rekapitulasi RAB) lewat auditRingkasan
  // WbsModel — tarif selalu dari profil proyek, tidak pernah hardcode.
  const pickedGroup = props.pickedGroup
  const recapMode = typeof pickedGroup === 'string'
  const rootMode = recapMode && pickedGroup === ''
  const pickedPath = recapMode ? String(pickedGroup) : ''
  const finOverhead = finite(project?.overhead) ?? 0
  const finProfit = finite(project?.profit) ?? 0
  const finSmkk = finite(project?.smkk) ?? 0
  const finTax = finite(project?.tax) ?? 0
  const finRounding = finite(project?.rounding) ?? 0
  const finRoundDown = project?.round_down === true
  const amountsNum = useMemo(() => items.map((_: any, i: number) => finite(rowsArr[i]?.amount) ?? 0), [items, rowsArr])
  const tree = useMemo(() => buildWbsTree(items, amountsNum), [items, amountsNum])
  const captions = useMemo(() => rabWbsPetaCaption(tree), [tree])
  const ringkas = useMemo(
    () => auditRingkasan(items, rowsArr, { profit: finProfit, overhead: finOverhead, smkk: finSmkk, tax: finTax, rounding: finRounding, roundDown: finRoundDown }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, rowsArr, finProfit, finOverhead, finSmkk, finTax, finRounding, finRoundDown],
  )
  const totalsC: any = props.projectTotals
  const cDirect = finite(totalsC?.direct)
  const cTotal = finite(totalsC?.total)
  const directRecap = cDirect ?? ringkas.direct
  const overheadAmt = (directRecap * finOverhead) / 100
  const profitAmt = (directRecap * finProfit) / 100
  const subtotalRecap = directRecap * (1 + (finOverhead + finProfit) / 100) + finSmkk
  const exclRecap = ringkas.nonppnDirect
  const taxBaseRecap = subtotalRecap - exclRecap
  const taxAmtRecap = (taxBaseRecap * finTax) / 100
  const totalRecap = cTotal ?? ringkas.grandTotal
  const pembulatanRecap = totalRecap - (subtotalRecap + taxAmtRecap)
  const sectionName = recapMode && !rootMode
    ? (pickedPath === NO_GROUP ? '(Tanpa kelompok)' : (rabWbsSegmenTerakhir(pickedPath) || pickedPath))
    : ''
  const sectionCaption = recapMode && !rootMode ? (captions.get(pickedPath) || '') : ''
  const sectionSubtotal = recapMode && !rootMode ? rabWbsSubtotalCabang(items, amountsNum, pickedPath) : 0
  const sectionIdxs = recapMode && !rootMode
    ? items.map((it: any, i: number) => i).filter((i: number) => isInBranch(items[i]?.group, pickedPath))
    : []
  const sectionTanpaJumlah = sectionIdxs.filter((i: number) => finite(rowsArr[i]?.amount) === null).length
  const porsiRecap = recapMode && !rootMode && directRecap > 0 ? (sectionSubtotal / directRecap) * 100 : null
  const fmtPct = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : v.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%')

  const [tab, setTabState] = useState<DetailTab>(() => (TABS.some((t) => t.key === props.initialTab) ? (props.initialTab as DetailTab) : 'data'))
  const setTab = (k: DetailTab) => { setTabState(k); props.onTabChange?.(k) }
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const rootRef = useRef<HTMLElement | null>(null)
  const pendingFocus = useRef<null | { kind: 'detail-qty'; detailIndex: number } | { kind: 'add-detail' } | { kind: 'panel' }>(null)
  // Nilai yang barusan di-commit (Enter) — save SHELL asinkron, blur berikutnya
  // tidak boleh men-transact ulang nilai yang sama.
  const committed = useRef<Record<string, string>>({})

  useEffect(() => { setDraft({}); setActiveKey(null); setMsg(''); committed.current = {} }, [itemKey])
  useEffect(() => {
    const p = pendingFocus.current
    if (!p) return
    pendingFocus.current = null
    const t = setTimeout(() => {
      let el: Element | null = null
      if (p.kind === 'detail-qty') el = rootRef.current?.querySelector(`[data-detail-field="qty"][data-detail-index="${p.detailIndex}"]`) || null
      if (p.kind === 'add-detail') el = rootRef.current?.querySelector('[data-action="add-detail"]') || null
      if (p.kind === 'panel') el = rootRef.current
      if (el instanceof HTMLInputElement) { el.focus(); el.select() }
      else if (el instanceof HTMLElement) el.focus()
    }, 0)
    return () => clearTimeout(t)
    // Sengaja bergantung pada perubahan data yang membuat baris tujuan ada di DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey, details.length, tab])

  const transact = (tx: any) => { if (typeof actions?.onTransact === 'function') actions.onTransact(tx) }
  const fieldVal = (key: string, prop: string) => (activeKey === key && draft[key] !== undefined ? draft[key] : prop)
  const onFocusField = (key: string, prop: string) => () => { setActiveKey(key); setDraft((d) => ({ ...d, [key]: prop })); if (msg) setMsg('') }
  const onChangeField = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, [key]: e.target.value }))

  // Commit per-field: Enter/blur. Nilai salah ditolak di tempat, draf dipulihkan,
  // fokus tidak hilang pada Enter. Kosong/tak berubah = tanpa transaksi.
  function commitText(key: string, prop: string, raw: string, apply: (v: string) => void, contoh?: string, wajib = true) {
    const v = raw.trim()
    if (wajib && !v) { setDraft((d) => ({ ...d, [key]: prop })); setMsg(`Isian tidak boleh kosong. Nilai lama “${prop}” dipertahankan.`); return false }
    if (v === prop.trim()) { setDraft((d) => ({ ...d, [key]: v })); return true }
    if (contoh && !v) return false
    apply(v)
    committed.current[key] = raw
    setDraft((d) => ({ ...d, [key]: v }))
    return true
  }
  function fieldKeys(key: string, prop: string, commit: (raw: string) => boolean) {
    return {
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          if (!commit(e.currentTarget.value)) { e.currentTarget.focus(); e.currentTarget.select() }
        } else if (e.key === 'Escape') {
          e.preventDefault(); setDraft((d) => ({ ...d, [key]: prop })); setMsg('Draf dibatalkan — nilai lama dipulihkan.')
        }
      },
      onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
        setActiveKey(null)
        const raw = e.currentTarget.value
        if (committed.current[key] === raw) return
        if (raw.trim() !== prop.trim() && !commit(raw)) setDraft((d) => ({ ...d, [key]: prop }))
      },
    }
  }

  const bolehCode = item ? rabBolehEditField(project, item, 'code') : { ok: false, reasons: [] as string[] }
  const bolehUnit = item ? rabBolehEditField(project, item, 'unit') : { ok: false, reasons: [] as string[] }
  const commitCode = (raw: string) => commitText('code', String(item?.code ?? ''), raw, (v) => transact({ kind: 'update-item', itemKey, patch: { code: v } }))
  const commitUnit = (raw: string) => commitText('unit', String(item?.unit ?? ''), raw, (v) => transact({ kind: 'update-item', itemKey, patch: { unit: v } }))
  const commitName = (raw: string) => commitText('name', String(item?.name ?? ''), raw, (v) => transact({ kind: 'update-item', itemKey, patch: { name: v } }))
  const commitGroup = (raw: string) => commitText('group', String(item?.group ?? ''), raw, (v) => transact({ kind: 'update-item', itemKey, patch: { group: v } }))
  const commitPrice = (raw: string) => {
    const v = parseRupiah(raw)
    if (v === null) { setMsg('Harga tidak valid. Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89.'); return false }
    if (finite(item?.price) === v) { setDraft((d) => ({ ...d, price: raw })); return true }
    transact({ kind: 'update-item', itemKey, patch: { price: v } })
    committed.current.price = raw
    setDraft((d) => ({ ...d, price: raw }))
    return true
  }
  const priceProp = finite(item?.price) !== null ? String(item.price) : ''
  const priceShown = fieldVal('price', priceProp)
  const priceParsed = parseRupiah(priceShown)
  const priceHint = priceShown.trim() === ''
    ? 'Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89'
    : priceParsed !== null
      ? 'Terbaca: ' + formatRupiah(priceParsed) + (priceParsed === 0 ? ' — harga nol ditandai' : '')
      : 'Format uang tidak valid. Gunakan 140.000 atau 140000,50.'

  function commitDetail(detailIndex: number, field: 'qty' | 'location' | 'note', raw: string): boolean {
    const d = details[detailIndex] || {}
    const key = `detail:${detailIndex}:${field}`
    if (field === 'qty') {
      const v = parseAngka(raw)
      if (v === null || v < 0) { setMsg(`Sub-volume “${raw}” tidak valid. Contoh: 0,75`); return false }
      if (v === finite(d.qty)) { setDraft((s) => ({ ...s, [key]: fmtQty(v) })); return true }
      transact({ kind: 'update-detail', itemKey, detailIndex, patch: { qty: v } })
      committed.current[key] = raw
      setDraft((s) => ({ ...s, [key]: raw })); return true
    }
    const prop = String(d[field] ?? '')
    if (raw === prop) return true
    transact({ kind: 'update-detail', itemKey, detailIndex, patch: { [field]: raw } })
    committed.current[key] = raw
    setDraft((s) => ({ ...s, [key]: raw })); return true
  }

  function addDetail() {
    if (!item || !canEditDetails) return
    if (tab !== 'rincian') setTab('rincian')
    // Baris pertama mengambil volume kini (pola Simulasi/Editor) agar total
    // tidak berubah hanya karena rincian dipecah; baris berikut mulai 0.
    const first = details.length === 0
    transact({ kind: 'add-detail', itemKey, detail: { qty: first && qty !== null ? qty : 0, location: '', note: '' } })
    pendingFocus.current = { kind: 'detail-qty', detailIndex: details.length }
    setMsg(first ? 'Baris perincian pertama dibuat berisi volume kini — total tidak berubah karenanya.' : 'Baris perincian ditambahkan. Isi sub-volume baru.')
  }
  function deleteDetail(detailIndex: number) {
    if (!item || !canEditDetails) return
    transact({ kind: 'delete-detail', itemKey, detailIndex })
    const remaining = details.length - 1
    pendingFocus.current = remaining > 0
      ? { kind: 'detail-qty', detailIndex: Math.min(detailIndex, remaining - 1) }
      : { kind: 'add-detail' }
    setMsg('Baris perincian dihapus. Urungkan lewat tombol Urung di ribbon bila keliru.')
  }

  const openVolume = () => { if (typeof actions?.onOpenLegacy === 'function') actions.onOpenLegacy(1, item?.id ? { itemId: item.id } : undefined) }
  const openHargaLegacy = () => { if (typeof actions?.onOpenLegacy === 'function') actions.onOpenLegacy(2) }
  const openAhsp = () => { if (typeof actions?.onOpenInput === 'function') actions.onOpenInput('ahsp') }
  const openEditLegacy = () => {
    if (!item) return
    const rt = { itemId: item.id, kembali: 'rab' }
    if (typeof props.onOpenAdvanced === 'function') props.onOpenAdvanced(tujuanEditRab(item) === 'pembesian' ? 11 : 2, rt)
    else if (typeof actions?.onOpenLegacy === 'function') actions.onOpenLegacy(2, rt)
  }
  const canOpenAhsp = typeof actions?.onOpenInput === 'function'

  // ----- Grafik: batang Jumlah per item pada bab terpilih dari rows apa adanya.
  const chart = useMemo(() => {
    const entries = items.map((it: any, i: number) => ({
      item: it, idx: i, key: keyOf(it, i), amount: finite(rowsArr[i]?.amount),
    }))
    let pool = entries
    let ctx = 'Semua item'
    const branch = item ? String(item.group || '') : String(sel.sectionPath || '')
    if (Array.isArray(props.visibleItemKeys)) {
      const vis = new Set(props.visibleItemKeys)
      pool = entries.filter((e) => vis.has(e.key))
      ctx = 'Hasil saringan grid'
    } else if (branch) { pool = entries.filter((e) => isInBranch(e.item?.group, branch)); ctx = `Bab ${branch}` }
    else if (sel.sectionPath) { pool = entries.filter((e) => isInBranch(e.item?.group, sel.sectionPath)); ctx = `Bab ${sel.sectionPath}` }
    let shown = pool
    let windowed = false
    if (pool.length > MAX_BARS) {
      windowed = true
      const at = Math.max(0, pool.findIndex((e) => e.idx === idx))
      const start = Math.min(Math.max(0, at - Math.floor(MAX_BARS / 2)), pool.length - MAX_BARS)
      shown = pool.slice(start, start + MAX_BARS)
    }
    const max = shown.reduce((m, e) => (e.amount !== null && e.amount > m ? e.amount : m), 0)
    const poolTotal = pool.reduce((s, e) => s + (e.amount !== null && e.amount > 0 ? e.amount : 0), 0)
    const top = shown.filter((e) => e.amount === max && max > 0)[0]
    const tanpaJumlah = pool.filter((e) => e.amount === null).length
    return { pool, shown, max, poolTotal, top, ctx, windowed, tanpaJumlah }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, rowsArr, idx, sel.sectionPath, props.visibleItemKeys])

  // Batang grafik mode rekap: akar = bab tingkat 1; bab = anak langsungnya
  // (subbab teragregat `node.subtotal` + item langsung pada jalur itu).
  const useRecapChart = recapMode && !Array.isArray(props.visibleItemKeys)
  const recapBars = useMemo<RecapBar[]>(() => {
    if (!useRecapChart) return []
    const firstIdxInBranch = (path: string) => items.findIndex((it: any) => isInBranch(it?.group, path))
    const bars: RecapBar[] = []
    const barBab = (path: string, segment: string, subtotal: number, count: number) => {
      const fi = firstIdxInBranch(path)
      if (fi < 0) return
      const cap = captions.get(path) || ''
      bars.push({
        key: 'sec:' + path, label: (cap || segment || '—').slice(0, 12),
        title: `${cap ? cap + ' · ' : ''}${path === NO_GROUP ? '(Tanpa kelompok)' : segment} — ${count} item = ${formatRupiah(subtotal)}`,
        amount: finite(subtotal), targetIdx: fi, sort: fi, isSection: true, sectionPath: path,
      })
    }
    if (rootMode) {
      for (const node of tree) barBab(node.path, node.path === NO_GROUP ? '(Tanpa kelompok)' : node.segment, node.subtotal, node.count)
    } else {
      const node = findNode(tree, pickedPath)
      if (node) for (const ch of node.children) barBab(ch.path, ch.segment, ch.subtotal, ch.count)
      items.forEach((it: any, i: number) => {
        const langsung = pickedPath === NO_GROUP ? !String(it?.group || '') : String(it?.group || '') === pickedPath
        if (!langsung) return
        bars.push({
          key: keyOf(it, i), label: String(it?.code || '—'),
          title: `${it?.code || '—'} · ${it?.name || '—'} = ${finite(rowsArr[i]?.amount) !== null ? formatRupiah(finite(rowsArr[i]?.amount) as number) : 'belum ada jumlah pada hitungan proyek'}`,
          amount: finite(rowsArr[i]?.amount), targetIdx: i, sort: i, isSection: false,
        })
      })
      bars.sort((a, b) => a.sort - b.sort)
    }
    return bars
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useRecapChart, rootMode, tree, captions, pickedPath, items, rowsArr])
  const recapBarsShown = recapBars.slice(0, MAX_BARS)
  const recapMax = recapBarsShown.reduce((m, b) => (b.amount !== null && b.amount > m ? b.amount : m), 0)
  const pickRecapBar = (b: RecapBar) => {
    const target = items[b.targetIdx]
    if (!target) return
    const k = keyOf(target, b.targetIdx)
    if (typeof actions?.onNavigateItem === 'function') actions.onNavigateItem(k)
    else if (typeof actions?.onSelect === 'function') {
      actions.onSelect({ itemKey: k, itemIndex: b.targetIdx, sectionPath: String(target?.group || ''), detailIndex: -1, elementId: '', origin: 'detail' })
    }
  }

  const pickChart = (e: { key: string; idx: number; item: any }) => {
    if (typeof actions?.onNavigateItem === 'function') actions.onNavigateItem(e.key)
    else if (typeof actions?.onSelect === 'function') {
      actions.onSelect({ itemKey: e.key, itemIndex: e.idx, sectionPath: String(e.item?.group || ''), detailIndex: -1, elementId: '', origin: 'detail' })
    }
  }

  // Ringkasan jumlah isian rincian manual — label tampilan, bukan volume resmi
  // bila ada bacaan/BBS/koreksi (anti hitung ganda).
  const manualSum = details.reduce((s: number, d: any) => s + (finite(d?.qty) ?? 0), 0)
  const hasManualQty = details.some((d: any) => finite(d?.qty) !== null)
  const protectedReasons: string[] = []
  if (readings.length) protectedReasons.push('bacaan model (BIM)')
  if (item?.override_qty != null) protectedReasons.push('koreksi volume')
  if (details.some((d: any) => typeof d?.note === 'string' && d.note.includes(' = '))) protectedReasons.push('rumus pada rincian')
  if (bars.length) protectedReasons.push('daftar potong BBS')

  const scanLimbah = item ? Object.entries(item).filter(([k, v]) => /waste|limbah/i.test(k) && v !== '' && v != null && !(typeof v === 'object' && !Object.keys(v as any).length)) : []
  const scanSertifikat = item ? Object.entries(item).filter(([k, v]) => /cert|sertifikat/i.test(k) && v !== '' && v != null && !(typeof v === 'object' && !Object.keys(v as any).length)) : []

  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const cur = TABS.findIndex((t) => t.key === tab)
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (cur + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length
    setTab(TABS[next].key)
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-detail-tab="${TABS[next].key}"]`)?.focus()
  }

  const fact = (label: string, value: React.ReactNode, cls?: string) => (
    <div className={'rabd-fact' + (cls ? ' ' + cls : '')} key={label}><span>{label}</span><b>{value === '' || value == null ? '—' : value}</b></div>
  )

  return (
    <section className="rabd" data-detail-panel ref={rootRef} tabIndex={-1} aria-label="Detail pekerjaan terpilih">
      <div className="rabd-main">
        <div className="rabd-head">
          <div className="rabd-titles">
            {recapMode ? (
              <>
                <strong className="rabd-title" title={rootMode ? 'Daftar kuantitas — total RAB' : pickedPath}>{rootMode ? 'Daftar kuantitas — total RAB' : sectionName}</strong>
                <span className="rabd-sub" title={rootMode ? undefined : pickedPath}>
                  {rootMode
                    ? `${items.length.toLocaleString('id-ID')} item · ${tree.filter((n) => n.path !== NO_GROUP).length} bab tingkat 1`
                    : `${sectionCaption ? sectionCaption + ' · ' : ''}${pickedPath === NO_GROUP ? '(Tanpa kelompok)' : pickedPath} · ${sectionIdxs.length.toLocaleString('id-ID')} item`}
                </span>
              </>
            ) : (
              <>
                <strong className="rabd-title" title={item?.name || undefined}>{item ? String(item.name || '—') : 'Tidak ada item aktif'}</strong>
                {item && (
                  <span className="rabd-sub" title={`${item.code || ''} · ${unit} · ${qty !== null ? fmtQty(qty) : '—'} ${unit} × ${formatRupiah(hsp ?? NaN)} = ${formatRupiah(amount ?? NaN)}`}>
                    {item.code || '—'} · {unit || '—'} · {formatRupiah(hsp ?? NaN)}/{unit || 'satuan'}
                  </span>
                )}
              </>
            )}
          </div>
          {recapMode && !rootMode && <span className="rabd-chips"><span className="rabd-chip">{sectionIdxs.length.toLocaleString('id-ID')} item</span></span>}
          {!recapMode && item && (
            <span className="rabd-chips">
              <span className="rabd-chip">{labelSumber(item)}</span>
              {analysisCode && <span className="rabd-chip">AHSP {analysisCode}</span>}
              {badges?.hargaLangsung && <span className="rabd-chip">Harga langsung</span>}
              {badges?.nonppn && <span className="rabd-chip rabd-chip-warn">[NONPPN]</span>}
            </span>
          )}
        </div>

        <div className="rabd-tabs" role="tablist" aria-label="Panel rincian item" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.key} type="button" role="tab" id={`rabd-tab-${t.key}`}
              data-detail-tab={t.key} aria-selected={tab === t.key} aria-controls={`rabd-panel-${t.key}`}
              className={'rabd-tab' + (tab === t.key ? ' rabd-tab-on' : '')}
              onClick={() => setTab(t.key)}
            >{t.label}</button>
          ))}
        </div>

        {msg && <p className="rabd-msg" role="alert" data-detail-msg>{msg}</p>}

        <div className="rabd-scroll">
          {!!item && props.selectionVisible === false && (
            <p className="rabd-empty" role="tabpanel" id={`rabd-panel-${tab}`} aria-labelledby={`rabd-tab-${tab}`}>Item aktif tersaring keluar oleh saringan grid. Seleksi tetap disimpan — hapus saringan (Reset saringan di grid) untuk melihatnya lagi.</p>
          )}
          {!item && !recapMode && tab !== 'limbah' && tab !== 'sertifikat' && (
            <p className="rabd-empty" role="tabpanel" id={`rabd-panel-${tab}`} aria-labelledby={`rabd-tab-${tab}`}>Pilih item pada treegrid untuk melihat dan mengedit datanya. Saringan tidak mengubah data.</p>
          )}

          {recapMode && props.selectionVisible !== false && tab === 'data' && (
            <div role="tabpanel" id="rabd-panel-data" aria-labelledby="rabd-tab-data" data-recap-panel={rootMode ? 'root' : 'section'} data-picked-group={pickedPath}>
              {rootMode ? (
                <>
                  <div className="rabd-facts">
                    {fact('Biaya langsung', formatRupiah(directRecap))}
                    {fact(`Biaya umum (${fmtQty(finOverhead)}%)`, formatRupiah(overheadAmt))}
                    {fact(`Keuntungan (${fmtQty(finProfit)}%)`, formatRupiah(profitAmt))}
                    {fact('SMKK', formatRupiah(finSmkk))}
                    {exclRecap > 0 && fact('Pengecualian PPN [NONPPN]', formatRupiah(-exclRecap))}
                    {fact('Dasar pajak', formatRupiah(taxBaseRecap))}
                    {fact(`Pajak (${fmtQty(finTax)}%)`, formatRupiah(taxAmtRecap))}
                    {finRounding > 0 && fact('Pembulatan', formatSelisihRupiah(pembulatanRecap))}
                    {fact('Total RAB', formatRupiah(totalRecap), 'rabd-fact-total')}
                  </div>
                  <div className="rabd-facts">
                    {fact('Jumlah item', items.length.toLocaleString('id-ID'))}
                    {fact('Bab tingkat 1', tree.filter((n) => n.path !== NO_GROUP).length.toLocaleString('id-ID'))}
                  </div>
                  <p className="rabd-note">
                    {cDirect !== null || cTotal !== null
                      ? 'Sumber: projectTotals (c) dari mesin untuk biaya langsung & total; rincian tarif memakai profil proyek apa adanya (pajak ' + fmtQty(finTax) + '%, bukan hardcode) mengikuti rekap RAB lama. Subtotal bab pada grafik/Rincian adalah turunan rows per cabang — jangan jumlahkan subtotal leluhur bersama daunnya.'
                      : 'projectTotals (c) belum diteruskan SHELL — nilai di atas diturunkan dari rows[].amount + profil proyek mengikuti kontrak rekap Rust (auditRingkasan), bukan total mesin langsung. Minta SHELL meneruskan c utuh sebagai projectTotals agar total persis mesin.'}
                  </p>
                </>
              ) : (
                <>
                  <div className="rabd-facts">
                    {fact('Nama bab', sectionName)}
                    {fact('Kode bab (caption)', sectionCaption || '—')}
                    {fact('Jalur lengkap', pickedPath === NO_GROUP ? '(Tanpa kelompok)' : pickedPath)}
                    {fact('Subtotal', formatRupiah(sectionSubtotal), 'rabd-fact-total')}
                    {fact('Porsi biaya langsung', fmtPct(porsiRecap))}
                    {fact('Jumlah item di cabang', sectionIdxs.length.toLocaleString('id-ID'))}
                  </div>
                  <p className="rabd-note">
                    Subtotal dihitung sekali dari rows[].amount item di cabang ini termasuk keturunannya (tiap item sekali) — tidak menggandakan subtotal anak/leluhur.
                    {sectionTanpaJumlah > 0 ? ` ${sectionTanpaJumlah} item di cabang ini belum ada jumlah pada hitungan (amount kosong), jadi subtotal hanya menjumlahkan amount yang ada.` : ''}
                    {' '}Klik baris item pada treegrid untuk kembali ke editor Data/Rincian item.
                  </p>
                </>
              )}
            </div>
          )}

          {recapMode && props.selectionVisible !== false && tab === 'rincian' && (
            <div role="tabpanel" id="rabd-panel-rincian" aria-labelledby="rabd-tab-rincian">
              <h3 className="rabd-h">{rootMode ? 'Perincian per bab tingkat 1' : 'Perincian per anak bab'}</h3>
              {recapBars.length === 0 && <p className="rabd-note">Tidak ada {rootMode ? 'bab' : 'anak bab/item'} pada data saat ini.</p>}
              {recapBars.map((b) => (
                <div key={b.key} className="rabd-fact" data-recap-bar={b.key}>
                  <span>{b.title}</span>
                  <b>{b.amount !== null ? formatRupiah(b.amount) : '—'}</b>
                  <button type="button" className="sbtn rabd-btn" data-action="recap-pick" aria-label={`Pilih ${b.isSection ? 'bab' : 'item'} ${b.label}`} title="Buka item pertama pada kelompok ini di panel Data/Rincian" onClick={() => pickRecapBar(b)}>Pilih</button>
                </div>
              ))}
              <p className="rabd-note">Tombol Pilih membuka item pertama kelompok tersebut (editor Data/Rincian item). Subtotal tiap baris unik per cabang dari rows — total akar diambil dari projectTotals/direct mesin, bukan penjumlahan ulang semua baris tampilan.</p>
            </div>
          )}

          {!recapMode && item && props.selectionVisible !== false && tab === 'data' && (
            <div role="tabpanel" id="rabd-panel-data" aria-labelledby="rabd-tab-data">
              {locked && <p className="rabd-banner">Harga dikunci. Kode, kelompok, uraian, satuan, analisis, dan harga hanya-baca di panel ini; volume rincian manual tetap dapat diubah pada tab Rincian.</p>}
              {protectedVolume && (
                <p className="rabd-banner">Volume dilindungi ({protectedReasons.join(', ')}) — perubahan lewat Volume &amp; pemetaan atau editor lama, bukan isian panel ini, agar sumber BIM tidak tertimpa.</p>
              )}
              {!protectedVolume && bars.length > 0 && (
                <p className="rabd-banner">Pekerjaan ini memuat daftar potong besi (BBS) — ubah batang hanya di editor lama Pembesian (tombol Edit lama di ribbon).</p>
              )}
              <div className="rabd-fields">
                <label className="rabd-field">Kode
                  <input
                    data-detail-field="code" data-edit-field="code" value={fieldVal('code', String(item.code ?? ''))}
                    disabled={!bolehCode.ok} placeholder="Kode pekerjaan"
                    title={bolehCode.ok ? 'Enter atau pindah fokus untuk menyimpan kode (harus unik)' : (bolehCode.reasons[0] || 'Kode hanya-baca')}
                    onFocus={onFocusField('code', String(item.code ?? ''))} onChange={onChangeField('code')}
                    {...fieldKeys('code', String(item.code ?? ''), commitCode)}
                  />
                  <small>{bolehCode.ok ? 'Enter/blur menyimpan; kode harus unik.' : (bolehCode.reasons[0] || 'Kode terkunci.')}</small>
                </label>
                <label className="rabd-field">Satuan
                  <input
                    data-detail-field="unit" data-edit-field="unit" value={fieldVal('unit', String(item.unit ?? ''))}
                    disabled={!bolehUnit.ok} placeholder="m2, m3, kg, ls"
                    title={bolehUnit.ok ? 'Enter atau pindah fokus untuk menyimpan satuan' : (bolehUnit.reasons[0] || 'Satuan hanya-baca')}
                    onFocus={onFocusField('unit', String(item.unit ?? ''))} onChange={onChangeField('unit')}
                    {...fieldKeys('unit', String(item.unit ?? ''), commitUnit)}
                  />
                  <small>{bolehUnit.ok ? 'Enter/blur menyimpan; satuan disimpan apa adanya (²/³ dipertahankan; pencocokan AHSP mengenali padanannya).' : (bolehUnit.reasons[0] || 'Satuan terkunci.')}</small>
                </label>
                <label className="rabd-field rabd-field-wide">Kelompok
                  <input
                    data-detail-field="group" data-edit-field="group" value={fieldVal('group', String(item.group ?? ''))}
                    disabled={!canEditItemFields} placeholder="Kelompok/WBS pekerjaan"
                    title={canEditItemFields ? 'Enter atau pindah fokus untuk menyimpan kelompok' : 'Kelompok hanya-baca: harga dikunci atau volume dilindungi'}
                    onFocus={onFocusField('group', String(item.group ?? ''))} onChange={onChangeField('group')}
                    {...fieldKeys('group', String(item.group ?? ''), commitGroup)}
                  />
                </label>
                <label className="rabd-field rabd-field-wide">Uraian
                  <input
                    data-detail-field="name" data-edit-field="name" value={fieldVal('name', String(item.name ?? ''))}
                    disabled={!canEditItemFields} placeholder="Uraian pekerjaan"
                    title={canEditItemFields ? 'Enter atau pindah fokus untuk menyimpan uraian' : 'Uraian hanya-baca: harga dikunci atau volume dilindungi'}
                    onFocus={onFocusField('name', String(item.name ?? ''))} onChange={onChangeField('name')}
                    {...fieldKeys('name', String(item.name ?? ''), commitName)}
                  />
                </label>
              </div>

              <div className="rabd-pricebox">
                {analysisCode ? (
                  <>
                    {fact('Analisis (AHSP)', analysis ? `${analysisCode} · ${String(analysis.name || '—')} · ${String(analysis.unit || '—')}` : `${analysisCode} — tidak ditemukan pada daftar analisis proyek`)}
                    {fact('Harga satuan terhitung', `${formatRupiah(hsp ?? NaN)} / ${unit || 'satuan'}`)}
                    <p className="rabd-note">
                      {Number(project?.overhead) > 0 || Number(project?.profit) > 0
                        ? `Tarif rekap proyek aktif (biaya umum ${fmtQty(Number(project?.overhead) || 0)}% + keuntungan ${fmtQty(Number(project?.profit) || 0)}%) — tarif biaya umum AHSP dinonaktifkan oleh hitungan proyek agar tidak dobel. Panel tidak menambahkannya lagi.`
                        : analysis && finite(analysis.overhead) !== null && Number(analysis.overhead) > 0
                          ? `Tarif biaya umum+keuntungan AHSP ${fmtQty(Number(analysis.overhead))}% sudah termasuk dalam harga satuan terhitung — panel tidak menambahkannya lagi (tidak dobel).`
                          : 'Harga satuan tampil dari hitungan proyek (rows), bukan dihitung ulang panel ini.'}
                    </p>
                    <div className="rabd-inlineactions">
                      <button type="button" className="sbtn rabd-btn" data-action="open-ahsp" disabled={!canOpenAhsp} title={canOpenAhsp ? 'Pilih AHSP untuk item ini (dialog Harga AHSP)' : 'Pemilih AHSP belum tersedia dari panel ini — gunakan halaman Harga & AHSP'} onClick={openAhsp}>Harga AHSP…</button>
                      <button type="button" className="sbtn rabd-btn" data-action="open-harga-legacy" onClick={openHargaLegacy}>Harga &amp; AHSP lama</button>
                    </div>
                  </>
                ) : (
                  <>
                    <label className="rabd-field">Harga langsung (Rp)
                      <input
                        data-detail-field="price" data-edit-field="price" inputMode="decimal" value={priceShown}
                        disabled={!canEditItemFields} placeholder="140.000"
                        title={canEditItemFields ? 'Enter atau pindah fokus untuk menyimpan harga langsung' : 'Harga langsung hanya-baca: harga dikunci atau volume dilindungi'}
                        onFocus={onFocusField('price', priceProp)} onChange={onChangeField('price')}
                        {...fieldKeys('price', priceProp, commitPrice)}
                      />
                      <small>{priceHint}</small>
                    </label>
                    {fact('Harga satuan terhitung', `${formatRupiah(hsp ?? NaN)} / ${unit || 'satuan'}`)}
                  </>
                )}
              </div>

              <div className="rabd-facts">
                {fact('Volume terhitung', `${fmtQty(qty)} ${unit}`.trim() || '—')}
                {fact('Jumlah', formatRupiah(amount ?? NaN))}
                {fact('Sumber data proyek', item.source ? String(item.source) : '—')}
                {badges?.ahspSumber ? fact('Kode AHSP di sumber', badges.ahspSumber) : null}
                {item.override_qty != null ? fact('Volume koreksi', `${fmtQty(item.override_qty)} ${unit}`.trim()) : null}
                {item.reason ? fact('Alasan koreksi', String(item.reason)) : null}
                {sel.elementId ? fact('Elemen model terpilih', sel.elementId) : null}
              </div>
              <p className="rabd-note">Field kompleks — komponen AHSP, BBS, bacaan/koreksi model — dibuka di editor lama: tombol <b>Edit lama</b> di panel ini atau ribbon membuka editor pekerjaan/pembesian persis pada item ini. Panel ini tidak menggandakan isian tersebut.</p>
            </div>
          )}

          {!recapMode && item && props.selectionVisible !== false && tab === 'rincian' && (
            <div role="tabpanel" id="rabd-panel-rincian" aria-labelledby="rabd-tab-rincian">
              <p className="rabd-formula" title="Volume, harga, dan jumlah dari hitungan proyek (rows) apa adanya">
                {fmtQty(qty)} {unit} × {formatRupiah(hsp ?? NaN)} = <b>{formatRupiah(amount ?? NaN)}</b>
                <small>dari hitungan proyek; panel tidak menghitung ulang total.</small>
              </p>
              {protectedVolume && <p className="rabd-banner">Rincian manual hanya-baca ({protectedReasons.join(', ')}). Volume mengikuti sumber asalnya — lihat daftar baca-saja di bawah atau buka Volume &amp; pemetaan.</p>}
              {!protectedVolume && bars.length > 0 && <p className="rabd-banner">Volume berasal dari daftar pembesian (BBS) di bawah — ubah hanya di editor lama Pembesian.</p>}

              <h3 className="rabd-h">Rincian manual {canEditDetails ? '' : '(baca-saja)'}</h3>
              {details.length === 0 && (
                <p className="rabd-note">Belum ada baris perincian manual. Volume kini {fmtQty(qty)} {unit} dari hitungan proyek{canEditDetails ? ' — tombol + Baris perincian di bawah memecahnya tanpa mengubah total.' : '.'}</p>
              )}
              {details.map((d: any, di: number) => {
                const on = sel.detailIndex === di
                if (!canEditDetails) {
                  return (
                    <div key={di} className={'rabd-fact' + (on ? ' rabd-fact-on' : '')} data-detail-index={di} aria-current={on || undefined}>
                      <span>{fmtQty(d?.qty)} {unit}{d?.location ? ` · ${String(d.location)}` : ''}</span><b>{d?.note ? String(d.note) : '—'}</b>
                    </div>
                  )
                }
                return (
                  <div key={di} className={'rabd-drow' + (on ? ' rabd-drow-on' : '')} data-detail-index={di} aria-current={on || undefined}>
                    <label className="rabd-field">Lokasi
                      <input data-detail-field="location" data-edit-field="location" data-index={di} value={fieldVal(`detail:${di}:location`, String(d?.location ?? ''))}
                        onFocus={onFocusField(`detail:${di}:location`, String(d?.location ?? ''))} onChange={onChangeField(`detail:${di}:location`)}
                        {...fieldKeys(`detail:${di}:location`, String(d?.location ?? ''), (raw) => commitDetail(di, 'location', raw))} />
                    </label>
                    <label className="rabd-field">Keterangan
                      <input data-detail-field="note" data-edit-field="note" data-index={di} value={fieldVal(`detail:${di}:note`, String(d?.note ?? ''))}
                        onFocus={onFocusField(`detail:${di}:note`, String(d?.note ?? ''))} onChange={onChangeField(`detail:${di}:note`)}
                        {...fieldKeys(`detail:${di}:note`, String(d?.note ?? ''), (raw) => commitDetail(di, 'note', raw))} />
                    </label>
                    <label className="rabd-field">Volume ({unit || 'satuan'})
                      <input data-detail-field="qty" data-edit-field="qty" data-detail-index={di} data-index={di} inputMode="decimal" value={fieldVal(`detail:${di}:qty`, d?.qty != null ? fmtQty(d.qty) : '')}
                        title="Enter atau pindah fokus untuk menyimpan sub-volume; Esc memulihkan"
                        onFocus={onFocusField(`detail:${di}:qty`, d?.qty != null ? fmtQty(d.qty) : '')} onChange={onChangeField(`detail:${di}:qty`)}
                        {...fieldKeys(`detail:${di}:qty`, d?.qty != null ? fmtQty(d.qty) : '', (raw) => commitDetail(di, 'qty', raw))} />
                    </label>
                    <button type="button" className="sbtn rabd-btn rabd-del" data-action="delete-detail" data-index={di} aria-label={`Hapus rincian ${di + 1}`} title={details.length <= 1 ? 'Minimal satu baris perincian dipertahankan (pola Editor lama)' : 'Hapus baris perincian ini (dapat diurungkan)'} disabled={details.length <= 1} onClick={() => deleteDetail(di)}>Hapus</button>
                  </div>
                )
              })}
              {hasManualQty && (
                <p className="rabd-note">
                  Jumlah isian rincian manual (tampilan daftar): <b>{fmtQty(manualSum)} {unit}</b>
                  {protectedVolume || bars.length > 0 ? ' — bukan volume total karena ada sumber lain (bacaan/BBS/koreksi); volume resmi tetap dari hitungan proyek di atas.' : ' — volume resmi dari hitungan proyek di atas.'}
                </p>
              )}

              <h3 className="rabd-h">Bacaan model (baca-saja)</h3>
              {readings.length === 0 && <p className="rabd-note">Tidak ada bacaan BIM tertaut pada pekerjaan ini.</p>}
              {readings.map((r: any, ri: number) => {
                const eid = elementIdOf(r)
                const dims = arr(r?.dimensions).filter((n: any) => finite(n) !== null && Number(n) > 0)
                return (
                  <div key={ri} className="rabd-reading">
                    <div className="rabd-fact">
                      <span><b>{r?.label || r?.family || item.name || 'Elemen model'}</b> · BIM{ r?.stale ? ' · data lama (periksa)' : ''}{r?.method ? ` · ${String(r.method)}` : ''}{r?.level ? ` · ${String(r.level)}` : ''}</span>
                      <b>{fmtQty(r?.qty)} {r?.unit || unit}</b>
                    </div>
                    <small>ID: {eid || '—'}{r?.source ? ` · Sumber bacaan: ${String(r.source)}` : ''}{!eid ? ' · ID elemen tidak tersedia — tautan model tidak dikirim panel ini' : ''}</small>
                    {dims.length > 0 && <small>Dimensi tersimpan: {dims.map((n: any) => fmtQty(n)).join(' × ')} {r?.unit || unit} (pilihan nilai bacaan mengikuti data sumber)</small>}
                  </div>
                )
              })}

              <h3 className="rabd-h">Pembesian / BBS (baca-saja)</h3>
              {bars.length === 0 && <p className="rabd-note">Tidak ada baris pembesian pada pekerjaan ini.</p>}
              {bars.map((b: any, bi: number) => (
                <div key={bi} className="rabd-fact">
                  <span>{b?.mark || `Baris ${bi + 1}`} · BBS{b?.diameter != null ? ` · Ø ${fmtQty(b.diameter)} mm` : ''}{b?.shape ? ` · ${String(b.shape)}` : ''}{b?.stale ? ' · data lama (periksa)' : ''}</span>
                  <b>{b?.count != null ? `${fmtQty(b.count)} batang` : '—'}{arr(b?.segments).length ? ` · ${arr(b.segments).map((s: any) => fmtQty(s)).join(' + ')} m` : ''}</b>
                </div>
              ))}
            </div>
          )}

          {tab === 'limbah' && props.selectionVisible !== false && (
            <div role="tabpanel" id="rabd-panel-limbah" aria-labelledby="rabd-tab-limbah">
              {recapMode && <p className="rabd-empty">Tab Limbah berlaku per item, bukan per {rootMode ? 'akar/bab' : 'bab'}. Klik baris item pada treegrid untuk melihat status limbahnya; panel ini tidak menghitung neraca limbah rekap.</p>}
              {!item && !recapMode && <p className="rabd-empty">Pilih item pada treegrid untuk melihat status limbahnya.</p>}
              {item && !recapMode && (
                <>
                  {item.source ? fact('Sumber (field nyata pada item)', String(item.source)) : null}
                  {item.imported === true ? fact('Penanda impor', 'Flag imported pada item') : null}
                  {String(item.sourceKind ?? item.source_kind ?? '').trim().toLowerCase() === 'impor' || String(item.sourceKind ?? item.source_kind ?? '').trim().toLowerCase() === 'import' ? fact('Penanda impor', 'sourceKind impor pada item') : null}
                  {badges?.ahspSumber ? fact('Kode AHSP di sumber', badges.ahspSumber) : null}
                  {scanLimbah.map(([k, v]) => fact(k, typeof v === 'object' ? JSON.stringify(v) : String(v)))}
                  <p className="rabd-note">
                    {scanLimbah.length || item.source || item.imported === true || badges?.ahspSumber
                      ? 'Field di atas adalah data nyata tersimpan pada item — bukan data limbah terstruktur. Panel ini tidak menghitung neraca limbah baru, dan kosongnya data limbah terstruktur bukan berarti limbah nol.'
                      : 'Belum ada data limbah terstruktur pada item ini di berkas proyek (.tre3) — panel ini tidak menghitung neraca limbah baru, dan kosong di sini bukan berarti limbah nol.'}
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'sertifikat' && props.selectionVisible !== false && (
            <div role="tabpanel" id="rabd-panel-sertifikat" aria-labelledby="rabd-tab-sertifikat">
              {recapMode && <p className="rabd-empty">Tab Sertifikat berlaku per item, bukan per {rootMode ? 'akar/bab' : 'bab'}. Klik baris item pada treegrid untuk melihat status sertifikatnya.</p>}
              {!item && !recapMode && <p className="rabd-empty">Pilih item pada treegrid untuk melihat status sertifikatnya.</p>}
              {item && !recapMode && (
                <>
                  {scanSertifikat.map(([k, v]) => fact(k, typeof v === 'object' ? JSON.stringify(v) : String(v)))}
                  <p className="rabd-note">
                    {scanSertifikat.length
                      ? 'Field di atas adalah data nyata tersimpan pada item. Proses sertifikat penuh bukan bagian panel ini.'
                      : 'Belum ada data sertifikat pada item ini di berkas proyek (.tre3) — proses sertifikat penuh bukan bagian panel ini, dan kosong di sini bukan berarti sertifikat nol atau tidak wajib.'}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {!recapMode && (tab === 'data' || tab === 'rincian') && (
          <div className="rabd-actions">
            <button type="button" className="sbtn rabd-btn" data-action="add-detail" disabled={!item || !canEditDetails}
              title={!item ? 'Pilih item lebih dulu' : canEditDetails ? 'Tambah baris perincian volume pada item manual ini' : 'Item dilindungi/dari BBS: perincian manual tidak ditambah dari panel ini'}
              onClick={addDetail}>+ Baris perincian</button>
            <button type="button" className="sbtn rabd-btn" data-action="duplicate-item" disabled={!item || locked}
              title={!item ? 'Pilih item lebih dulu' : locked ? 'Harga dikunci: duplikasi dinonaktifkan' : 'Duplikat item aktif sebagai salinan manual (bacaan/BBS tidak digandakan)'}
              onClick={() => item && transact({ kind: 'duplicate-item', itemKey })}>Duplikat item</button>
            <button type="button" className="sbtn rabd-btn" data-action="delete-item" disabled={!item || locked}
              title={!item ? 'Pilih item lebih dulu' : locked ? 'Harga dikunci: hapus dinonaktifkan' : 'Hapus item aktif (dapat diurungkan dengan Urung di ribbon)'}
              onClick={() => { if (item) { pendingFocus.current = { kind: 'panel' }; transact({ kind: 'delete-item', itemKey }) } }}>Hapus item</button>
            {readings.length > 0 && (
              <button type="button" className="sbtn rabd-btn" data-action="open-volume" disabled={!item} title="Buka Volume & pemetaan lama untuk pekerjaan ini" onClick={openVolume}>Volume &amp; pemetaan</button>
            )}
            <button type="button" className="sbtn rabd-btn" data-action="open-edit-legacy" disabled={!item} title={item ? 'Buka editor lama (Editor) untuk item ini' : 'Pilih item lebih dulu'} onClick={openEditLegacy}>Edit lama</button>
          </div>
        )}
      </div>

      <div className="rabd-chart" data-detail-chart aria-label={useRecapChart ? `Grafik biaya ${rootMode ? 'per bab' : 'per anak bab'} — ${rootMode ? 'Daftar kuantitas' : pickedPath}` : `Grafik biaya per item — ${chart.ctx}`}>
        <div className="rabd-chart-head">
          <strong>{useRecapChart ? (rootMode ? 'Grafik biaya per bab' : 'Grafik biaya per anak bab') : 'Grafik biaya per item'}</strong>
          <span className="rabd-chart-sub">klik batang untuk memilih</span>
        </div>
        {useRecapChart ? (
          <>
            <p className="rabd-chart-ctx" title={rootMode ? 'Bab tingkat 1' : pickedPath}>{rootMode ? 'Bab tingkat 1' : `Anak dari ${sectionCaption ? sectionCaption + ' · ' : ''}${sectionName}`} · {recapBars.length} batang</p>
            {recapBars.length === 0 ? (
              <p className="rabd-chart-empty">Tidak ada {rootMode ? 'bab' : 'anak bab/item'} pada data saat ini — grafik kosong mengikuti data proyek.</p>
            ) : (
              <>
                <div className="rabd-bars" role="group" aria-label={`Batang subtotal ${rootMode ? 'per bab' : 'per anak bab'}`}>
                  {recapBarsShown.map((b) => {
                    const on = idx >= 0 && (b.isSection ? isInBranch(items[idx]?.group, b.sectionPath as string) : b.targetIdx === idx)
                    const h = b.amount !== null && recapMax > 0 && b.amount > 0 ? Math.max(3, (b.amount / recapMax) * 100) : 0
                    const showVal = b.amount !== null && recapMax > 0 && (on || b.amount >= recapMax * 0.16)
                    return (
                      <div key={b.key} className="rabd-barwrap">
                        <span className="rabd-barval" aria-hidden="true">{showVal && b.amount !== null ? rpSingkat(b.amount) : ''}</span>
                        <button
                          type="button" className={'rabd-barbtn' + (on ? ' rabd-barbtn-on' : '')}
                          data-chart-section-path={b.isSection ? b.sectionPath : undefined}
                          data-chart-item-id={b.isSection ? undefined : (items[b.targetIdx]?.id || b.key)}
                          data-item-id={b.isSection ? undefined : (items[b.targetIdx]?.id || undefined)}
                          aria-current={on || undefined} aria-label={`Pilih ${b.isSection ? 'bab' : 'item'} ${b.title}`} title={`${b.title} — klik untuk membuka item pertamanya`}
                          onClick={() => pickRecapBar(b)}
                        >
                          <span className={'rabd-bar' + (b.amount === null ? ' rabd-bar-null' : b.amount === 0 ? ' rabd-bar-zero' : '')} style={{ height: `${h}%` }} />
                        </button>
                        <span className="rabd-barcode" title={b.title}>{b.label}</span>
                      </div>
                    )
                  })}
                </div>
                <p className="rabd-chart-note">
                  {rootMode ? <>Jumlah bab tingkat 1: <b>{formatRupiah(recapBars.reduce((s, b) => s + (b.amount !== null && b.amount > 0 ? b.amount : 0), 0))}</b></> : <>Subtotal bab: <b>{formatRupiah(sectionSubtotal)}</b></>}
                  {recapMax > 0 ? <> · batang tertinggi <b>{formatRupiah(recapMax)}</b></> : ' · semua batang nol/belum ada jumlah'}
                  {recapBars.length > MAX_BARS ? ` · menampilkan ${recapBarsShown.length} dari ${recapBars.length} batang pertama` : ''}
                </p>
              </>
            )}
          </>
        ) : (
          <>
        <p className="rabd-chart-ctx" title={chart.ctx}>{chart.ctx}{chart.pool.length ? ` · ${chart.pool.length} item` : ''}</p>
        {chart.shown.length === 0 ? (
          <p className="rabd-chart-empty">{chart.ctx === 'Hasil saringan grid' ? 'Tidak ada item yang cocok dengan saringan — grafik kosong. Hapus saringan untuk menampilkan kembali.' : <>Tidak ada item{chart.ctx !== 'Semua item' ? ' pada bab ini' : ''} — grafik kosong mengikuti data proyek.</>}</p>
        ) : (
          <>
            <div className="rabd-bars" role="group" aria-label={`Batang Jumlah per item ${chart.ctx}`}>
              {chart.shown.map((e) => {
                const on = e.idx === idx
                const h = e.amount !== null && chart.max > 0 && e.amount > 0 ? Math.max(3, (e.amount / chart.max) * 100) : 0
                const showVal = e.amount !== null && chart.max > 0 && (on || e.amount >= chart.max * 0.16)
                const title = `${e.item?.code || '—'} · ${e.item?.name || '—'} = ${e.amount !== null ? formatRupiah(e.amount) : 'belum ada jumlah pada hitungan proyek'}`
                return (
                  <div key={e.key} className="rabd-barwrap">
                    <span className="rabd-barval" aria-hidden="true">{showVal && e.amount !== null ? rpSingkat(e.amount) : ''}</span>
                    <button
                      type="button" className={'rabd-barbtn' + (on ? ' rabd-barbtn-on' : '')}
                      data-chart-item-id={e.item?.id || e.key} data-item-id={e.item?.id || undefined}
                      aria-current={on || undefined} aria-label={`Pilih item ${title}`} title={title}
                      onClick={() => pickChart(e)}
                    >
                      <span className={'rabd-bar' + (e.amount === null ? ' rabd-bar-null' : e.amount === 0 ? ' rabd-bar-zero' : '')} style={{ height: `${h}%` }} />
                    </button>
                    <span className="rabd-barcode" title={title}>{e.item?.code || '—'}</span>
                  </div>
                )
              })}
            </div>
            <p className="rabd-chart-note">
              Jumlah {chart.ctx.toLowerCase()}: <b>{formatRupiah(chart.poolTotal)}</b>
              {chart.max > 0 && chart.top ? <> · tertinggi <b>{formatRupiah(chart.max)}</b> ({String(chart.top.item?.code || '—')})</> : ' · semua batang nol/belum ada jumlah'}
              {chart.windowed ? ` · menampilkan ${chart.shown.length} dari ${chart.pool.length} item (jendela mengikuti item terpilih)` : ''}
              {chart.tanpaJumlah ? ` · ${chart.tanpaJumlah} item belum ada jumlah` : ''}
            </p>
          </>
        )}
          </>
        )}
      </div>
    </section>
  )
}
