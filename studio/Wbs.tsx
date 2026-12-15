import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Copy, Search } from 'lucide-react'
import {
  buildWbsTree, duplicateBranchItems, findNode, flattenNodes, splitGroup,
  NO_GROUP, WBS_SEP, type WbsNode,
} from './WbsModel'

const rp = (n: number) =>
  Number.isFinite(n) ? `Rp${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}` : 'Rp—'

export default function WbsTree({ items, amounts, selected, onSelect, onDuplicate, busy }: any) {
  const tree = useMemo(() => buildWbsTree(items || [], amounts || []), [items, amounts])
  const [open, setOpen] = useState<string[]>([])
  const [tq, setTq] = useState('')
  const [dupOpen, setDupOpen] = useState(false)
  const [dupName, setDupName] = useState('')
  const [dupError, setDupError] = useState('')
  const counter = useRef(0)
  const selectedNode = selected ? findNode(tree, selected) : undefined

  useEffect(() => {
    if (!selected || selected === NO_GROUP) return
    const segs = splitGroup(selected)
    const ancestors: string[] = []
    for (let i = 1; i < segs.length; i++) ancestors.push(segs.slice(0, i).join(WBS_SEP))
    if (ancestors.length) setOpen((prev) => [...new Set([...prev, ...ancestors])])
  }, [selected])

  const toggle = (path: string) =>
    setOpen((prev) => (prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]))

  const matches = tq
    ? flattenNodes(tree).filter(
        (n) => n.path !== NO_GROUP && n.path.toLowerCase().includes(tq.toLowerCase()),
      )
    : []

  const row = (n: WbsNode) => {
    const expanded = open.includes(n.path)
    const hasKids = n.children.length > 0
    return (
      <div key={n.path} className={'wbs-row' + (selected === n.path ? ' wbs-on' : '')} style={{ paddingLeft: 6 + n.depth * 16 }}>
        {hasKids ? (
          <button type="button" className="wbs-toggle" aria-label={expanded ? 'Tutup cabang' : 'Buka cabang'} aria-expanded={expanded} onClick={() => toggle(n.path)}>
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : (
          <span className="wbs-toggle" />
        )}
        <button
          type="button"
          className="wbs-seg"
          aria-current={selected === n.path ? 'true' : undefined}
          onClick={() => { setDupOpen(false); onSelect(n.path === selected ? '' : n.path) }}
        >
          <span className="wbs-name">{n.segment}</span>
          <span className="wbs-count">{n.count} pekerjaan</span>
        </button>
        <span className="wbs-sub">{rp(n.subtotal)}</span>
      </div>
    )
  }

  const renderNodes = (nodes: WbsNode[]): any =>
    nodes.map((n) => (
      <React.Fragment key={n.path}>
        {row(n)}
        {open.includes(n.path) && n.children.length > 0 && renderNodes(n.children)}
      </React.Fragment>
    ))

  const confirmDuplicate = async () => {
    setDupError('')
    try {
      const res = duplicateBranchItems(
        items,
        selected,
        dupName,
        () => `dup-${Date.now().toString(36)}-${++counter.current}`,
      )
      const ok = await onDuplicate(res.items, res.newPath, res.count)
      if (ok !== false) {
        setDupOpen(false)
        setDupName('')
      }
    } catch (e: any) {
      setDupError(String(e?.message || e))
    }
  }

  if (!tree.length) return null
  return (
    <section className="wbs" aria-label="Navigasi struktur WBS">
      <div className="wbs-head">
        <strong>Struktur WBS</strong>
        <label className="wbs-search">
          <Search size={13} />
          <input
            type="search"
            aria-label="Cari cabang WBS"
            placeholder="Cari cabang…"
            value={tq}
            onChange={(e) => setTq(e.target.value)}
          />
        </label>
        {selected && (
          <button type="button" className="sbtn" onClick={() => { setDupOpen(false); onSelect('') }}>Semua cabang</button>
        )}
      </div>
      <div className="wbs-body">
        {tq
          ? matches.length
            ? matches.map((n) => (
                <div key={n.path} className={'wbs-row' + (selected === n.path ? ' wbs-on' : '')}>
                  <span className="wbs-toggle" />
                  <button type="button" className="wbs-seg" onClick={() => onSelect(n.path)}>
                    <span className="wbs-name">{n.path}</span>
                    <span className="wbs-count">{n.count} pekerjaan</span>
                  </button>
                  <span className="wbs-sub">{rp(n.subtotal)}</span>
                </div>
              ))
            : <p className="wbs-none">Tidak ada cabang yang cocok.</p>
          : renderNodes(tree)}
      </div>
      {selectedNode && selected !== NO_GROUP && (
        <div className="wbs-foot">
          <span>
            <strong>{selectedNode.path}</strong> · {selectedNode.count} pekerjaan · {rp(selectedNode.subtotal)}
          </span>
          <button type="button" className="sbtn" disabled={busy || dupOpen} onClick={() => { setDupError(''); setDupOpen(true) }}>
            <Copy size={13} /> Duplikasi cabang…
          </button>
        </div>
      )}
      {dupOpen && selected && (
        <div className="wbs-dup" role="group" aria-label="Duplikasi cabang WBS">
          <p>
            Cabang <strong>{selected}</strong> akan disalin ke nama baru. Tautan Revit (readings) dan
            daftar pembesian tertaut <strong>direset</strong> agar tidak tergandakan — volume hasil salinan hanya
            berasal dari rincian manual yang disalin sebagai titik awal dan harus diperiksa kembali.
            Jadwal mingguan dan koreksi override juga dikosongkan. Harga/AHSP dan sumber disalin
            dengan catatan duplikasi; kode dan ID baru dibuat unik.
          </p>
          <label>
            Nama cabang baru{' '}
            <input
              aria-label="Nama cabang baru"
              placeholder="mis. Serbaguna 2"
              value={dupName}
              onChange={(e) => { setDupName(e.target.value); setDupError('') }}
            />
          </label>
          {dupError && <p role="alert" className="wbs-err">{dupError}</p>}
          <div className="wbs-actions">
            <button type="button" className="sbtn orange" disabled={busy || !dupName.trim()} onClick={confirmDuplicate}>
              Ya, duplikasi
            </button>
            <button type="button" className="sbtn" disabled={busy} onClick={() => { setDupOpen(false); setDupError('') }}>
              Batal
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
