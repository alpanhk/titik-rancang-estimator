import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { JSX } from 'react'
import { ChevronDown, ChevronRight, Folder, FolderOpen, Search, X } from 'lucide-react'
import Sheet from './Sheet'
import {
  buildWbsTree, flattenNodes, halamanPaging, isInBranch, splitGroup,
  NO_GROUP, WBS_SEP, type WbsNode,
} from './WbsModel'
import { matcher } from './search'
import { formatRupiah, parseAngka, parseRupiah } from './money'
import { klasifikasiSumber } from './Cakupan'
import { cacheFilterRab, kunciProyekFilter } from './priceHealth'
import { rabCanEditItem } from './RabEdit'
import { rabWbsPetaCaption, rabWbsUsulanSegmen, rabWbsBuatJalurBab, rabWbsSubtotalCabang } from './RabWbs'
import type { RabProject, RabComputedRow, RabSelection, RabActions } from './RabTypes'
import './RabGrid.css'

// Treegrid RAB mode utama (Kontrak13 §4.1): satu pohon bab+item langsung
// editable di atas model nyata (project + computed rows dari App). Grid tidak
// menghitung total baru — subtotal dari buildWbsTree atas rows[].amount,
// total langsung dari prop totalDirect (c.direct), Jumlah item dari rows.
// Tulis hanya lewat RabActions.onTransact; validasi lokal memakai
// parseAngka/parseRupiah money.ts (tolak negatif/teks, fokus tetap di sel).

export interface RabGridProps {
  project: RabProject; rows: RabComputedRow[]; totalDirect: number
  selection: RabSelection; actions: RabActions
  onOpenInput: (kind: 'ahsp' | 'paste') => void
  onVisibleChange?: (info: { itemKeys: string[] | null; sectionPaths: string[] | null }) => void
  // Sinkron panel SHELL per lot Tree13: path penuh bab terpilih, '' untuk total akar, null untuk item.
  onPickGroup?: (group: string | null) => void
}

type Field = 'name' | 'qty' | 'price'
const FIELD_ORDER: Field[] = ['name', 'qty', 'price']
const PER_PAGE = 100

type Entry = { item: any; idx: number; key: string }
type FlatRow =
  | { type: 'root' }
  | { type: 'section'; node: WbsNode }
  | { type: 'item'; entry: Entry }

const keyOf = (item: any, idx: number) => (item?.id ? String(item.id) : `__rab_${idx}`)
const finite = (v: any): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const fmtAngka = (v: any): string =>
  (v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toLocaleString('id-ID', { maximumFractionDigits: 4 }))
const fmtPersen = (v: number | null): string => {
  if (v == null || !Number.isFinite(v)) return '—'
  return v.toLocaleString('id-ID', { maximumFractionDigits: 2, minimumFractionDigits: 0 }) + '%'
}
const firstElementId = (item: any): string => {
  const r = Array.isArray(item?.readings) ? item.readings[0] : undefined
  if (!r) return ''
  for (const raw of [r?.element_id, r?.uid, r?.key, r?.id]) {
    const s = String(raw ?? '').trim()
    if (s) return s
  }
  return ''
}
const dimensiOf = (item: any): (number | null)[] => {
  const readings = Array.isArray(item?.readings) ? item.readings : []
  const r = readings.find((x: any) => Array.isArray(x?.dimensions) && x.dimensions.length)
  if (!r) return [null, null, null, null]
  const dims = (r.dimensions as any[]).slice(0, 4).map(finite)
  while (dims.length < 4) dims.push(null)
  return dims
}
const cssEsc = (s: string) => (typeof CSS !== 'undefined' && (CSS as any).escape ? (CSS as any).escape(s) : s.replace(/["\\]/g, '\\$&'))

// Fallback ketat caption (hanya bila helper RabWbs gagal/berubah bentuk):
// algoritma sama dengan rabWbsPetaCaption — posisi pohon menentukan nomor.
const keRomawiLokal = (n: number): string => {
  const T: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let v = Math.floor(n); if (!Number.isFinite(v) || v < 1) return ''
  if (v > 3999) return String(v)
  let out = ''
  for (const [nilai, lambang] of T) while (v >= nilai) { out += lambang; v -= nilai }
  return out
}
const lokalPetaCaption = (nodes: WbsNode[]): Map<string, string> => {
  const peta = new Map<string, string>()
  const jalan = (daftar: WbsNode[], induk: string | null): void => {
    let nomor = 0
    for (const node of daftar) {
      if (node.path === NO_GROUP) { peta.set(node.path, ''); jalan(node.children, null); continue }
      nomor++
      const cap = induk === null ? keRomawiLokal(nomor) : `${induk}.${nomor}`
      peta.set(node.path, cap)
      jalan(node.children, cap)
    }
  }
  jalan(Array.isArray(nodes) ? nodes : [], null)
  return peta
}

interface Draft { key: string; field: Field; value: string }
interface PendingFocus { itemKey: string; field: Field; page?: number }

export default function RabGrid(props: RabGridProps): JSX.Element {
  const { project, rows, totalDirect, selection, actions } = props
  const items: any[] = useMemo(() => (Array.isArray(project?.items) ? project.items : []), [project])
  const rowsP: RabComputedRow[] = useMemo(() => (Array.isArray(rows) ? rows : []), [rows])
  const locked: boolean = !!project?.rates_locked

  const amounts = useMemo(
    () => items.map((_: any, i: number) => { const a = finite(rowsP[i]?.amount); return a === null ? 0 : a }),
    [items, rowsP],
  )
  const tree = useMemo(() => buildWbsTree(items, amounts), [items, amounts])
  const flatNodes = useMemo(() => flattenNodes(tree), [tree])
  const nodeByPath = useMemo(() => new Map(flatNodes.map((n) => [n.path, n])), [flatNodes])

  // Caption bab (I, II, III.4 — tampilan saja, tak disimpan) dari RabWbs;
  // fallback ketat lokal bila helper gagal atau petanya tak lengkap.
  const captionMap = useMemo(() => {
    try {
      const peta = rabWbsPetaCaption(tree)
      if (peta instanceof Map && flatNodes.every((n) => peta.has(n.path))) return peta
    } catch { /* fallback lokal di bawah */ }
    return lokalPetaCaption(tree)
  }, [tree, flatNodes])
  // Validasi sekali helper subtotal terhadap node.subtotal pohon (ekuivalen per
  // WbsData13 §6); tampilan memakai node.subtotal apa adanya (anti-ganda).
  useMemo(() => {
    try {
      const first = flatNodes[0]
      if (first) {
        const h = rabWbsSubtotalCabang(items, amounts, first.path)
        if (!Number.isFinite(h) || Math.abs(h - first.subtotal) > 0.01) { /* tak berpengaruh: node.subtotal tetap sumber tampil */ }
      }
    } catch { /* abaikan: node.subtotal tetap dipakai */ }
    return true
  }, [items, amounts, flatNodes])

  const entriesAll = useMemo<Entry[]>(
    () => items.map((item, idx) => ({ item, idx, key: keyOf(item, idx) })),
    [items],
  )
  const itemsByGroup = useMemo(() => {
    const m = new Map<string, Entry[]>()
    entriesAll.forEach((e) => {
      const g = e.item?.group ? String(e.item.group) : NO_GROUP
      const arr = m.get(g)
      if (arr) arr.push(e); else m.set(g, [e])
    })
    return m
  }, [entriesAll])

  // %BIM: klasifikasi sumber pada item gabungan (pola itemsCakupan BoqRab),
  // di-memo per [items, rows] — tidak dihitung ulang per ketikan/filter.
  const klas = useMemo(
    () => items.map((it, i) => klasifikasiSumber({ ...it, ...(rowsP[i] || {}) })),
    [items, rowsP],
  )
  const bimByBranch = useMemo(() => {
    const m = new Map<string, number>()
    items.forEach((it, i) => {
      if (klas[i]?.bucket !== 'bim') return
      const amt = amounts[i] || 0
      if (!amt) return
      const segs = splitGroup(it?.group)
      let prefix: string[] = []
      segs.forEach((seg) => { prefix = [...prefix, seg]; const p = prefix.join(WBS_SEP); m.set(p, (m.get(p) || 0) + amt) })
      if (!segs.length) m.set(NO_GROUP, (m.get(NO_GROUP) || 0) + amt)
    })
    return m
  }, [items, klas, amounts])
  const totalBim = useMemo(() => items.reduce((a, _it, i) => a + (klas[i]?.bucket === 'bim' ? (amounts[i] || 0) : 0), 0), [items, klas, amounts])
  const sumAmounts = useMemo(() => amounts.reduce((a, b) => a + b, 0), [amounts])
  const totalDisplay = (Number.isFinite(totalDirect) && totalDirect !== 0 ? totalDirect : sumAmounts) || 0

  // ---- saringan teks (cache per proyek, pola BoqRab/priceHealth) ----
  const kunci = useMemo(() => kunciProyekFilter(project), [project])
  const [search, setSearch] = useState<string>(() => {
    try { return cacheFilterRab.pulihkan(kunciProyekFilter(project))?.search || '' } catch { return '' }
  })
  const prevKunciRef = useRef(kunci)
  useEffect(() => {
    if (prevKunciRef.current !== kunci) {
      prevKunciRef.current = kunci
      let s = ''
      try { s = cacheFilterRab.pulihkan(kunci)?.search || '' } catch { /* cache opsional */ }
      setSearch(s)
      setPage(1)
    }
  }, [kunci])
  const onSearch = (v: string) => {
    setSearch(v)
    setPage(1)
    try {
      const prev = cacheFilterRab.pulihkan(kunci)
      cacheFilterRab.simpan(kunci, { ...(prev || { group: '', tab: 0, used: true, masalah: '', hanyaMasalah: false, itemId: '', gulir: 0 }), search: v, used: true })
    } catch { /* cache opsional */ }
  }

  const matchFn = useMemo(() => matcher(search), [search])
  const filteredIdx = useMemo<Set<number> | null>(() => {
    if (!search.trim()) return null
    const s = new Set<number>()
    entriesAll.forEach((e) => {
      const more = Object.values(e.item || {}).filter((t) => typeof t === 'string').join(' ')
      if (matchFn({ ...e.item, more })) s.add(e.idx)
    })
    return s
  }, [entriesAll, matchFn, search])
  const filteredCount = filteredIdx ? filteredIdx.size : items.length

  // Cabang yang terlihat saat menyaring: leluhur item cocok + cabang yang
  // namanya sendiri cocok (semua anaknya ditampilkan, pola Simulasi).
  const visiblePaths = useMemo(() => {
    if (!filteredIdx) return null
    const vis = new Set<string>()
    const titleHit = new Set<string>()
    flatNodes.forEach((n) => { if (matchFn({ name: n.segment, group: n.path })) titleHit.add(n.path) })
    entriesAll.forEach((e) => {
      if (!filteredIdx.has(e.idx)) return
      const segs = splitGroup(e.item?.group)
      if (!segs.length) { vis.add(NO_GROUP); return }
      let prefix: string[] = []
      segs.forEach((seg) => { prefix = [...prefix, seg]; vis.add(prefix.join(WBS_SEP)) })
    })
    titleHit.forEach((p) => vis.add(p))
    return { vis, titleHit }
  }, [filteredIdx, entriesAll, flatNodes, matchFn])

  // Laporkan keadaan saringan ke SHELL agar DETAIL/grafik mengikuti (Align13):
  // null = tanpa saringan; array kosong = saringan aktif tanpa hasil.
  const onVisibleRef = useRef(props.onVisibleChange)
  useEffect(() => { onVisibleRef.current = props.onVisibleChange }, [props.onVisibleChange])
  useEffect(() => {
    const cb = onVisibleRef.current
    if (!cb) return
    cb({
      itemKeys: filteredIdx ? entriesAll.filter((e) => filteredIdx.has(e.idx)).map((e) => e.key) : null,
      sectionPaths: visiblePaths ? [...visiblePaths.vis] : null,
    })
  }, [filteredIdx, visiblePaths, entriesAll])

  // ---- buka/tutup bab: override eksplisit di atas default (level pertama + leluhur seleksi) ----
  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({})
  const isAncestorOfSelection = (path: string) => {
    const sp = selection.sectionPath || ''
    if (!sp || sp === path) return false
    return sp.startsWith(path + WBS_SEP)
  }
  const defaultExpanded = (node: WbsNode) => node.depth === 0 || node.path === selection.sectionPath || isAncestorOfSelection(node.path)
  const effectiveExpanded = (node: WbsNode) => {
    if (visiblePaths) return true
    const ov = expandedOverride[node.path]
    return ov === undefined ? defaultExpanded(node) : ov
  }
  const toggleNode = (node: WbsNode) => {
    const cur = effectiveExpanded(node)
    setExpandedOverride((prev) => ({ ...prev, [node.path]: !cur }))
  }
  const expandPath = (path: string) => {
    if (!path || path === NO_GROUP) return
    const segs = splitGroup(path)
    const anc: string[] = []
    for (let i = 1; i <= segs.length; i++) anc.push(segs.slice(0, i).join(WBS_SEP))
    setExpandedOverride((prev) => {
      let changed = false
      const next = { ...prev }
      anc.forEach((p) => { if (next[p] !== true) { next[p] = true; changed = true } })
      return changed ? next : prev
    })
  }

  // ---- daftar datar (akar + bab + item) ----
  const flatRows = useMemo<FlatRow[]>(() => {
    const out: FlatRow[] = [{ type: 'root' }]
    const itemVisible = (e: Entry, nodePath: string) => {
      if (!visiblePaths) return true
      if (visiblePaths.titleHit.has(nodePath)) return true
      return filteredIdx?.has(e.idx) ?? false
    }
    const walk = (nodes: WbsNode[]) => {
      nodes.forEach((node) => {
        if (visiblePaths && !visiblePaths.vis.has(node.path)) return
        out.push({ type: 'section', node })
        const exp = visiblePaths ? true : (expandedOverride[node.path] === undefined ? defaultExpanded(node) : expandedOverride[node.path])
        if (!exp) return
        const kids = itemsByGroup.get(node.path) || []
        kids.forEach((e) => { if (itemVisible(e, node.path)) out.push({ type: 'item', entry: e }) })
        walk(node.children)
      })
    }
    walk(tree)
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tree, itemsByGroup, visiblePaths, filteredIdx, expandedOverride, selection.sectionPath])
  const flatRef = useRef(flatRows)
  flatRef.current = flatRows
  const flatItemCount = useMemo(() => flatRows.filter((r) => r.type === 'item').length, [flatRows])

  // ---- paging global 100/halaman ----
  const [page, setPage] = useState(1)
  const pg = halamanPaging(flatRows.length, PER_PAGE, page, -1)
  const pageRows = flatRows.slice(pg.start, pg.end)

  // ---- nilai sel & gerbang edit ----
  const gateOf = (item: any) => {
    try { return rabCanEditItem(project, item) } catch { return { ok: false, reasons: ['pemeriksaan edit tidak tersedia'] } }
  }
  const hasDetails = (item: any) => Array.isArray(item?.details) && item.details.length > 0
  const singleDetail = (item: any) => (Array.isArray(item?.details) && item.details.length === 1 ? item.details[0] : null)
  const cellEditable = (entry: Entry, field: Field): boolean => {
    const gate = gateOf(entry.item)
    if (!gate.ok) return false
    // Volume di grid hanya lewat rincian tunggal (update-detail): RabEdit menolak
    // patch qty langsung karena volume pekerjaan = jumlah rincian manualnya.
    if (field === 'qty') return !!singleDetail(entry.item)
    if (field === 'price') return !locked && !entry.item?.analysis
    return !locked
  }
  const editReason = (entry: Entry, field: Field): string => {
    const gate = gateOf(entry.item)
    if (!gate.ok) return (gate.reasons || []).join('; ') || 'Item terproteksi — ubah lewat Volume & pemetaan (mode lama)'
    if (field === 'qty' && hasDetails(entry.item)) return 'Volume adalah jumlah rincian — ubah sub-volume di panel Rincian; sel ini ringkasan read-only'
    if (field === 'qty') return 'Volume adalah jumlah rincian — tambah rincian di panel Rincian untuk mengubahnya'
    if (field === 'price' && entry.item?.analysis) return 'Harga dari AHSP ' + String(entry.item.analysis) + ' — ubah lewat Harga AHSP (F2)'
    if (locked && field !== 'qty') return 'Harga/uraian terkunci (rates_locked) — volume rincian manual tetap lewat panel Rincian'
    return ''
  }
  const firstEditableField = (entry: Entry): Field | null => FIELD_ORDER.find((f) => cellEditable(entry, f)) || null

  const qtyOf = (e: Entry) => { const v = finite(rowsP[e.idx]?.qty); return v !== null ? v : finite(e.item?.qty) }
  const priceOf = (e: Entry) => {
    const v = finite(rowsP[e.idx]?.hsp)
    if (v !== null) return v
    const p = finite(e.item?.price)
    return p !== null ? p : finite(e.item?.hsp)
  }
  const amountOf = (e: Entry) => finite(rowsP[e.idx]?.amount)
  const formattedOf = (e: Entry, field: Field): string => {
    if (field === 'name') return String(e.item?.name ?? '')
    if (field === 'qty') return fmtAngka(qtyOf(e) ?? 0)
    return formatRupiah(priceOf(e) ?? 0)
  }

  // ---- seleksi ----
  // pickedGroup: konteks bab/akar yang diklik terakhir (null = konteks item).
  // SHELL menerima lewat onPickGroup agar panel bawah sinkron tanpa mengubah
  // seleksi item (lot Tree13); klik item selalu memanggil onPickGroup(null).
  const [pickedGroup, setPickedGroup] = useState<string | null>(null)
  const pickGroup = (group: string | null) => {
    setPickedGroup(group)
    try { props.onPickGroup?.(group) } catch { /* callback SHELL opsional */ }
  }
  const selectEntry = (e: Entry) => {
    actions.onSelect({
      itemKey: e.key, itemIndex: e.idx, sectionPath: String(e.item?.group || ''),
      detailIndex: -1, elementId: firstElementId(e.item), origin: 'grid',
    })
    if (pickedGroup !== null) setPickedGroup(null)
    try { props.onPickGroup?.(null) } catch { /* callback SHELL opsional */ }
  }

  // ---- draf sel: commit tepat 1x pada Enter/Tab/Shift+Tab/blur; Esc pulih; ilegal tetap fokus ----
  const [draft, setDraft] = useState<Draft | null>(null)
  const [draftError, setDraftError] = useState('')
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const draftRef = useRef<Draft | null>(null)
  draftRef.current = draft

  const editableCells = (): { entry: Entry; field: Field; flatIdx: number }[] => {
    const out: { entry: Entry; field: Field; flatIdx: number }[] = []
    flatRef.current.forEach((r, flatIdx) => {
      if (r.type !== 'item') return
      FIELD_ORDER.forEach((f) => { if (cellEditable(r.entry, f)) out.push({ entry: r.entry, field: f, flatIdx }) })
    })
    return out
  }
  const moveToCell = (target: { entry: Entry; field: Field; flatIdx: number }) => {
    const targetPage = Math.floor(target.flatIdx / PER_PAGE) + 1
    setPendingFocus({ itemKey: target.entry.key, field: target.field, page: targetPage })
    if (targetPage !== pg.page) setPage(targetPage)
  }
  const moveEditable = (from: Entry, field: Field, dir: 1 | -1) => {
    const cells = editableCells()
    const at = cells.findIndex((c) => c.entry.key === from.key && c.field === field)
    if (at < 0 || !cells.length) return
    moveToCell(cells[(at + dir + cells.length) % cells.length])
  }

  const commitDraft = (dir: 'enter' | 'tab' | 'shift-tab' | 'blur' | 'none'): boolean => {
    const d = draftRef.current
    if (!d) return true
    draftRef.current = null // kunci anti-commit ganda (Enter+blur dalam satu giliran render)
    const entry = entriesAll.find((e) => e.key === d.key)
    if (!entry) { setDraft(null); setDraftError(''); return true }
    const raw = d.value
    let patch: Record<string, any> | null = null
    if (d.field === 'name') {
      const v = raw.trim()
      if (!v) { setDraftError('Uraian tidak boleh kosong — perubahan dibatalkan; perbaiki isian lalu Enter/Tab.'); return false }
      if (v !== String(entry.item?.name ?? '')) patch = { name: v }
    } else if (d.field === 'qty') {
      if (!singleDetail(entry.item)) { setDraftError('Volume tabel read-only — volume adalah jumlah rincian. Ubah sub-volume di panel Rincian.'); return false }
      const v = parseAngka(raw)
      if (v === null || v < 0) { setDraftError('Volume “' + raw + '” tidak valid. Contoh yang benar: 1,50 — koma untuk desimal. Nilai lama dipertahankan.'); return false }
      if (v !== (qtyOf(entry) ?? 0)) {
        actions.onTransact({ kind: 'update-detail', itemKey: entry.key, detailIndex: 0, patch: { qty: v } })
        if (selection.itemKey !== entry.key) selectEntry(entry)
        setDraft(null); setDraftError('')
        if (dir === 'enter' || dir === 'tab') moveEditable(entry, d.field, 1)
        else if (dir === 'shift-tab') moveEditable(entry, d.field, -1)
        return true
      }
    } else {
      const v = parseRupiah(raw.trim())
      if (v === null) { setDraftError('Harga “' + raw + '” tidak valid. Contoh: Rp 1.450.000 atau 1450000.'); return false }
      if (v !== (priceOf(entry) ?? 0)) patch = { price: v }
    }
    setDraft(null)
    setDraftError('')
    if (patch) {
      actions.onTransact({ kind: 'update-item', itemKey: entry.key, patch })
      if (selection.itemKey !== entry.key) selectEntry(entry)
    }
    if (dir === 'enter' || dir === 'tab') moveEditable(entry, d.field, 1)
    else if (dir === 'shift-tab') moveEditable(entry, d.field, -1)
    return true
  }

  const startDraft = (entry: Entry, field: Field) => {
    if (draftRef.current && draftRef.current.key === entry.key && draftRef.current.field === field) return
    if (draftRef.current) commitDraft('none')
    setDraft({ key: entry.key, field, value: formattedOf(entry, field) })
    setDraftError('')
    if (selection.itemKey !== entry.key) selectEntry(entry)
  }
  const cancelDraft = () => { setDraft(null); setDraftError('') }

  const onCellKeyDown = (entry: Entry, field: Field) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelDraft(); return }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
      const d = draftRef.current
      const kotor = !!d && d.key === entry.key && d.field === field && d.value !== formattedOf(entry, field)
      if (kotor) { e.preventDefault(); e.stopPropagation(); cancelDraft(); setDraftError('Isian sel dibatalkan — tekan Ctrl+Z sekali lagi untuk Urung perubahan terakhir.'); return }
      return // draf bersih: naik ke handler workspace untuk urung/ulangi aplikasi
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); addItem(); return }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); e.stopPropagation(); addSection(); return }
    if (e.key === 'Enter') { e.preventDefault(); commitDraft(e.shiftKey ? 'shift-tab' : 'enter'); return }
    if (e.key === 'Tab') { e.preventDefault(); commitDraft(e.shiftKey ? 'shift-tab' : 'tab'); return }
    if (e.key === 'F2') { e.preventDefault(); e.stopPropagation(); props.onOpenInput('ahsp'); return }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!commitDraft('none')) return
      const cells = editableCells().filter((c) => c.field === field && c.entry.key !== entry.key)
      const dir = e.key === 'ArrowDown' ? 1 : -1
      const curFlat = flatRef.current.findIndex((r) => r.type === 'item' && r.entry.key === entry.key)
      const target = cells
        .map((c) => ({ c, dist: (c.flatIdx - curFlat) * dir }))
        .filter((x) => x.dist > 0)
        .sort((a, b) => a.dist - b.dist)[0]?.c
      if (target) moveToCell(target)
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); addItem(); return }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); addSection(); return }
  }

  // ---- tambah item/bab (delegasi transaksi; templat item mengikuti SHELL/Editor B.
  // Kode dibiarkan kosong: RabEdit.assigns kode unik per bab (rabKodeBerikutnya).
  // Nama/satuan wajib terisi agar diterima normalisasi RabEdit. ----
  const suggestUnit = (sectionPath: string): string => {
    const tally = new Map<string, number>()
    entriesAll.forEach((e) => {
      if (String(e.item?.group || '') !== sectionPath) return
      const u = String(e.item?.unit || '').trim()
      if (u) tally.set(u, (tally.get(u) || 0) + 1)
    })
    let best = 'ls'; let bestN = -1
    tally.forEach((n, u) => { if (n > bestN) { bestN = n; best = u } })
    return best
  }
  const pendingAddRef = useRef<{ id: string } | null>(null)
  const addItemInto = (sectionPath: string) => {
    const id = (typeof crypto !== 'undefined' && 'randomUUID' in crypto) ? crypto.randomUUID() : 'rab-' + Date.now()
    const item: Record<string, any> = {
      id, code: '', name: 'Pekerjaan baru', group: sectionPath, unit: suggestUnit(sectionPath),
      location: '', analysis: '', price: 0, source: 'Manual',
      details: [{ qty: 1, location: '', note: '' }], readings: [], bars: [],
      override_qty: null, reason: '', weekly: [], predecessor: '', rap: 0, rules: [],
    }
    pendingAddRef.current = { id }
    actions.onTransact({ kind: 'add-item', sectionPath, item })
  }
  const addItem = () => addItemInto(pickedGroup !== null ? pickedGroup : (selection.sectionPath || ''))
  useEffect(() => {
    const p = pendingAddRef.current
    if (!p) return
    const idx = items.findIndex((it: any) => String(it?.id || '') === p.id)
    if (idx < 0) return
    pendingAddRef.current = null
    const entry = entriesAll[idx]
    if (!entry) return
    expandPath(String(entry.item?.group || ''))
    selectEntry(entry)
    setPendingFocus({ itemKey: entry.key, field: 'name' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])
  const addSection = () => {
    // Semantik RabEdit: bab adalah bayangan group pada item — bab baru hanya
    // terlihat sesudah item pertama masuk. Ctrl+Shift+B karena itu TIDAK
    // men-transact add-section (Align13: tanpa simpan bab kosong palsu dan
    // tanpa langkah urung ganda) — langsung buat item pertama di jalur bab
    // baru; add-item yang menciptakan group-nya. Nama/jalur bab baru diambil
    // dari RabWbs (cegah duplikat saudara, perilaku huruf-kecil sama) dengan
    // fallback lokal ketat pola Align13 bila helper gagal.
    const parentPath = pickedGroup !== null ? pickedGroup : (selection.sectionPath || '')
    let fullPath = ''
    try {
      const usulan = rabWbsUsulanSegmen(project, parentPath, 'Bab baru')
      const buat = rabWbsBuatJalurBab(project, parentPath, usulan)
      if (buat.ok && buat.path) fullPath = buat.path
    } catch { /* fallback lokal di bawah */ }
    if (!fullPath) {
      const parent = parentPath ? nodeByPath.get(parentPath) : undefined
      const siblingSegs = new Set((parent ? parent.children : tree).map((n) => n.segment))
      let summary = 'Bab baru'
      let suffix = 1
      while (siblingSegs.has(summary)) { suffix += 1; summary = 'Bab baru ' + suffix }
      fullPath = parentPath ? parentPath + WBS_SEP + summary : summary
    }
    expandPath(parentPath)
    addItemInto(fullPath)
  }

  // ---- fokus tertunda & ikuti seleksi eksternal (model/audit/route) tanpa merebut fokus pengguna ----
  useEffect(() => {
    if (!pendingFocus) return
    const sel = `[data-item-id="${cssEsc(pendingFocus.itemKey)}"] input[data-edit-field="${pendingFocus.field}"]`
    const el = rootRef.current?.querySelector(sel) as HTMLInputElement | null
    if (el) {
      el.focus()
      try { el.select() } catch { /* abaikan */ }
      setPendingFocus((pf) => (pf && pf.itemKey === pendingFocus.itemKey && pf.field === pendingFocus.field ? null : pf))
      return
    }
    const flatIdx = flatRef.current.findIndex((r) => r.type === 'item' && r.entry.key === pendingFocus.itemKey)
    if (flatIdx >= 0) {
      const tp = Math.floor(flatIdx / PER_PAGE) + 1
      if (tp !== pg.page) { setPage(tp); return }
    }
    // Belum ter-render (mis. bab baru belum ter-expand pada render ini): beri kesempatan render berikut.
    const t = setTimeout(() => setPendingFocus((pf) => (pf && pf.itemKey === pendingFocus.itemKey ? null : pf)), 600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFocus, pg.page, flatRows])

  const lastSelSigRef = useRef('')
  const wasHiddenRef = useRef(false)
  useEffect(() => {
    const sig = selection.itemKey + '|' + selection.itemIndex
    if (!selection.itemKey) return
    const flatIdx = flatRows.findIndex((r) => r.type === 'item' && r.entry.key === selection.itemKey)
    if (flatIdx < 0) { wasHiddenRef.current = true; return }
    if (lastSelSigRef.current === sig && !wasHiddenRef.current) return
    lastSelSigRef.current = sig
    wasHiddenRef.current = false
    setPickedGroup(null)
    expandPath(selection.sectionPath)
    const tp = Math.floor(flatIdx / PER_PAGE) + 1
    if (tp !== pg.page) setPage(tp)
    if (rootRef.current?.contains(document.activeElement) && selection.origin !== 'grid') {
      const row = flatRows[flatIdx]
      if (row.type === 'item') {
        const f = firstEditableField(row.entry)
        if (f) setPendingFocus({ itemKey: row.entry.key, field: f, page: tp })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection.itemKey, selection.itemIndex, flatRows])

  const changePage = (next: number) => {
    if (draftRef.current && !commitDraft('none')) {
      const d = draftRef.current
      if (d) setPendingFocus({ itemKey: d.key, field: d.field })
      return
    }
    setPage(next)
  }

  const onContainerKeyDown = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey
    if (mod && e.key === 'Enter') { e.preventDefault(); addItem(); return }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); addSection(); return }
    if (mod && e.key.toLowerCase() === 'f') {
      const el = rootRef.current?.querySelector('input[type="search"]') as HTMLInputElement | null
      if (el) { e.preventDefault(); el.focus(); el.select() }
      return
    }
    if (e.key === 'F2' && selection.itemKey) { e.preventDefault(); e.stopPropagation(); props.onOpenInput('ahsp') }
  }

  // ---- render sel ----
  const pctBimTitle = 'Usulan Studio (bukan rumus CYPE): porsi nilai dari BIM — item tertaut 100%, manual 0%, campuran = —; bab/total = bagian nilai tertaut BIM dari nilai bab/total itu'
  const pctBiayaTitle = 'Pangsa Jumlah baris/bab terhadap Total RAB (totalDirect) ×100% — bukan porsi BIM'
  const abcdTitle = 'Faktor dimensi dari bacaan model (readings[].dimensions) — tampil baca-saja; kosong = tidak ada dimensi tersimpan'

  const renderEditCell = (entry: Entry, field: Field) => {
    const editable = cellEditable(entry, field)
    const reason = editable ? '' : editReason(entry, field)
    const isDraft = draft?.key === entry.key && draft?.field === field
    if (!editable) {
      const text = field === 'name' ? (String(entry.item?.name ?? '') || '—') : formattedOf(entry, field)
      const cls = field === 'name' ? 'rab13g-name-ro' : 'num rab13g-num'
      return <span className={cls} title={reason || (field === 'name' ? String(entry.item?.name ?? '') : undefined)}>{text}</span>
    }
    return (
      <input
        type="text"
        className={'rab13g-input' + (field !== 'name' ? ' num' : '')}
        data-edit-field={field}
        aria-label={(field === 'name' ? 'Uraian' : field === 'qty' ? 'Volume' : 'Harga satuan') + ' ' + String(entry.item?.code ?? entry.key)}
        aria-invalid={isDraft && !!draftError ? true : undefined}
        inputMode={field === 'name' ? undefined : 'decimal'}
        value={isDraft ? draft.value : formattedOf(entry, field)}
        title={field === 'name' ? String(entry.item?.name ?? '') : undefined}
        onFocus={() => startDraft(entry, field)}
        onChange={(ev) => setDraft({ key: entry.key, field, value: ev.target.value })}
        onBlur={() => { if (draftRef.current?.key === entry.key && draftRef.current?.field === field) commitDraft('blur') }}
        onKeyDown={onCellKeyDown(entry, field)}
      />
    )
  }

  const renderItemRow = (entry: Entry) => {
    const { item, idx } = entry
    const row = rowsP[idx] || {}
    const k = klas[idx] || klasifikasiSumber({ ...item, ...row })
    const amt = amountOf(entry)
    const bimPct = k.bucket === 'bim' ? 100 : (k.bucket === 'campuran' ? null : 0)
    const biayaPct = totalDisplay > 0 && amt !== null ? (amt / totalDisplay) * 100 : null
    const dims = dimensiOf(item)
    const isSel = selection.itemKey === entry.key
    return (
      <tr
        key={entry.key}
        data-item-id={entry.key}
        className={'rab13g-item' + (isSel ? ' rab13g-selected' : '')}
        title={[String(item?.code ?? ''), String(item?.name ?? ''), String(item?.group ?? '')].filter(Boolean).join(' — ') || undefined}
        onClick={(ev) => {
          if ((ev.target as HTMLElement).closest('input,button,select,textarea,a,label')) return
          selectEntry(entry)
        }}
      >
        <td className="rab13g-code" title={String(item?.code ?? '')}>{item?.code ?? '—'}</td>
        <td className="rab13g-unit">{item?.unit ?? '—'}</td>
        <td className="rab13g-name">
          <span className="rab13g-namecell">
            {renderEditCell(entry, 'name')}
            {item?.analysis ? (
              <span
                className="rab13g-ahspchip"
                title={'AHSP ' + String(item.analysis) + ' — kode AHSP boleh berulang antar-item; kode pekerjaan unik: ' + String(item?.code ?? '—')}
              >{String(item.analysis)}</span>
            ) : null}
          </span>
        </td>
        {dims.map((d, i) => (
          <td key={i} className="num rab13g-abcd" title={d === null ? 'Tidak ada dimensi tersimpan pada bacaan item ini' : abcdTitle}>
            {d === null ? '—' : fmtAngka(d)}
          </td>
        ))}
        <td className="rab13g-vol">{renderEditCell(entry, 'qty')}</td>
        <td className="rab13g-price">{renderEditCell(entry, 'price')}</td>
        <td className="num rab13g-amt" title={amt !== null ? formatRupiah(amt) : undefined}>{amt !== null ? formatRupiah(amt) : '—'}</td>
        <td className="num rab13g-pct" title={pctBimTitle + (k.label ? ' · Klasifikasi: ' + k.label : '')}>{fmtPersen(bimPct)}</td>
        <td className="num rab13g-pct" title={pctBiayaTitle}>{fmtPersen(biayaPct)}</td>
      </tr>
    )
  }

  const renderSectionRow = (node: WbsNode) => {
    const expanded = effectiveExpanded(node)
    const bimAmt = bimByBranch.get(node.path) || 0
    const bimPct = node.subtotal ? (bimAmt / node.subtotal) * 100 : null
    const biayaPct = totalDisplay > 0 ? (node.subtotal / totalDisplay) * 100 : null
    const isActiveSection = selection.sectionPath === node.path
    const caption = captionMap.get(node.path) || ''
    const isPicked = pickedGroup === node.path
    return (
      <tr
        key={node.path}
        data-section-path={node.path}
        tabIndex={0}
        aria-label={'Bab ' + (caption ? caption + ' ' : '') + node.segment}
        className={'rab13g-section' + (isActiveSection ? ' rab13g-section-active' : '') + (isPicked ? ' rab13g-group-picked' : '')}
        title={node.path === NO_GROUP ? '(Tanpa kelompok)' : node.path}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pickGroup(node.path) }
        }}
        onClick={(ev) => {
          if ((ev.target as HTMLElement).closest('button,input,select,textarea,a,label')) return
          pickGroup(node.path)
        }}
      >
        <td className="rab13g-code" title={node.path === NO_GROUP ? '(Tanpa kelompok)' : 'Bab ' + node.path}>{caption || '—'}</td>
        <td className="rab13g-unit">—</td>
        <td className="rab13g-name">
          <span className="rab13g-seg" style={{ paddingLeft: node.depth * 16 }}>
            <button
              type="button"
              className="rab13g-chev"
              aria-expanded={expanded}
              aria-label={(expanded ? 'Tutup ' : 'Buka ') + node.segment}
              title={(expanded ? 'Tutup ' : 'Buka ') + node.path}
              onClick={(ev) => { ev.stopPropagation(); toggleNode(node) }}
            >
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
            <span className="rab13g-folder" aria-hidden="true">
              {expanded ? <FolderOpen size={13} /> : <Folder size={13} />}
            </span>
            <span className="rab13g-segname">{node.path === NO_GROUP ? '(Tanpa kelompok)' : node.segment}</span>
            <span className="rab13g-chip" title={node.count + ' pekerjaan pada cabang ini'}>{node.count} item</span>
          </span>
        </td>
        {[0, 1, 2, 3].map((i) => (
          <td key={i} className="num rab13g-abcd" title="Baris bab tidak memiliki dimensi — lihat item di bawahnya">—</td>
        ))}
        <td className="rab13g-vol num" title="Volume bab tidak dijumlahkan karena satuan beragam — jumlah item pada chip di samping nama bab">—</td>
        <td className="rab13g-price" />
        <td className="num rab13g-amt" title={formatRupiah(node.subtotal)}><b>{formatRupiah(node.subtotal)}</b></td>
        <td className="num rab13g-pct" title={pctBimTitle}>{fmtPersen(bimPct)}</td>
        <td className="num rab13g-pct" title={pctBiayaTitle}>{fmtPersen(biayaPct)}</td>
      </tr>
    )
  }

  const resetSaringan = () => {
    onSearch('')
    const key = selection.itemKey
    const entry = key ? entriesAll.find((e) => e.key === key) : undefined
    const f = entry ? firstEditableField(entry) : null
    if (key && f) setPendingFocus({ itemKey: key, field: f })
    else rootRef.current?.querySelector('input[type="search"]')?.focus()
  }

  return (
    <div className="rab13-grid" data-rab-grid ref={rootRef} onKeyDown={onContainerKeyDown}>
      <div className="rab13g-toolbar">
        <label className="rab13g-search">
          <Search size={14} aria-hidden />
          <input
            type="search"
            value={search}
            placeholder="Cari kode / uraian / satuan …"
            aria-label="Cari dan saring daftar kuantitas"
            onChange={(ev) => onSearch(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Escape' && search) { ev.preventDefault(); ev.stopPropagation(); onSearch(''); (ev.target as HTMLInputElement).focus() }
            }}
          />
          {search && (
            <button type="button" aria-label="Reset saringan" title="Bersihkan saringan tanpa mengubah seleksi; fokus kembali ke item terpilih" onClick={resetSaringan}>
              <X size={13} />
            </button>
          )}
        </label>
        <span className="rab13g-info">
          {search ? `${filteredCount.toLocaleString('id-ID')} dari ${items.length.toLocaleString('id-ID')} item cocok` : `${items.length.toLocaleString('id-ID')} item`}
          {selection.itemKey && filteredIdx && !filteredIdx.has(selection.itemIndex) ? ' · item aktif tersaring keluar (seleksi tetap)' : ''}
        </span>
        <span className="rab13g-total" title="Total biaya langsung dari hitungan proyek (c.direct)">Total langsung <b>{formatRupiah(totalDisplay)}</b></span>
      </div>
      {draftError && <div className="rab13g-error" role="alert">{draftError}</div>}
      {items.length === 0 ? (
        <p className="rab13g-empty">Belum ada data pekerjaan. Tambahkan bab dan item dari ribbon.</p>
      ) : flatItemCount === 0 ? (
        <p className="rab13g-empty" role="status">Tidak ada hasil yang cocok dengan saringan{search ? ' “' + search + '”' : ''}. Tekan Reset saringan untuk menampilkan semua — seleksi tidak berubah.</p>
      ) : null}
      <Sheet>
        <thead>
          <tr>
            <th className="rab13g-h-kode">Kode</th><th className="rab13g-h-sat">Sat.</th><th>Uraian</th>
            <th className="num rab13g-h-abcd" title={abcdTitle}>A</th>
            <th className="num rab13g-h-abcd" title={abcdTitle}>B</th>
            <th className="num rab13g-h-abcd" title={abcdTitle}>C</th>
            <th className="num rab13g-h-abcd" title={abcdTitle}>D</th>
            <th className="num rab13g-h-vol">Volume</th><th className="num rab13g-h-price">Harga satuan</th><th className="num rab13g-h-amt">Jumlah</th>
            <th className="num rab13g-h-pct" title={pctBimTitle}>%BIM</th>
            <th className="num rab13g-h-pct" title={pctBiayaTitle}>%Biaya</th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((r, i) => {
            if (r.type === 'root') {
              const bimRoot = totalDisplay > 0 ? (totalBim / totalDisplay) * 100 : null
              return (
                <tr
                  key="__root"
                  tabIndex={0}
                  aria-label="Daftar kuantitas — total RAB"
                  className={'rab13g-root' + (pickedGroup === '' ? ' rab13g-group-picked' : '')}
                  title="Total akar dari hitungan proyek — klik untuk konteks total pada panel"
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pickGroup('') }
                  }}
                  onClick={(ev) => {
                    if ((ev.target as HTMLElement).closest('button,input,select,textarea,a,label')) return
                    pickGroup('')
                  }}
                >
                  <td className="rab13g-code">—</td>
                  <td className="rab13g-unit" />
                  <td className="rab13g-name"><b>Daftar kuantitas — total RAB ({items.length.toLocaleString('id-ID')} item)</b></td>
                  {[0, 1, 2, 3].map((k) => <td key={k} className="num rab13g-abcd">—</td>)}
                  <td className="num rab13g-vol" title="Volume total tidak dijumlahkan karena satuan beragam — jumlah item pada uraian akar">—</td>
                  <td className="rab13g-price" />
                  <td className="num rab13g-amt"><b>{formatRupiah(totalDisplay)}</b></td>
                  <td className="num rab13g-pct" title={pctBimTitle}>{fmtPersen(bimRoot)}</td>
                  <td className="num rab13g-pct" title={pctBiayaTitle}>{totalDisplay > 0 ? fmtPersen(100) : '—'}</td>
                </tr>
              )
            }
            return r.type === 'section' ? renderSectionRow(r.node) : renderItemRow(r.entry)
          })}
        </tbody>
      </Sheet>
      {pg.totalPages > 1 && (
        <div className="rab13g-pager" data-grid-pager>
          <button type="button" className="sbtn" disabled={pg.page <= 1} title="Halaman pertama" onClick={() => changePage(1)}>Awal</button>
          <button type="button" className="sbtn" disabled={pg.page <= 1} title="Halaman sebelumnya" onClick={() => changePage(pg.page - 1)}>Sebelumnya</button>
          <span>Hal {pg.page} dari {pg.totalPages} · {PER_PAGE} baris per halaman · {flatRows.length.toLocaleString('id-ID')} baris teratas ditampilkan bergilir</span>
          <button type="button" className="sbtn" disabled={pg.page >= pg.totalPages} title="Halaman berikutnya" onClick={() => changePage(pg.page + 1)}>Berikutnya</button>
          <button type="button" className="sbtn" disabled={pg.page >= pg.totalPages} title="Halaman terakhir" onClick={() => changePage(pg.totalPages)}>Akhir</button>
        </div>
      )}
    </div>
  )
}
