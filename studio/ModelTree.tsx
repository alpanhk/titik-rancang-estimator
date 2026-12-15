import React, { useEffect, useMemo, useRef, useState } from 'react'
import { buildModelTree, kunciLevelKategori, pathKunciUntukElemen, type ModelRowLike } from './ModelRows'

// Pohon struktur model (OBQ-06): Level -> Kategori -> Tipe -> Elemen.
// Klik nama simpul = saring tabel pengukuran (filter pemanggil).
// Klik elemen = pilih untuk inspeksi (pohon, tabel, pratinjau, properti terhubung).

interface Props {
  rows: readonly ModelRowLike[]
  selectedId: string
  onSelect: (id: string) => void
  onFilterNode: (dim: string, value: string) => void
}

export default function ModelTree({ rows, selectedId, onSelect, onFilterNode }: Props) {
  const tree = useMemo(() => buildModelTree(rows), [rows])
  const [open, setOpen] = useState<Set<string>>(() => new Set(kunciLevelKategori(buildModelTree(rows))))
  const signature = useMemo(
    () => tree.map((l) => [l.level, l.count, ...l.categories.map((c) => [c.category, c.count, ...c.types.map((t) => [t.type, t.count])].flat().join(':'))].flat().join('|')).join(';;'),
    [tree],
  )
  const sigRef = useRef(signature)
  useEffect(() => {
    if (sigRef.current !== signature) {
      sigRef.current = signature
      setOpen(new Set(kunciLevelKategori(tree)))
    }
  }, [signature, tree])
  // Telusur dari luar (event r11:show-model): buka jalur menuju elemen.
  useEffect(() => {
    if (!selectedId) return
    const path = pathKunciUntukElemen(tree, selectedId)
    if (path.length) setOpen((prev) => { const next = new Set(prev); path.forEach((k) => next.add(k)); return next })
  }, [selectedId, tree])

  const toggle = (k: string) => setOpen((prev) => { const next = new Set(prev); next.has(k) ? next.delete(k) : next.add(k); return next })
  const totalElemen = tree.reduce((a, l) => a + l.count, 0)

  if (!tree.length) {
    return <p className="qnote" role="status">Tidak ada elemen pada struktur model untuk tampilan ini. Periksa filter atau ambil ulang data di Revit.</p>
  }

  const simpul = (kunci: string, label: string, jumlah: number, kedalaman: number, onFilter?: () => void, filterLabel?: string) => (
    <div className={'rv-tree-node rv-tree-d' + kedalaman}>
      <button type="button" className="rv-tree-toggle" aria-expanded={open.has(kunci)} aria-label={(open.has(kunci) ? 'Lipat ' : 'Buka ') + label} onClick={() => toggle(kunci)}>{open.has(kunci) ? '▾' : '▸'}</button>
      {onFilter
        ? <button type="button" className="rv-tree-name" title={label} aria-label={filterLabel} onClick={onFilter}>{label}</button>
        : <span className="rv-tree-name rv-tree-static" title={label}>{label}</span>}
      <span className="rv-tree-count">{jumlah}<span className="rv-tree-count-word"> elemen</span></span>
    </div>
  )

  return (
    <div className="rv-tree" role="tree" aria-label="Pohon struktur model">
      <p className="rv-tree-meta">{totalElemen} elemen unik · klik nama untuk menyaring tabel, klik elemen untuk memeriksa</p>
      <ul>
        {tree.map((l) => {
          const lk = `L:${l.level}`
          return (
            <li key={lk}>
              {simpul(lk, l.level || 'Tanpa level', l.count, 0, () => onFilterNode('level', l.level === 'Tanpa level' ? '' : l.level), 'Saring tabel ke level ' + (l.level || 'Tanpa level'))}
              {open.has(lk) && (
                <ul>
                  {l.categories.map((c) => {
                    const ck = `${lk}/K:${c.category}`
                    return (
                      <li key={ck}>
                        {simpul(ck, c.category || 'Tanpa kategori', c.count, 1, () => onFilterNode('category', c.category === 'Tanpa kategori' ? '' : c.category), 'Saring tabel ke kategori ' + (c.category || 'Tanpa kategori'))}
                        {open.has(ck) && (
                          <ul>
                            {c.types.map((t) => {
                              const tk = `${ck}/T:${t.type}\0${t.family}`
                              const labelT = [t.type, t.family].filter(Boolean).join(' · ') || 'Tanpa tipe'
                              return (
                                <li key={tk}>
                                  {simpul(tk, labelT, t.count, 2, () => onFilterNode('type', t.type === 'Tanpa tipe' ? '' : t.type), 'Saring tabel ke tipe ' + labelT)}
                                  {open.has(tk) && (
                                    <ul>
                                      {t.elements.map((e) => (
                                        <li key={e.key}>
                                          <button
                                            type="button"
                                            role="treeitem"
                                            aria-selected={e.id === selectedId && !!selectedId}
                                            aria-current={e.id === selectedId && selectedId ? true : undefined}
                                            className={'rv-tree-elem' + (e.id === selectedId && selectedId ? ' on' : '')}
                                            title={[e.label, e.uid ? 'UID ' + e.uid : ''].filter(Boolean).join(' · ') || undefined}
                                            onClick={() => e.id && onSelect(e.id)}
                                          >
                                            {e.label}
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
