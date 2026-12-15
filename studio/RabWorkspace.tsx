import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Plus, Redo2, Search, Undo2, X } from 'lucide-react'
import RabGrid from './RabGrid'
import RabDetail from './RabDetail'
import RabModel from './RabModel'
import RabInput from './RabInput'
import { applyRabTransaction, createRabHistory, rabCanEditItem, type RabHistory } from './RabEdit'
import { rabResolveTokenForProject } from './RabSync'
import { rabWbsBuatJalurBab, rabWbsNomorAnakBerikutnya, rabWbsUsulanSegmen } from './RabWbs'
import { buildWbsTree } from './WbsModel'
import { auditKuantitas, QsAuditPanel } from './QsAudit'
import Cakupan from './Cakupan'
import { rabLoadUiState, rabSaveUiState } from './RabStorage'
import { RAB_EMPTY_SELECTION, type RabActions, type RabExternalModelPolicy, type RabProject, type RabSelection, type RabTransaction, type RabUiState } from './RabTypes'
import { hasDirtyEditor } from './shellExport'
import { formatRupiah, parseRupiah } from './money'
import { tujuanEditRab } from './priceHealth'
import './RabWorkspace.css'

export interface RabWorkspaceProps {
  project: RabProject
  computed: any
  session?: string | null
  targetId?: string
  focusRef?: { token: string; seq: number } | null
  modelId?: string
  projectKey?: string
  history?: RabHistory
  modelPolicy?: RabExternalModelPolicy
  onOpenLegacy: (page: number, route?: Record<string, any>) => void
  onAdvanced: (idx: number, route?: any) => void
  onSave: (next: any) => any
  onExport: (ext: string) => void
  onModeLama: () => void
}

const keyOf = (item: any, idx: number) => (item?.id ? String(item.id) : `__rab_${idx}`)
const money = (n: any) => formatRupiah(Number(n))

export default function RabWorkspace(props: RabWorkspaceProps) {
  const { project, computed } = props
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const rows: any[] = Array.isArray(computed?.items) ? computed.items : []
  const [ui, setUi] = useState<RabUiState>(() => rabLoadUiState())
  const [selection, setSelection] = useState<RabSelection>(RAB_EMPTY_SELECTION)
  const [msg, setMsg] = useState('')
  const [txError, setTxError] = useState('')
  const [saving, setSaving] = useState(false)
  const [histTick, setHistTick] = useState(0)
  const [inputKind, setInputKind] = useState<'ahsp' | 'paste' | null>(null)
  const [addDialog, setAddDialog] = useState<'section' | 'item' | null>(null)
  const [secForm, setSecForm] = useState({ code: '', summary: '' })
  const [itemForm, setItemForm] = useState({ code: '', name: '', unit: '', price: '' })
  const [preview, setPreview] = useState<{ elementId: string; field: string; value: number } | null>(null)
  const [showModel, setShowModel] = useState(true)
  const [pickedGroup, setPickedGroup] = useState<string | null>('')
  const [visibleInfo, setVisibleInfo] = useState<{ itemKeys: string[] | null; sectionPaths: string[] | null }>({ itemKeys: null, sectionPaths: null })

  const projectRef = useRef(project)
  const queueRef = useRef<Promise<boolean>>(Promise.resolve(true))
  const savingRef = useRef(false)
  const historyRef = useRef(props.history || createRabHistory())
  const pushedKeyRef = useRef<string | null>(null)
  const keyRef = useRef(props.projectKey || '')
  const focusSeqRef = useRef(-1)
  const selectionRef = useRef(selection)
  const inputKindRef = useRef(inputKind)
  const addDialogRef = useRef(addDialog)
  const previewRef = useRef(preview)
  const prevInputKindRef = useRef<string | null>(null)
  useEffect(() => { projectRef.current = project }, [project])
  useEffect(() => { selectionRef.current = selection }, [selection])
  useEffect(() => { inputKindRef.current = inputKind }, [inputKind])
  useEffect(() => { addDialogRef.current = addDialog }, [addDialog])
  useEffect(() => { previewRef.current = preview }, [preview])
  void histTick

  const simpanUi = useCallback((patch: Partial<RabUiState>) => {
    setUi((prev) => { const next = { ...prev, ...patch }; rabSaveUiState(next); return next })
  }, [])

  // Splitter geser 61/39 (Kontrak13 §7): penangan role=separator antara daftar dan zona model.
  // splitRight = lebar zona MODEL (%); nilai slider aria = lebar daftar (100-split) agar Panah Kanan memperlebar daftar.
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const splitRef = useRef(ui.splitRight)
  useEffect(() => { splitRef.current = ui.splitRight }, [ui.splitRight])
  const dragSplitRef = useRef<{ bersih: () => void } | null>(null)
  const aturSplit = useCallback((v: number) => {
    const jepit = Math.min(55, Math.max(25, Math.round(v * 10) / 10))
    if (jepit !== splitRef.current) simpanUi({ splitRight: jepit })
  }, [simpanUi])
  const mulaiGeserSplit = (ev: React.PointerEvent) => {
    const body = bodyRef.current
    if (!body) return
    ev.preventDefault()
    const x0 = ev.clientX
    const s0 = splitRef.current
    const lebar = body.getBoundingClientRect().width || 1
    try { (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId) } catch { /* penunjuk sintetis */ }
    const gerak = (pe: PointerEvent) => { aturSplit(s0 - ((pe.clientX - x0) / lebar) * 100) }
    const lepas = () => {
      window.removeEventListener('pointermove', gerak)
      window.removeEventListener('pointerup', lepas)
      window.removeEventListener('pointercancel', lepas)
      dragSplitRef.current = null
    }
    dragSplitRef.current = { bersih: lepas }
    window.addEventListener('pointermove', gerak)
    window.addEventListener('pointerup', lepas)
    window.addEventListener('pointercancel', lepas)
  }
  useEffect(() => () => { dragSplitRef.current?.bersih() }, [])
  const kunciSplit = (ev: React.KeyboardEvent) => {
    const langkah = ev.shiftKey ? 5 : 1
    if (ev.key === 'ArrowRight') { ev.preventDefault(); aturSplit(splitRef.current - langkah) }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); aturSplit(splitRef.current + langkah) }
    else if (ev.key === 'Home') { ev.preventDefault(); aturSplit(39) }
  }

  // Batas undo antarproyek: ganti berkas/proyek membersihkan history + seleksi.
  useEffect(() => {
    const k = props.projectKey || ''
    if (pushedKeyRef.current === null || pushedKeyRef.current !== k) {
      const gantiProyek = !!keyRef.current && !!k && keyRef.current !== k
      historyRef.current.clear()
      historyRef.current.push(projectRef.current)
      pushedKeyRef.current = k
      setHistTick((t) => t + 1)
      if (gantiProyek) {
        setSelection(RAB_EMPTY_SELECTION)
        setMsg('Proyek berganti — riwayat urung direset.')
      }
    }
    keyRef.current = k
  }, [props.projectKey])

  const auditQs = useMemo(() => auditKuantitas(items, rows, project?.analyses || []), [project, computed])
  const wbsTree = useMemo(() => buildWbsTree(items, rows.map((r: any) => Number(r?.amount) || 0)), [project, computed])
  const itemsCakupan = useMemo(() => items.map((it: any, i: number) => ({ ...it, ...(rows[i] || {}) })), [project, computed])
  const requireExternal = props.modelPolicy?.requireExternalSnapshot ?? true
  const resolveToken = useCallback(
    (token: string) => rabResolveTokenForProject(projectRef.current, token, { modelId: props.modelId || projectRef.current?.model || '' }),
    [props.modelId],
  )

  const selItem = selection.itemIndex >= 0 && selection.itemIndex < items.length ? items[selection.itemIndex] : undefined
  const canEditSel = selItem ? rabCanEditItem(project, selItem) : { ok: false, reasons: ['belum ada baris terpilih'] }

  const selectEntry = useCallback((idx: number, origin: RabSelection['origin'], elementId = '') => {
    const it = (projectRef.current?.items || [])[idx]
    if (!it) return
    setSelection({ itemKey: keyOf(it, idx), itemIndex: idx, sectionPath: String(it.group || ''), detailIndex: -1, elementId, origin })
    setPickedGroup(null)
  }, [])

  const targetGroupAktif = useCallback((): string => {
    if (typeof pickedGroup === 'string') return pickedGroup
    return selectionRef.current.sectionPath || ''
  }, [pickedGroup])

  const navigateItem = useCallback((itemKey: string) => {
    const list: any[] = projectRef.current?.items || []
    let idx = list.findIndex((it: any, i: number) => keyOf(it, i) === itemKey)
    if (idx < 0) {
      // HYBRID-2: kunci audit lama memakai `__boq_<idx>` untuk item tanpa id (QsAudit.qsItemKey),
      // sedangkan kunci SHELL memakai `__rab_<idx>` — terima alias lama (pola RabSync.rabItemIndexOfKey)
      // agar klik indikasi pada proyek impor tanpa id tetap menavigasi.
      const m = /^__boq_(\d+)$/.exec(String(itemKey || ''))
      if (m) { const n = Number(m[1]); if (n >= 0 && n < list.length) idx = n }
    }
    if (idx < 0) { setMsg('Baris tidak ditemukan pada proyek ini.'); return }
    selectEntry(idx, 'audit')
    setMsg('')
    setTimeout(() => {
      const id = list[idx]?.id
      if (id) document.querySelector(`[data-item-id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
    }, 60)
  }, [selectEntry])

  // HYBRID P1-2: judul/jenis kartu indikasi di QsAuditPanel lama tidak berhandler (hanya tombol
  // "Pilih baris"/chip kode yang menavigasi). SHELL (pemilik komposisi panel) mendelegasikan klik
  // di kartu — selain pada tombol/agen asli — ke baris pertama indikasi itu, tanpa menyunting panel lama.
  const auditKlikDelegasi = useCallback((ev: React.MouseEvent) => {
    const t = ev.target as HTMLElement | null
    if (!t || t.closest('button, a, input, select, textarea, [role="button"]')) return
    const kartu = t.closest('.qs-item') as HTMLElement | null
    if (!kartu || !kartu.parentElement) return
    const i = Array.from(kartu.parentElement.querySelectorAll('.qs-item')).indexOf(kartu)
    const w = auditQs.warnings[i] as any
    if (w?.itemKeys?.[0]) navigateItem(w.itemKeys[0])
  }, [auditQs.warnings, navigateItem])

  useEffect(() => {
    if (!props.targetId) return
    const idx = (project?.items || []).findIndex((it: any) => it?.id === props.targetId)
    if (idx >= 0) selectEntry(idx, 'route')
  }, [props.targetId, project, selectEntry])

  useEffect(() => {
    const fr = props.focusRef
    if (!fr?.token || fr.seq === focusSeqRef.current) return
    focusSeqRef.current = fr.seq
    const res = resolveToken(fr.token)
    if (res.status === 'found' && res.safeToActivate && res.itemKeys.length) {
      navigateItem(res.itemKeys[0])
      setSelection((prev) => ({ ...prev, elementId: fr.token, origin: 'route' }))
      setMsg(res.itemKeys.length > 1 ? `${res.itemKeys.length} item tertaut ke elemen ${fr.token} — yang pertama dipilih.` : '')
    } else {
      setMsg(res.message || `Elemen ${fr.token} tidak tertaut ke baris RAB pada proyek ini.`)
    }
  }, [props.focusRef, resolveToken, navigateItem])

  const simpanLangsung = useCallback(async (next: any, before: any): Promise<boolean> => {
    savingRef.current = true
    setSaving(true)
    try {
      const saved = await props.onSave(next)
      if (saved === false) { projectRef.current = before; setTxError('Simpan gagal — perubahan tidak diterapkan.'); return false }
      setTxError('')
      return true
    } catch (e) {
      projectRef.current = before
      setTxError('Simpan gagal: ' + String(e))
      return false
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }, [props])

  const transact = useCallback((tx: RabTransaction): Promise<boolean> => {
    const run = async (): Promise<boolean> => {
      const cur = projectRef.current
      let res: any
      try { res = applyRabTransaction(cur, tx) } catch (e) { setTxError('Transaksi ditolak: ' + String(e)); return false }
      if (!res?.ok || !res.next) { setTxError((res?.errors || []).join(' ') || 'Transaksi ditolak.'); return false }
      if (res.next.items === cur.items) { setTxError(''); return true } // no-op: tanpa save/push riwayat semu
      projectRef.current = res.next
      const ok = await simpanLangsung(res.next, cur)
      if (ok) { historyRef.current.push(res.next); setHistTick((t) => t + 1) }
      return ok
    }
    queueRef.current = queueRef.current.then(run, run)
    return queueRef.current
  }, [simpanLangsung])

  // Adapter sinkron untuk RabInput (kontrak boolean): terapkan sekarang,
  // simpan+push riwayat diantrekan pada antrean yang sama dengan transact agar
  // urung/ulangi selalu menunggu giliran (tanpa balapan savingRef).
  const inputTransact = useCallback((tx: RabTransaction): boolean => {
    const cur = projectRef.current
    let res: any
    try { res = applyRabTransaction(cur, tx) } catch (e) { setTxError('Transaksi ditolak: ' + String(e)); return false }
    if (!res?.ok || !res.next) { setTxError((res?.errors || []).join(' ') || 'Tidak dapat diterapkan.'); return false }
    if (res.next.items === cur.items) { setTxError(''); return true }
    projectRef.current = res.next
    queueRef.current = queueRef.current.then(async () => {
      const ok = await simpanLangsung(res.next, cur)
      if (ok) { historyRef.current.push(res.next); setHistTick((t) => t + 1) }
    }, async () => {
      const ok = await simpanLangsung(res.next, cur)
      if (ok) { historyRef.current.push(res.next); setHistTick((t) => t + 1) }
    })
    return true
  }, [simpanLangsung])

  // Urung/ulangi berjalan pada antrean yang sama dengan transact/inputTransact:
  // commit blur atau save yang sedang berjalan selesai (dan ter-push) lebih dulu,
  // baru langkah riwayat diambil — tidak ada lagi balapan savingRef yang membuang urung.
  const doUndo = useCallback(() => {
    const run = async (): Promise<void> => {
      const prev = historyRef.current.undo()
      if (!prev) { setMsg('Tidak ada yang dapat diurungkan.'); return }
      const before = projectRef.current
      const target = { ...prev, revision: before?.revision ?? prev?.revision }
      projectRef.current = target
      const ok = await simpanLangsung(target, before)
      if (!ok) historyRef.current.redo() // save gagal: kembalikan posisi riwayat
      setHistTick((t) => t + 1)
    }
    queueRef.current = queueRef.current.then(run, run)
  }, [simpanLangsung])

  const doRedo = useCallback(() => {
    const run = async (): Promise<void> => {
      const next = historyRef.current.redo()
      if (!next) { setMsg('Tidak ada yang dapat diulangi.'); return }
      const before = projectRef.current
      const target = { ...next, revision: before?.revision ?? next?.revision }
      projectRef.current = target
      const ok = await simpanLangsung(target, before)
      if (!ok) historyRef.current.undo() // save gagal: kembalikan posisi riwayat
      setHistTick((t) => t + 1)
    }
    queueRef.current = queueRef.current.then(run, run)
  }, [simpanLangsung])

  const bukaPaste = useCallback(() => {
    if (typeof pickedGroup === 'string') setSelection((prev) => ({ ...prev, sectionPath: pickedGroup }))
    setInputKind('paste')
  }, [pickedGroup])

  const duplikatKeGrup = useCallback(() => {
    const idx = selectionRef.current.itemIndex
    const src = (projectRef.current?.items || [])[idx]
    if (!src) { setMsg('Pilih item sumber lebih dulu.'); return }
    const target = targetGroupAktif()
    const copy: Record<string, any> = {
      ...src,
      id: (typeof crypto !== 'undefined' && 'randomUUID' in crypto) ? crypto.randomUUID() : 'rab-dup-' + Date.now(),
      code: '', group: target, readings: [], bars: [], override_qty: null, reason: '', weekly: [], predecessor: '',
      details: (Array.isArray(src.details) ? src.details : []).map((d: any) => ({ ...d })),
      source: `${String(src.source || 'Manual').trim()} · Duplikat ${String(src.code || '')}`.trim(),
    }
    void transact({ kind: 'add-item', sectionPath: target, item: copy })
  }, [transact, targetGroupAktif])

  const actions: RabActions = useMemo(() => ({
    onSelect: (sel: RabSelection) => {
      setSelection(sel)
      if (sel.itemKey) setPickedGroup(null)
      else if (sel.origin === 'grid') setPickedGroup(sel.sectionPath || '')
    },
    onTransact: (tx: RabTransaction) => { void transact(tx) },
    onNavigateItem: navigateItem,
    onOpenLegacy: (page: number, route?: Record<string, any>) => props.onOpenLegacy(page, route),
    onOpenInput: (kind: 'ahsp' | 'paste') => { if (kind === 'paste') bukaPaste(); else setInputKind(kind) },
  }), [navigateItem, transact, props, bukaPaste])

  const onSelectModel = useCallback((sel: RabSelection) => {
    if (sel.elementId) {
      const res = resolveToken(sel.elementId)
      if (res.status === 'found' && res.safeToActivate && res.itemKeys.length) {
        navigateItem(res.itemKeys[0])
        setSelection((prev) => ({ ...prev, elementId: sel.elementId, origin: 'model' }))
        setMsg(res.itemKeys.length > 1 ? `${res.itemKeys.length} item tertaut ke elemen ini — yang pertama dipilih.` : '')
        return
      }
      setSelection((prev) => ({ ...prev, elementId: sel.elementId, origin: 'model' }))
      setMsg(res.message || `Objek ${sel.elementId} tidak tertaut ke baris RAB khusus — seleksi baris tetap.`)
      return
    }
    setSelection(sel)
  }, [resolveToken, navigateItem])

  const fokusCari = useCallback(() => {
    const el = document.querySelector('[data-rab-grid] input[type="search"]') as HTMLElement | null
    if (el) { el.focus(); (el as HTMLInputElement).select?.() }
    else setMsg('Kotak cari grid tidak ditemukan pada tampilan ini — buka Mode lama untuk pencarian lama.')
  }, [])

  useEffect(() => {
    const handler = (ev: KeyboardEvent) => {
      if (inputKindRef.current) return
      if (ev.key === 'Escape' && (addDialogRef.current || previewRef.current)) {
        setAddDialog(null); setPreview(null); return
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'd') { ev.preventDefault(); duplikatKeGrup(); return }
      const mod = ev.ctrlKey || ev.metaKey
      const kunci = ev.key.toLowerCase()
      if (mod && (kunci === 'z' || kunci === 'y')) {
        // Urung/ulangi aplikasi: di sel grid (draf bersih — draf kotor sudah dibatalkan RabGrid)
        // dan di luar isian teks diperkenankan; di isian lain tetap undo teks native.
        const targetEl = ev.target as HTMLElement | null
        const diSelGrid = !!targetEl?.closest?.('[data-rab-grid] input[data-edit-field]')
        const mengetikLain = /INPUT|TEXTAREA|SELECT/.test(targetEl?.tagName || '') || !!targetEl?.isContentEditable
        if (diSelGrid || !mengetikLain) {
          ev.preventDefault()
          if (kunci === 'y' || ev.shiftKey) doRedo(); else doUndo()
        }
        return
      }
      const mengetik = /INPUT|TEXTAREA|SELECT/.test((ev.target as HTMLElement)?.tagName || '') || (ev.target as HTMLElement)?.isContentEditable
      if (mengetik) return
      if (mod && ev.key.toLowerCase() === 'd') { ev.preventDefault(); if (selectionRef.current.itemKey) void transact({ kind: 'duplicate-item', itemKey: selectionRef.current.itemKey }) }
      else if (mod && ev.shiftKey && ev.key.toLowerCase() === 'e') { ev.preventDefault(); setInputKind('paste') }
      else if (ev.key === 'F2') {
        if ((ev.target as HTMLElement)?.closest?.('[data-rab-grid]')) return
        ev.preventDefault(); if (selectionRef.current.itemKey) setInputKind('ahsp')
      }
      else if (mod && ev.key.toLowerCase() === 'f') { ev.preventDefault(); fokusCari() }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [doUndo, doRedo, transact, fokusCari, duplikatKeGrup])

  // Dialog AHSP/tempel tutup -> fokus kembali ke sel item terpilih (bukan BODY),
  // agar Ctrl+Z berikutnya dan pengetikan lanjut bekerja dari sel editor.
  // Sesudah echo save, sel harga AHSP bisa berubah jadi span (input lama terlepas
  // dari DOM -> fokus jatuh ke BODY), jadi percobaan diulang sekali sesudah
  // project berubah selama target belum kedaluwarsa/seleksi belum pindah.
  const fokusDialogRef = useRef<{ itemKey: string; field: string; batas: number } | null>(null)
  const fokuskanSel = useCallback((itemKey: string, field: string): boolean => {
    const esc = (window as any).CSS?.escape ? (window as any).CSS.escape(itemKey) : itemKey.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    const el = document.querySelector(`tr[data-item-id="${esc}"] input[data-edit-field="${field}"]`) || document.querySelector(`tr[data-item-id="${esc}"] input[data-edit-field]`)
    if (!el) return false
    ;(el as HTMLElement).focus()
    return true
  }, [])
  useEffect(() => {
    const prev = prevInputKindRef.current
    prevInputKindRef.current = inputKind
    if (!prev || inputKind) return
    const key = selectionRef.current.itemKey
    if (!key) return
    const target = { itemKey: key, field: prev === 'ahsp' ? 'price' : 'name', batas: Date.now() + 2500 }
    fokusDialogRef.current = target
    const raf = requestAnimationFrame(() => { fokuskanSel(key, target.field) })
    const t = setTimeout(() => { if (fokusDialogRef.current === target) fokusDialogRef.current = null }, 2600)
    return () => { cancelAnimationFrame(raf); clearTimeout(t) }
  }, [inputKind, fokuskanSel])
  useEffect(() => {
    const t = fokusDialogRef.current
    if (!t) return
    if (Date.now() > t.batas || selectionRef.current.itemKey !== t.itemKey) { fokusDialogRef.current = null; return }
    if (fokuskanSel(t.itemKey, t.field)) fokusDialogRef.current = null
  }, [project, fokuskanSel])

  const bukaDialogBab = () => {
    const parent = targetGroupAktif()
    const usulan = rabWbsUsulanSegmen(projectRef.current, parent, parent ? 'Subbab baru' : 'Bab baru')
    setSecForm({ code: '', summary: usulan })
    setAddDialog('section')
  }

  const kirimSection = () => {
    const parentPath = targetGroupAktif()
    const buat = rabWbsBuatJalurBab(projectRef.current, parentPath, secForm.summary)
    if (buat.error || !buat.path) { setTxError(buat.error || 'Nama bab tidak valid.'); return }
    setTxError('')
    setSecForm({ code: '', summary: '' })
    setSelection((prev) => ({ ...prev, itemKey: '', itemIndex: -1, sectionPath: buat.path, detailIndex: -1 }))
    setPickedGroup(buat.path)
    setMsg(`Subbab ${buat.path} siap — lengkapi item pertama agar tampil di pohon (belum ada yang disimpan).`)
    setAddDialog('item')
  }
  const kirimItem = () => {
    const tujuan = targetGroupAktif()
    if (pickedGroup === null && !selection.sectionPath) { setTxError('Pilih bab lebih dulu, lalu Tambah Item.'); return }
    const harga = itemForm.price.trim() === '' ? 0 : parseRupiah(itemForm.price)
    if (harga === null || harga < 0) { setTxError('Harga tidak valid. Gunakan 140.000 atau 140000,50 — titik adalah pemisah ribuan.'); return }
    const item: Record<string, any> = {
      id: crypto.randomUUID(), code: itemForm.code.trim(), name: itemForm.name.trim(), group: tujuan,
      unit: itemForm.unit.trim(), location: '', analysis: '', price: harga, source: 'Manual',
      details: [{ qty: 1, location: '', note: '' }], readings: [], bars: [], override_qty: null, reason: '', weekly: [], predecessor: '', rap: 0, rules: [],
    }
    const ok = inputTransact({ kind: 'add-item', sectionPath: tujuan, item })
    if (ok) {
      const daftar = projectRef.current?.items || []
      let idxBaru = daftar.findIndex((it: any) => it?.id === item.id)
      if (idxBaru < 0 && item.code) idxBaru = daftar.findIndex((it: any) => it?.code === item.code)
      if (idxBaru >= 0) selectEntry(idxBaru, 'detail')
      setAddDialog(null); setItemForm({ code: '', name: '', unit: '', price: '' })
    }
  }

  const affectedPreview = useMemo(() => {
    if (!preview) return { list: [] as any[], message: '', safe: false }
    const res = resolveToken(preview.elementId)
    const bolehTampil = res.status === 'found' && (!requireExternal || res.safeToActivate)
    const list = !bolehTampil ? [] : res.itemKeys.map((k) => {
      const idx = items.findIndex((it: any, i: number) => keyOf(it, i) === k)
      const row = rows[idx] || {}
      return { key: k, idx, code: items[idx]?.code || k, name: items[idx]?.name || '', qty: row.qty, hsp: row.hsp, amount: row.amount }
    }).filter((x) => x.idx >= 0)
    return { list, message: res.message, safe: res.safeToActivate }
  }, [preview, resolveToken, requireExternal, project, computed])

  const hist = historyRef.current
  const drafKotor = (() => { try { return hasDirtyEditor() } catch { return false } })()
  const footerLabel = saving ? 'Menyimpan…' : txError ? 'Perubahan terakhir gagal disimpan' : drafKotor ? 'Ada draf editor belum disimpan' : 'Siap'

  return (
    <div className="rab13-root" data-rab-shell data-rab-mode="utama">
      <div className="rab13-ribbon" data-rab-ribbon role="toolbar" aria-label="Ribbon RAB utama">
        <div className="rab13-group">
          <button type="button" className="sbtn rab13-btn" data-action="undo" disabled={!hist.canUndo} title={hist.canUndo ? 'Urung (Ctrl+Z)' : 'Tidak ada yang dapat diurungkan'} onClick={doUndo}><Undo2 size={14} aria-hidden /> Urung</button>
          <button type="button" className="sbtn rab13-btn" data-action="redo" disabled={!hist.canRedo} title={hist.canRedo ? 'Ulangi (Ctrl+Shift+Z)' : 'Tidak ada yang dapat diulangi'} onClick={doRedo}><Redo2 size={14} aria-hidden /> Ulangi</button>
        </div>
        <div className="rab13-group">
          <button type="button" className="sbtn rab13-btn" data-action="add-section" title="Tambah subbab pada bab/kelompok aktif (nama diusulkan, dapat diubah; Ctrl+Shift+B di grid juga menargetkan bab aktif)" onClick={bukaDialogBab}><Plus size={14} aria-hidden /> Tambah subbab</button>
          <button type="button" className="sbtn rab13-btn" data-action="add-item" disabled={pickedGroup === null && !selection.sectionPath} title={targetGroupAktif() ? `Tambah item di ${targetGroupAktif()} (Ctrl+Enter)` : 'Tambah item di akar (tanpa kelompok)'} onClick={() => setAddDialog('item')}><Plus size={14} aria-hidden /> Item</button>
          <button type="button" className="sbtn rab13-btn" data-action="duplicate" disabled={!selection.itemKey} title={selection.itemKey ? 'Duplikat item aktif (Ctrl+D)' : 'Pilih item lebih dulu'} onClick={() => void transact({ kind: 'duplicate-item', itemKey: selection.itemKey })}><Copy size={14} aria-hidden /> Duplikat</button>
          <button type="button" className="sbtn rab13-btn" data-action="duplicate-to-group" disabled={!selItem} title={selItem ? `Salin item aktif sebagai item manual baru di kelompok aktif (${targetGroupAktif() || 'akar/tanpa kelompok'}) — bacaan/BBS tidak digandakan` : 'Pilih item sumber lebih dulu'} onClick={duplikatKeGrup}><Copy size={14} aria-hidden /> Duplikat ke grup</button>
          <button type="button" className="sbtn rab13-btn" data-action="root-total" title="Tampilkan total akar pada panel detail (dari hitungan mesin)" onClick={() => { setPickedGroup(''); setSelection((prev) => ({ ...prev, itemKey: '', itemIndex: -1, sectionPath: '', detailIndex: -1 })); setMsg('Total RAB (akar) — panel detail menampilkan rekap dari mesin.') }}>Total RAB</button>
        </div>
        <div className="rab13-group">
          <button type="button" className="sbtn rab13-btn" data-action="ahsp" disabled={!selection.itemKey} title={selection.itemKey ? 'Harga AHSP item aktif (F2)' : 'Pilih item lebih dulu'} onClick={() => setInputKind('ahsp')}>Harga AHSP</button>
          <button type="button" className="sbtn rab13-btn" data-action="paste" title="Tempel Excel batch ke kelompok aktif (Ctrl+Shift+E)" onClick={bukaPaste}>Tempel Excel</button>
          <button type="button" className="sbtn orange rab13-btn" data-action="save" disabled={saving} title="Simpan proyek .tre3 (save lama)" onClick={() => void simpanLangsung(projectRef.current, projectRef.current)}><Check size={14} aria-hidden /> Simpan</button>
        </div>
        <div className="rab13-group">
          <button type="button" className="sbtn rab13-btn" data-action="search" title="Cari (Ctrl+F)" onClick={fokusCari}><Search size={14} aria-hidden /> Cari</button>
          <button type="button" className="sbtn rab13-btn" data-action="audit" aria-expanded={ui.showAudit} aria-controls="boq-audit" onClick={() => simpanUi({ showAudit: !ui.showAudit })}>Audit kuantitas{auditQs.warnings.length ? <span className="qs-badge" title={`${auditQs.warnings.length} kelompok indikasi`}>{auditQs.warnings.length}</span> : null}</button>
          <button type="button" className="sbtn rab13-btn" data-action="cakupan" aria-expanded={ui.showCakupan} onClick={() => simpanUi({ showCakupan: !ui.showCakupan })}>Cakupan</button>
          <button type="button" className="sbtn rab13-btn" data-action="model-toggle" aria-expanded={showModel} aria-controls="model-zone" onClick={() => setShowModel((v) => !v)}>Panel model</button>
        </div>
        <div className="rab13-group rab13-legacy">
          <button type="button" className="sbtn rab13-btn" onClick={() => props.onOpenLegacy(2)}>Harga lama</button>
          <button type="button" className="sbtn rab13-btn" disabled={!selItem} title={selItem ? 'Pemetaan Revit item aktif' : 'Pilih item lebih dulu'} onClick={() => props.onAdvanced(tujuanEditRab(selItem) === 'pembesian' ? 11 : 10, selItem ? { itemId: selItem.id, kembali: 'rab' } : undefined)}>Pemetaan Revit</button>
          <button type="button" className="sbtn rab13-btn" disabled={!selItem} title={selItem ? 'Editor lama item aktif' : 'Pilih item lebih dulu'} onClick={() => props.onAdvanced(tujuanEditRab(selItem) === 'pembesian' ? 11 : 2, selItem ? { itemId: selItem.id, kembali: 'rab' } : undefined)}>Edit lama</button>
          <button type="button" className="sbtn rab13-btn" onClick={() => props.onOpenLegacy(4)}>Jadwal</button>
          <button type="button" className="sbtn rab13-btn" onClick={() => props.onOpenLegacy(5)}>Dokumen/Ekspor</button>
          <button type="button" className="sbtn rab13-btn" data-action="daftar-proyek" title="Daftar proyek (halaman lama)" onClick={() => props.onOpenLegacy(6)}>Daftar proyek</button>
          <button type="button" className="sbtn rab13-btn" data-action="integrasi-revit" title="Integrasi Revit (halaman lama)" onClick={() => props.onOpenLegacy(7)}>Integrasi Revit</button>
          <button type="button" className="sbtn rab13-btn" data-action="legacy-mode" onClick={() => props.onModeLama()}>Mode lama</button>
        </div>
      </div>

      {ui.showAudit && (
        <div onClick={auditKlikDelegasi}>
          <QsAuditPanel warnings={auditQs.warnings} stats={auditQs.stats} onNavigate={navigateItem} onClose={() => simpanUi({ showAudit: false })} />
        </div>
      )}
      {/* titik-integrasi-cakupan: project aktual dari Pages (p), items gabungan per indeks — Kontrak13 §3.4 */}
      {ui.showCakupan && <Cakupan project={project} items={itemsCakupan} />}

      <div ref={bodyRef} className={'rab13-body' + (showModel ? '' : ' rab13-body-tanpa-model')} style={{ '--rab13-split': `${ui.splitRight}%` } as React.CSSProperties}>
        <div className="rab13-main">
          <RabGrid project={project} rows={rows} totalDirect={Number(computed?.direct) || 0} selection={selection} actions={actions} onOpenInput={(k) => setInputKind(k)} onVisibleChange={setVisibleInfo} {...({ onPickGroup: (g: string | null) => setPickedGroup(g) } as any)} />
          <RabDetail
            project={project} rows={rows} selection={selection} actions={actions}
            selectionVisible={visibleInfo.itemKeys == null ? undefined : selection.itemKey ? visibleInfo.itemKeys.includes(selection.itemKey) : selection.sectionPath ? (visibleInfo.sectionPaths ? visibleInfo.sectionPaths.includes(selection.sectionPath) : visibleInfo.itemKeys.length > 0) : false}
            visibleItemKeys={visibleInfo.itemKeys}
            initialTab={ui.detailTab}
            onTabChange={(t) => simpanUi({ detailTab: t })}
            onOpenAdvanced={(idx, rt) => props.onAdvanced(idx, rt)}
            {...({ pickedGroup, projectTotals: computed } as any)}
          />
        </div>
        {showModel && (
          <RabModel
            project={project} rows={rows} selection={selection}
            modelId={props.modelId || project?.model || ''} focusRef={props.focusRef || null} session={props.session || null}
            onSelect={onSelectModel} onNavigateItem={navigateItem}
            onPreviewRevision={(req) => setPreview(req)}
          />
        )}
        {showModel && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Geser pembagi panel: lebar daftar kuantitas terhadap panel model"
            aria-valuemin={45}
            aria-valuemax={75}
            aria-valuenow={Math.round(100 - ui.splitRight)}
            aria-valuetext={`Daftar kuantitas ${Math.round(100 - ui.splitRight)}% · Panel model ${Math.round(ui.splitRight)}%`}
            tabIndex={0}
            data-rab-splitter
            className="rab13-splitter"
            title="Geser untuk mengubah lebar panel model (Panah kiri/kanan; klik dua kali untuk reset 61/39)"
            onPointerDown={mulaiGeserSplit}
            onKeyDown={kunciSplit}
            onDoubleClick={() => aturSplit(39)}
          />
        )}
      </div>

      {addDialog && (
        <div className="rab13-overlay" role="dialog" aria-modal="true" aria-label={addDialog === 'section' ? 'Tambah bab' : 'Tambah item'}>
          <form
            className="rab13-dialog panel"
            onSubmit={(e) => { e.preventDefault(); if (addDialog === 'section') kirimSection(); else kirimItem() }}
          >
            <div className="rab13-dhead">
              <strong>{addDialog === 'section' ? 'Tambah bab' : 'Tambah item'}</strong>
              <button type="button" className="sbtn rab13-btn" aria-label="Tutup" onClick={() => setAddDialog(null)}><X size={14} /></button>
            </div>
            {addDialog === 'section' ? (
              <>
                <label>Nama {targetGroupAktif() ? 'subbab' : 'bab'}<input autoFocus required value={secForm.summary} onChange={(e) => setSecForm({ ...secForm, summary: e.target.value })} /></label>
                <p className="rab13-note">Induk: {targetGroupAktif() || '(akar Daftar kuantitas)'} · Nomor tampilan berikutnya: {rabWbsNomorAnakBerikutnya(wbsTree, targetGroupAktif())?.caption || '—'} (caption dihitung dari posisi pohon, tidak disimpan). Bab tampil sesudah item pertama masuk — lanjutkan ke dialog item.</p>
              </>
            ) : (
              <>
                <label>Kode item<input autoFocus value={itemForm.code} onChange={(e) => setItemForm({ ...itemForm, code: e.target.value })} placeholder="Otomatis bila dikosongkan" /><small>Kosongkan untuk usulan kode unik dari RabEdit; kode pekerjaan harus unik, kode AHSP boleh berulang.</small></label>
                <label>Uraian<input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} /></label>
                <label>Satuan<input required value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} /></label>
                <label>Harga langsung (Rp)<input inputMode="decimal" value={itemForm.price} onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })} /><small>Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89. Setelah item dibuat, F2 untuk memilih AHSP.</small></label>
                <p className="rab13-note">Bab tujuan: {targetGroupAktif() || '(akar — tanpa kelompok)'}</p>
              </>
            )}
            <div className="rab13-dactions">
              <button type="button" className="sbtn rab13-btn" onClick={() => setAddDialog(null)}>Batal (Esc)</button>
              <button type="submit" className="sbtn orange rab13-btn" disabled={addDialog === 'section' ? !secForm.summary.trim() : (!itemForm.name.trim() || !itemForm.unit.trim())}>{addDialog === 'section' ? 'Lanjut ke item' : 'Tambahkan'}</button>
            </div>
          </form>
        </div>
      )}

      {preview && (
        <div className="rab13-overlay" role="dialog" aria-modal="true" aria-label="Pratinjau revisi model">
          <div className="rab13-dialog panel">
            <div className="rab13-dhead">
              <strong>Pratinjau revisi {preview.field} → {preview.value}</strong>
              <button type="button" className="sbtn rab13-btn" aria-label="Tutup pratinjau" onClick={() => setPreview(null)}><X size={14} /></button>
            </div>
            <p className="rab13-note">Elemen <strong>{preview.elementId}</strong> — pratinjau saja, tidak ada data yang diubah otomatis. Sumber model harus snapshot RVT eksternal yang cocok (model+stamp); tanpa itu item tidak diaktifkan di sini.</p>
            {requireExternal && !affectedPreview.safe && <p className="rab13-note" role="status">{affectedPreview.message || 'Token elemen tidak aman diaktifkan dari sumber eksternal saat ini.'}</p>}
            {affectedPreview.list.length ? (
              <ul className="rab13-prevlist">
                {affectedPreview.list.map((x) => (
                  <li key={x.key}><strong>{x.code}</strong> {x.name} — volume {x.qty ?? '—'}, harga {money(x.hsp)}, jumlah {money(x.amount)}</li>
                ))}
              </ul>
            ) : <p className="rab13-note">Tidak ada item RAB yang dapat diaktifkan untuk elemen ini dari sumber eksternal yang cocok. Hubungkan/ambil model Revit yang benar, atau teruskan lewat Volume &amp; pemetaan.</p>}
            <div className="rab13-dactions">
              <button type="button" className="sbtn rab13-btn" onClick={() => setPreview(null)}>Tutup (Esc)</button>
              <button type="button" className="sbtn rab13-btn" disabled={!affectedPreview.list.length} onClick={() => { const f = affectedPreview.list[0]; props.onOpenLegacy(1, f?.idx != null && items[f.idx]?.id ? { itemId: items[f.idx].id } : undefined); setPreview(null) }}>Buka di Volume &amp; pemetaan</button>
            </div>
          </div>
        </div>
      )}

      {inputKind && (
        <RabInput project={project} selection={selection} kind={inputKind} onTransact={inputTransact} onClose={() => setInputKind(null)} />
      )}

      <footer className="rab13-footer" data-rab-footer>
        <span className="rab13-footstat" role="status" aria-live="polite">
          {selItem ? <>Rincian pekerjaan terpilih: <b>{selItem.code || '—'}</b> — {selItem.name || '—'}</> : 'Belum ada baris terpilih'}
          {!canEditSel.ok && selItem ? ` · ${canEditSel.reasons.join('; ')}` : ''}
        </span>
        {msg && <span className="rab13-footmsg">{msg}</span>}
        {txError && <span className="rab13-footerr" role="alert">{txError}</span>}
        <span className="rab13-footdirty">{footerLabel}</span>
        <span className="rab13-footacts">
          <button type="button" className="sbtn rab13-btn" disabled={!hist.canUndo} title={hist.canUndo ? 'Urung (Ctrl+Z)' : 'Tidak ada yang dapat diurungkan'} onClick={doUndo}><Undo2 size={13} aria-hidden /> Urung</button>
          <button type="button" className="sbtn rab13-btn" disabled={!hist.canRedo} title={hist.canRedo ? 'Ulangi (Ctrl+Shift+Z)' : 'Tidak ada yang dapat diulangi'} onClick={doRedo}><Redo2 size={13} aria-hidden /> Ulangi</button>
          <button type="button" className="sbtn rab13-btn" data-action="legacy-mode" onClick={() => props.onModeLama()}>Mode lama</button>
        </span>
      </footer>
    </div>
  )
}
