import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react'
import Sheet from './Sheet'
import Cakupan from './Cakupan'
import { auditKuantitas, QsAuditPanel } from './QsAudit'
import { matcher } from './search'
import { formatRupiah } from './money'
import { tujuanEditRab } from './priceHealth'
import {
  buildWbsTree, findNode, flattenNodes, halamanPaging, isInBranch,
  parseAhspSource, parseItemBadges, splitGroup, NO_GROUP, WBS_SEP,
  type WbsNode,
} from './WbsModel'
import './BoqRab.css'

// Daftar Kuantitas ala referensi OBQ-17/27/28/32: pohon WBS biaya di kiri,
// tabel pekerjaan di tengah, inspeksi rincian/jejak asal/perhitungan di kanan.
// Angka selalu dari hitungan proyek yang diteruskan (rows = c.items); panel
// ini tidak menjumlahkan ulang rincian/bacaan. Tautan model hanya dikirim
// bila ID elemen benar-benar ada pada bacaan pekerjaan terpilih.

const fmt = (n: any) => (n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 4 }))
const money = (n: any) => formatRupiah(Number(n))

export function boqElementId(reading: any): string {
  for (const raw of [reading?.element_id, reading?.uid, reading?.key, reading?.id]) {
    const id = String(raw ?? '').trim()
    if (id) return id
  }
  return ''
}

export function boqKirimShowModel(elementId: string, extra?: any): boolean {
  const id = String(elementId ?? '').trim()
  if (!id) return false
  const uid = typeof extra?.uid === 'string' ? extra.uid.trim() : ''
  const link = typeof extra?.link === 'string' ? extra.link : undefined
  const detail: any = { v: 1, elementId: id }
  if (uid) detail.uid = uid
  if (link !== undefined) detail.link = link
  if (typeof extra?.key === 'string' && extra.key.trim()) detail.key = extra.key.trim()
  if (typeof extra?.modelId === 'string' && extra.modelId.trim()) detail.modelId = extra.modelId.trim()
  window.dispatchEvent(new CustomEvent('r11:show-model', { detail }))
  return true
}

function boqReadingCocok(r: any, id: string): boolean {
  const eq = (v: any) => typeof v === 'string' && v !== '' && v === id
  const eqCI = (v: any) => typeof v === 'string' && v !== '' && v.toLowerCase() === id.toLowerCase()
  const eid = typeof r?.element_id === 'string' ? r.element_id : '', uid = typeof r?.uid === 'string' ? r.uid : '', link = typeof r?.link === 'string' ? r.link : ''
  return eq(r?.key) || eqCI(eid) || eqCI(uid) || eq(r?.id)
    || (uid !== '' && `${link}|${uid}` === id) || (eid !== '' && `${link}|${eid}` === id)
}

type BoqInfo = { elementId: string; ok: boolean; count: number; codes: string[]; pesan: string } | null

export default function BoqRab({
  items = [], rows = [], analyses = [], resources = [],
  search = '', setSearch, group = '', setGroup,
  halRab = 1, setHalRab, targetId = '', focusRef = null, modelId = '', project = null, labelSumber, onEdit, onVolume, onGulir,
}: any) {
  const amounts = useMemo(
    () => (items || []).map((_: any, k: number) => Number.isFinite(rows?.[k]?.amount) ? rows[k].amount : 0),
    [items, rows],
  )
  const tree = useMemo(() => buildWbsTree(items || [], amounts), [items, amounts])
  const resByCode = useMemo(() => new Map((resources || []).map((r: any) => [r.code, r])), [resources])
  // AuditQS: dihitung sekali per data proyek (bukan per ketikan pencarian).
  const auditQs = useMemo(() => auditKuantitas(items || [], rows || [], analyses || []), [items, rows, analyses])
  // Gabungan per indeks untuk Cakupan: item asli + hasil hitung rows[i].
  const itemsCakupan = useMemo(
    () => (items || []).map((it: any, i: number) => ({ ...it, ...(rows?.[i] || {}) })),
    [items, rows],
  )

  const [openPaths, setOpenPaths] = useState<string[]>(() => tree.map((n) => n.path))
  const [treeQuery, setTreeQuery] = useState('')
  const [showTree, setShowTree] = useState(true)
  const [showInspector, setShowInspector] = useState(true)
  const [selectedKey, setSelectedKey] = useState('')
  const [elemenFilter, setElemenFilter] = useState<{ elementId: string; keys: string[] } | null>(null)
  const [elemenInfo, setElemenInfo] = useState<BoqInfo>(null)
  const [showAudit, setShowAudit] = useState(false)
  const fokusHalRef = useRef('')

  const keyOf = (item: any, idx: number) => (item?.id ? String(item.id) : `__boq_${idx}`)
  const entriesAll = useMemo(
    () => (items || []).map((item: any, idx: number) => ({ item, idx, key: keyOf(item, idx), more: Object.values(item || {}).filter((t) => typeof t === 'string').join(' ') })),
    [items],
  )
  const exactGroups = useMemo(
    () => [...new Set((items || []).map((i: any) => i?.group).filter(Boolean))] as string[],
    [items],
  )

  const bukaLeluhur = (path?: string) => {
    if (!path || path === NO_GROUP) return
    const segs = splitGroup(path)
    const anc: string[] = []
    for (let i = 1; i < segs.length; i++) anc.push(segs.slice(0, i).join(WBS_SEP))
    if (anc.length) setOpenPaths((prev) => [...new Set([...prev, ...anc])])
  }

  // Pencarian tepat ala pencarian proyek: pencocok yang sama dengan halaman
  // lain, nilai "more" dari field teks item yang sama.
  const q = String(search ?? '').trim().toLowerCase()
  const match = matcher(q)
  const filtered = entriesAll.filter(({ item, key, more }) =>
    (!group || isInBranch(item?.group, group)) &&
    (!elemenFilter || elemenFilter.keys.includes(key)) &&
    (!q || match({ ...item, more })),
  )

  // Paging RAB yang sama: 100 baris per halaman, halaman tujuan mengikuti
  // baris target rute/fokus bila ada.
  const PER_RAB = 100
  const fi = targetId ? filtered.findIndex(({ item }) => item?.id === targetId) : -1
  const pakaiFokus = fi >= 0 && fokusHalRef.current !== targetId
  const pg = halamanPaging(filtered.length, PER_RAB, halRab || 1, pakaiFokus ? fi : -1)
  const visible = filtered.slice(pg.start, pg.end)

  const selEntry = entriesAll.find((e) => e.key === selectedKey)
  const sel = selEntry?.item
  const selRow = selEntry ? (rows?.[selEntry.idx] || {}) : {}

  useEffect(() => {
    if (!selectedKey && filtered.length) setSelectedKey(filtered[0].key)
    // Hanya mengisi pilihan awal; pilihan pengguna tidak ditimpa saringan baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, filtered.length])

  useEffect(() => {
    if (!targetId) return
    const hit = entriesAll.find((e) => e.item?.id === targetId)
    fokusHalRef.current = targetId
    if (hit) {
      setSelectedKey(hit.key)
      setShowInspector(true)
      bukaLeluhur(hit.item?.group)
      const idx = filtered.findIndex(({ item }) => item?.id === targetId)
      if (idx >= 0) setHalRab(Math.floor(idx / PER_RAB) + 1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, items])

  useEffect(() => {
    if (group) bukaLeluhur(group)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group])

  // Kontrak masuk (R11 Integrasi): prop focusRef {token, seq} dari route shell
  // — berlaku juga saat komponen baru dipasang sesudah navigasi (event window
  // lama hilang sebelum mount). Token cocok pada readings mana pun
  // (element_id/uid/key/id/kanonis); semua kandidat ditampilkan.
  const fokusTraceRef = useRef<{ seq: number; token: string }>({ seq: -1, token: '' })
  useEffect(() => {
    const id = typeof focusRef?.token === 'string' ? focusRef.token.trim() : ''
    const seq = typeof focusRef?.seq === 'number' ? focusRef.seq : 0
    if (!id) return
    const sudah = fokusTraceRef.current
      if (sudah.seq === seq && sudah.token === id) return
    fokusTraceRef.current = { seq, token: id }
    const indexes: number[] = []
    const keys: string[] = []
    const codes: string[] = []
    ;(items || []).forEach((item: any, idx: number) => {
      const cocok = (item?.readings || []).some((r: any) => boqReadingCocok(r, id))
      if (cocok) {
        indexes.push(idx)
        keys.push(keyOf(item, idx))
        if (item?.code) codes.push(String(item.code))
      }
    })
    if (!indexes.length) {
      setElemenInfo({
        elementId: id, ok: false, count: 0, codes: [],
        pesan: `Elemen ${id} tidak ditemukan pada pekerjaan RAB proyek saat ini (belum tertaut ke readings). Saringan tidak diubah.`,
      })
      return
    }
    setElemenFilter({ elementId: id, keys })
    setElemenInfo({
      elementId: id, ok: true, count: indexes.length, codes,
      pesan: `Elemen ${id} tertaut ke ${indexes.length} pekerjaan${codes.length ? ` (${codes.join(', ')})` : ''}. Tabel disaring ke pekerjaan tersebut.`,
    })
    setSearch('')
    setGroup('')
    setHalRab(1)
    const first = (items || [])[indexes[0]]
    if (first) {
      setSelectedKey(keyOf(first, indexes[0]))
      setShowInspector(true)
      bukaLeluhur(first?.group)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRef?.token, focusRef?.seq, items])

  const pilihItem = (entry: { item: any; idx: number; key: string }) => {
    setSelectedKey(entry.key)
    setShowInspector(true)
  }

  const navigasiAudit = (key: string) => {
    const entry = entriesAll.find((e) => e.key === key)
    if (!entry) return
    setSearch('')
    setGroup('')
    setElemenFilter(null)
    setElemenInfo(null)
    setHalRab(Math.floor(entry.idx / PER_RAB) + 1)
    setSelectedKey(entry.key)
    setShowInspector(true)
    bukaLeluhur(entry.item?.group)
    setTimeout(() => {
      const id = entry.item?.id
      if (id) document.querySelector(`[data-item-id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
    }, 60)
  }

  const toggleCabang = (path: string) =>
    setOpenPaths((prev) => (prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]))

  const klikCabang = (path: string) => {
    setGroup(path === group ? '' : path)
    setHalRab(1)
    if (path !== group) {
      bukaLeluhur(path)
      setOpenPaths((prev) => (prev.includes(path) ? prev : [...prev, path]))
    }
  }

  const treeRow = (n: WbsNode) => {
    const expanded = openPaths.includes(n.path)
    const hasKids = n.children.length > 0
    const labelPath = n.path === NO_GROUP ? n.segment : n.path
    const subNilai = money(n.subtotal)
    return (
      <div
        key={n.path} data-depth={n.depth}
        className={'boq-trow' + (group === n.path ? ' boq-on' : '')}
        style={{ paddingLeft: 4 + n.depth * 12 }}
      >
        {hasKids ? (
          <button type="button" className="boq-ttoggle" aria-label={expanded ? 'Tutup cabang' : 'Buka cabang'} aria-expanded={expanded} onClick={() => toggleCabang(n.path)}>
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : <span className="boq-ttoggle" />}
        <button
          type="button" className="boq-tseg"
          title={`${labelPath} — ${n.count} pekerjaan — ${subNilai}`}
          aria-current={group === n.path ? 'true' : undefined}
          onClick={() => klikCabang(n.path)}
        >
          <span className="boq-tmain">
            <span className="boq-tline1">
              <span className="boq-tname">{n.segment}</span>
              <span className="boq-tcount">{n.count} pekerjaan</span>
            </span>
            <span className="boq-tsub" title={subNilai}>{subNilai}</span>
          </span>
        </button>
      </div>
    )
  }

  const renderNodes = (nodes: WbsNode[]): any => nodes.map((n) => (
    <React.Fragment key={n.path}>
      {treeRow(n)}
      {openPaths.includes(n.path) && n.children.length > 0 && renderNodes(n.children)}
    </React.Fragment>
  ))

  const treeMatches = treeQuery
    ? flattenNodes(tree).filter((n) => n.path !== NO_GROUP && n.path.toLowerCase().includes(treeQuery.toLowerCase()))
    : []
  const groupNode = group ? findNode(tree, group) : undefined
  const cabangAktifBukanLeaf = !!group && !exactGroups.includes(group)

  // Rincian pekerjaan terpilih
  const badges = sel ? parseItemBadges(sel) : null
  const selNode = sel ? findNode(tree, sel.group || NO_GROUP) : undefined
  const selAhsp = sel?.analysis ? (analyses || []).find((a: any) => a.code === sel.analysis) : null
  const selDetails: any[] = Array.isArray(sel?.details) ? sel.details : []
  const selReadings: any[] = Array.isArray(sel?.readings) ? sel.readings : []
  const selBars: any[] = Array.isArray(sel?.bars) ? sel.bars : []
  const fakta = (label: string, value: any) => (
    <div key={label} className="boq-fact"><span>{label}</span><b>{value === '' || value == null ? '—' : value}</b></div>
  )

  return (
    <div className={'boq' + (!showTree ? ' boq-notree' : '') + (!showInspector ? ' boq-noinsp' : '')}>
      <div className="boq-toolbar">
        <button type="button" className="sbtn boq-tbtn" aria-expanded={showTree} aria-controls="boq-tree" onClick={() => setShowTree((v) => !v)}>Panel WBS</button>
        <button type="button" className="sbtn boq-tbtn" aria-expanded={showInspector} aria-controls="boq-inspector" onClick={() => setShowInspector((v) => !v)}>Panel rincian</button>
        <button type="button" className="sbtn boq-tbtn" aria-expanded={showAudit} aria-controls="boq-audit" onClick={() => setShowAudit((v) => !v)}>
          Audit kuantitas{auditQs.warnings.length ? <span className="qs-badge" title={`${auditQs.warnings.length} kelompok indikasi`}>{auditQs.warnings.length}</span> : null}
        </button>
        <label className="boq-search">
          <Search size={15} />
          <input
            aria-label="Cari dalam tabel" placeholder="Cari kode atau uraian…" value={search}
            onChange={(e) => { setSearch(e.target.value); setHalRab(1) }}
          />
        </label>
        <select
          aria-label="Filter kelompok" value={exactGroups.includes(group) ? group : ''}
          onChange={(e) => { setGroup(e.target.value); setHalRab(1) }}
        >
          <option value="">Semua kelompok</option>
          {exactGroups.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        {cabangAktifBukanLeaf && (
          <span className="boq-chip" title={group}>
            Cabang: {group === NO_GROUP ? '(Tanpa kelompok)' : group}
            <button type="button" aria-label="Hapus filter cabang" onClick={() => { setGroup(''); setHalRab(1) }}><X size={12} /></button>
          </span>
        )}
        {elemenFilter && (
          <span className="boq-chip" title={elemenFilter.elementId}>
            Elemen: {elemenFilter.elementId}
            <button type="button" aria-label="Hapus saringan elemen" onClick={() => { setElemenFilter(null); setElemenInfo(null); setHalRab(1) }}><X size={12} /></button>
          </span>
        )}
        <small className="boq-count">{fmt(filtered.length)} baris</small>
      </div>

      {showAudit && (
        <QsAuditPanel warnings={auditQs.warnings} stats={auditQs.stats} onNavigate={navigasiAudit} onClose={() => setShowAudit(false)} />
      )}
      {/* titik-integrasi-cakupan: hanya bila Pages/integrator mengoper project aktual (project={p});
          itemsCakupan adalah { ...itemsAsli[i], ...rows[i] } per indeks. Lihat AuditQS-kontrak.md. */}
      {project && <Cakupan project={project} items={itemsCakupan} />}

      {elemenInfo && (
        <p className={'boq-status' + (elemenInfo.ok ? '' : ' boq-warn')} role="status" aria-live="polite">
          <span>{elemenInfo.pesan}</span>
          {elemenInfo.ok
            ? <button type="button" className="sbtn" onClick={() => { setElemenFilter(null); setElemenInfo(null); setHalRab(1) }}>Tampilkan semua</button>
            : <button type="button" className="sbtn" aria-label="Tutup status elemen" onClick={() => setElemenInfo(null)}><X size={12} /> Tutup</button>}
        </p>
      )}

      <div className="boq-body">
        {showTree && (
          <aside id="boq-tree" className="boq-tree panel" aria-label="Struktur WBS pekerjaan">
            <div className="boq-phead">
              <strong>Struktur WBS</strong>
              <button type="button" className="sbtn boq-mini" aria-expanded={showTree} onClick={() => setShowTree(false)}>Sembunyikan</button>
            </div>
            <label className="boq-tsearch">
              <Search size={13} />
              <input
                type="search" aria-label="Cari cabang WBS" placeholder="Cari cabang…"
                value={treeQuery} onChange={(e) => setTreeQuery(e.target.value)}
              />
            </label>
            <div className="boq-tall">
              <button
                type="button" className="boq-tseg" aria-current={!group ? 'true' : undefined}
                title={`Semua pekerjaan — ${items.length} pekerjaan`}
                onClick={() => { setGroup(''); setHalRab(1) }}
              >
                <span className="boq-tmain">
                  <span className="boq-tline1">
                    <span className="boq-tname">Semua pekerjaan</span>
                    <span className="boq-tcount">{items.length} pekerjaan</span>
                  </span>
                </span>
              </button>
            </div>
            <div className="boq-tbody">
              {!tree.length && <p className="boq-none">Belum ada data untuk bagian ini.</p>}
              {treeQuery
                ? (treeMatches.length
                  ? treeMatches.map((n) => (
                    <div
                      key={n.path} data-depth={n.depth}
                      className={'boq-trow' + (group === n.path ? ' boq-on' : '')}
                      style={{ paddingLeft: 4 + n.depth * 12 }}
                    >
                      <span className="boq-ttoggle" />
                      <button
                        type="button" className="boq-tseg"
                        title={`${n.path} — ${n.count} pekerjaan — ${money(n.subtotal)}`}
                        onClick={() => { klikCabang(n.path); setTreeQuery('') }}
                      >
                        <span className="boq-tmain">
                          <span className="boq-tline1">
                            <span className="boq-tname">{n.path}</span>
                            <span className="boq-tcount">{n.count} pekerjaan</span>
                          </span>
                          <span className="boq-tsub" title={money(n.subtotal)}>{money(n.subtotal)}</span>
                        </span>
                      </button>
                    </div>
                  ))
                  : <p className="boq-none">Tidak ada cabang yang cocok.</p>)
                : renderNodes(tree)}
            </div>
            {groupNode && (
              <div
                className="boq-tfoot"
                title={`${groupNode.path === NO_GROUP ? groupNode.segment : groupNode.path} — ${groupNode.count} pekerjaan — ${money(groupNode.subtotal)}`}
              >
                <strong>{groupNode.path === NO_GROUP ? groupNode.segment : groupNode.path}</strong> · {groupNode.count} pekerjaan · {money(groupNode.subtotal)}
              </div>
            )}
            {group && !groupNode && (
              <div className="boq-tfoot" title={group === NO_GROUP ? '(Tanpa kelompok)' : group}>
                <strong>{group === NO_GROUP ? '(Tanpa kelompok)' : group}</strong>
              </div>
            )}
          </aside>
        )}

        <section className="boq-center" aria-label="Tabel rencana anggaran">
          <div
            className="ws-scroll boq-scroll"
            onScroll={(e) => { if (onGulir) onGulir(e.currentTarget.scrollTop) }}
          >
            <Sheet>
              <thead><tr>
                <th>Kode</th><th>Sat.</th><th>Uraian pekerjaan</th>
                <th className="num">Volume</th><th className="num">Harga satuan</th><th className="num">Jumlah</th>
                <th>Sumber</th><th>Aksi</th>
              </tr></thead>
              <tbody>
                {visible.map(({ item, idx, key }) => {
                  const row = rows?.[idx] || {}
                  const isSel = key === selectedKey
                  const isTarget = !!targetId && item?.id === targetId
                  return (
                    <tr
                      key={key}
                      data-item-id={item?.id}
                      className={[isSel ? 'boq-selected' : '', isTarget ? 'route-target' : ''].filter(Boolean).join(' ') || undefined}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button,input,select,label,a,textarea')) return
                        pilihItem({ item, idx, key })
                      }}
                    >
                      <td className="boq-code" title={item?.code || undefined}>{item?.code ?? '—'}</td>
                      <td className="boq-unit">{item?.unit ?? '—'}</td>
                      <td>
                        <div className="ws-line boq-line">
                          <span>
                            <span className="boq-name" title={item?.name || undefined}>{item?.name ?? '—'}</span>
                            <small className="boq-group" title={(item?.group || item?.location || '') || undefined}>{item?.group || item?.location || ''}</small>
                          </span>
                        </div>
                      </td>
                      <td className="num boq-num">{fmt(row.qty)}</td>
                      <td className="num boq-num" title={money(row.hsp)}>{money(row.hsp)}</td>
                      <td className="num boq-num" title={money(row.amount)}><b>{money(row.amount)}</b></td>
                      <td className="boq-source"><span className="ws-tag">{labelSumber ? labelSumber(item) : '—'}</span></td>
                      <td className="boq-act">
                        <div className="ws-actions boq-actions">
                          <button type="button" className="sbtn" aria-current={isSel ? 'true' : undefined} onClick={() => pilihItem({ item, idx, key })}>Rincian</button>
                          <button type="button" className="sbtn" onClick={() => onEdit && onEdit(item)}>
                            {tujuanEditRab(item) === 'pembesian' ? 'Edit (BBS)' : 'Edit'}
                          </button>
                          {!!item?.readings?.length && (
                            <button type="button" className="sbtn" onClick={() => onVolume && onVolume(item)}>Volume &amp; pemetaan</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </Sheet>
          </div>
          {filtered.length > PER_RAB && (
            <div className="ws-controls boq-paging">
              <button type="button" className="sbtn" disabled={pg.page <= 1} onClick={() => setHalRab(pg.page - 1)}>Sebelumnya</button>
              <span>Hal {pg.page} dari {pg.totalPages} · {PER_RAB} per halaman</span>
              <button type="button" className="sbtn" disabled={pg.page >= pg.totalPages} onClick={() => setHalRab(pg.page + 1)}>Berikutnya</button>
            </div>
          )}
          {!filtered.length && (
            <p className="ws-empty">{items.length ? 'Tidak ada hasil yang cocok.' : 'Belum ada data untuk bagian ini.'}</p>
          )}
        </section>

        {showInspector && (
          <aside id="boq-inspector" className="boq-inspector panel" aria-label="Rincian pekerjaan terpilih">
            <div className="boq-phead">
              <strong>Rincian pekerjaan</strong>
              <span className="boq-pheadactions">
                <button type="button" className="sbtn boq-mini" aria-expanded={showAudit} aria-controls="boq-audit" onClick={() => setShowAudit(true)}>Audit kuantitas</button>
                <button type="button" className="sbtn boq-mini" aria-expanded={showInspector} onClick={() => setShowInspector(false)}>Sembunyikan</button>
              </span>
            </div>
            {!sel && <p className="boq-none">Klik baris di tabel untuk melihat rincian, jejak asal, perhitungan, dan elemen BIM tertaut.</p>}
            {sel && (
              <div className="boq-detail">
                <div className="boq-dtitle">
                  <b>{sel.code || '—'}</b>
                  <span>{sel.name || '—'}</span>
                  <span className="boq-dchips">
                    <span className="ws-tag">{labelSumber ? labelSumber(sel) : '—'}</span>
                    {!!sel.unit && <span className="ws-tag">{sel.unit}</span>}
                    {!!sel.analysis && <span className="ws-tag">AHSP {sel.analysis}</span>}
                    {!sel.analysis && Number(sel.price) > 0 && <span className="ws-tag">Harga langsung</span>}
                    {!!badges?.nonppn && <span className="ws-tag warn">[NONPPN]</span>}
                  </span>
                </div>

                <h3>Kelompok WBS</h3>
                <p className="boq-crumbs">
                  {splitGroup(sel.group).length
                    ? splitGroup(sel.group).map((s, i) => (
                      <React.Fragment key={i}>{i > 0 && <span aria-hidden="true"> › </span>}<span>{s}</span></React.Fragment>
                    ))
                    : '(Tanpa kelompok)'}
                </p>
                {selNode && (
                  <p
                    className="boq-small boq-tabular"
                    title={`${selNode.path === NO_GROUP ? selNode.segment : selNode.path} — ${selNode.count} pekerjaan — ${money(selNode.subtotal)}`}
                  >
                    Cakupan kelompok ini: {selNode.count} pekerjaan · {money(selNode.subtotal)}
                  </p>
                )}

                <h3>Identitas &amp; jejak asal</h3>
                {fakta('Kode', sel.code)}
                {fakta('Satuan', sel.unit)}
                {fakta('Kelompok', sel.group)}
                {fakta('Lokasi', sel.location)}
                {fakta('Kode AHSP tertaut', sel.analysis)}
                {fakta('Kode AHSP di sumber', parseAhspSource(sel.source))}
                {!sel.analysis && Number(sel.price) > 0 && fakta('Harga langsung item', money(sel.price))}
                <div className="boq-fact"><span>Sumber data proyek</span><b className="boq-wrap">{sel.source || '—'}</b></div>
                {sel.override_qty != null && fakta('Volume koreksi', `${fmt(sel.override_qty)} ${sel.unit || ''}`.trim())}
                {!!sel.reason && <div className="boq-fact"><span>Alasan koreksi</span><b className="boq-wrap">{sel.reason}</b></div>}

                <h3>Perhitungan</h3>
                <p className="boq-formula">{fmt(selRow.qty)} {sel.unit || ''} × {money(selRow.hsp)} = {money(selRow.amount)}</p>
                {fakta('Volume terhitung', `${fmt(selRow.qty)} ${sel.unit || ''}`.trim())}
                {fakta('Harga satuan', money(selRow.hsp))}
                {fakta('Jumlah', money(selRow.amount))}
                <p className="boq-small">Nilai ditampilkan dari hasil hitung proyek. Panel ini tidak menjumlahkan ulang rincian atau bacaan, sehingga subtotal tidak terhitung dua kali.</p>
                {selAhsp && (
                  <>
                    <p className="boq-small">AHSP {selAhsp.code} — {selAhsp.name || '—'} · {Array.isArray(selAhsp.components) ? selAhsp.components.length : 0} komponen.</p>
                    {(selAhsp.components || []).map((c: any, i: number) => {
                      const r = resByCode.get(c.code)
                      return (
                        <div key={i} className="boq-fact">
                          <span>{c.code} · {r?.name || 'Belum dipetakan'}</span>
                          <b>{fmt(c.coef)}{Number(c.divisor) > 0 && Number(c.divisor) !== 1 ? ` ÷ ${fmt(c.divisor)}` : ''} × {money(r?.price)}</b>
                        </div>
                      )
                    })}
                  </>
                )}

                <h3>Rincian kuantitas</h3>
                {selDetails.length > 0 && selDetails.map((d: any, i: number) => (
                  <div key={i} className="boq-fact">
                    <span>{fmt(d.qty)} {sel.unit || ''}{d.location ? ` · ${d.location}` : ''}</span>
                    <b className="boq-wrap">{d.note || '—'}</b>
                  </div>
                ))}
                {selBars.length > 0 && (
                  <>
                    <p className="boq-small">{selBars.length} baris pembesian (BBS).</p>
                    {selBars.map((b: any, i: number) => (
                      <div key={i} className="boq-fact">
                        <span>{b.mark || `Baris ${i + 1}`}{b.diameter != null ? ` · diameter ${fmt(b.diameter)}` : ''}{b.shape ? ` · ${b.shape}` : ''}</span>
                        <b>{b.count != null ? `${fmt(b.count)} batang` : '—'}{Array.isArray(b.segments) && b.segments.length ? ` · ${b.segments.map((s: any) => fmt(s)).join(' + ')}` : ''}</b>
                      </div>
                    ))}
                  </>
                )}
                {!selDetails.length && !selBars.length && (
                  <p className="boq-small">Tidak ada rincian terpisah; volume berasal dari jejak asal di atas.</p>
                )}

                <h3>Elemen BIM tertaut</h3>
                {selReadings.length > 0 ? selReadings.map((r: any, i: number) => {
                  const eid = boqElementId(r)
                  return (
                    <div key={i} className="boq-elem">
                      <span className="boq-elemmain">
                        <b>{r.label || r.family || sel.name || 'Elemen model'}</b>
                        <small>
                          ID: {eid || '—'}{r.level ? ` · ${r.level}` : ''}{r.method ? ` · ${r.method}` : ''}
                          {' · '}{fmt(r.qty)} {r.unit || sel.unit || ''}
                          {r.stale ? ' · Data lama (periksa)' : ''}
                        </small>
                        {!!r.source && <small>Sumber bacaan: {r.source}</small>}
                        {!eid && <small>ID elemen tidak tersedia — tautan model tidak dikirim.</small>}
                      </span>
                      {!!eid && (
                        <button type="button" className="sbtn boq-linkbtn" onClick={() => boqKirimShowModel(eid, { uid: r.uid, link: r.link, key: r.key, modelId })}>Lihat di model</button>
                      )}
                    </div>
                  )
                }) : (
                  <p className="boq-small">Tidak ada elemen BIM tertaut pada pekerjaan ini. Pekerjaan tanpa tautan model tetap termasuk dalam RAB.</p>
                )}

                <div className="ws-actions boq-dactions">
                  <button type="button" className="sbtn" onClick={() => onEdit && onEdit(sel)}>
                    {tujuanEditRab(sel) === 'pembesian' ? 'Edit (BBS)' : 'Edit'}
                  </button>
                  {!!selReadings.length && (
                    <button type="button" className="sbtn" onClick={() => onVolume && onVolume(sel)}>Volume &amp; pemetaan</button>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
