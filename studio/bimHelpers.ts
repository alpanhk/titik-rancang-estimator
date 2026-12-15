// Logika murni pemetaan BIM untuk Bim.tsx dan Volume.tsx.
// Pemeriksa otoritatif tetap di Rust (src/overlap.rs); modul ini hanya
// memberi peringatan dini dan ringkasan tampilan dengan aturan yang sama:
// identitas elemen = (link, uid) terisi, keluarga ukur luas/volume.

export type BimRowLike = {
  key?: string
  uid?: string
  link?: string
  method?: string
  unit?: string
  qty?: number | null
  quantity?: number | null
  thickness_mm?: number
  stale?: boolean
  id?: string
  element_id?: string
  dimensions?: number[] | null
  choice?: number
}

export function canonUnit(u: unknown): string {
  const v = String(u ?? '').trim().toLowerCase()
  if (v === 'm2' || v === 'm²') return 'm²'
  if (v === 'm3' || v === 'm³') return 'm³'
  if (v === 'm1' || v === 'm¹' || v === 'm') return 'm'
  if (v === 'buah' || v === 'bh' || v === 'unit') return 'bh'
  return v
}

export function sameUnit(a: unknown, b: unknown): boolean {
  return canonUnit(a) === canonUnit(b)
}

export function methodFamily(row: BimRowLike): string {
  if ((row.thickness_mm ?? 0) > 0) return 'volume'
  const m = row.method ?? ''
  if (m === 'area' || m === 'material_area') return 'area'
  if (m === 'volume' || m === 'material_volume') return 'volume'
  return `exact:${m}`
}

export function rowQty(row: BimRowLike): number | null {
  if (typeof row.qty === 'number') return row.qty
  if (typeof row.quantity === 'number') return row.quantity
  return null
}

export function dimsProduct(row: BimRowLike): number | null {
  const dims = (row.dimensions ?? []).filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)
  return dims.length ? dims.reduce((a, b) => a * b, 1) : null
}

/// Nilai efektif seperti Reading::value di Rust: dimensi hanya bila
/// choice=2, selain itu qty sumber. Deteksi overlap UI memakai nilai
/// ini, bukan qty mentah (R2).
export function effectiveValue(row: BimRowLike): number | null {
  if (row.choice === 2) {
    const d = dimsProduct(row)
    if (d !== null) return d
  }
  return rowQty(row)
}

function counted(row: BimRowLike): boolean {
  const q = effectiveValue(row)
  return q !== null && Number.isFinite(q) && q !== 0
}

export function sameElement(a: BimRowLike, b: BimRowLike): boolean {
  const x = String(a.uid ?? '').trim()
  const y = String(b.uid ?? '').trim()
  return x !== '' && x === y && String(a.link ?? '').trim() === String(b.link ?? '').trim()
}

export function overlapsPair(a: BimRowLike, b: BimRowLike): boolean {
  if (a.key && b.key && a.key === b.key) return false
  return counted(a) && counted(b) && sameElement(a, b) && methodFamily(a) === methodFamily(b)
}

export function overlapPairs<T extends BimRowLike>(list: T[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (overlapsPair(list[i], list[j])) out.push([i, j])
    }
  }
  return out
}

export function selectedOverlaps<T extends BimRowLike>(rows: T[], keys: string[]) {
  const chosen = rows.filter((r) => keys.includes(String(r.key ?? '')))
  return overlapPairs(chosen).map(([i, j]) => ({
    a: chosen[i],
    b: chosen[j],
    id: String(chosen[i].id ?? chosen[i].element_id ?? chosen[i].uid ?? ''),
    methodA: String(chosen[i].method ?? ''),
    methodB: String(chosen[j].method ?? ''),
  }))
}

export function elementKey(row: BimRowLike, index: number): string {
  const uid = String(row.uid ?? '').trim()
  if (uid) return `${String(row.link ?? '').trim()}\0${uid}`
  return `row:${String(row.key ?? index)}`
}

export function uniqueElementCount(rows: BimRowLike[]): number {
  return new Set(rows.map((r, i) => elementKey(r, i))).size
}

export type BimFilters = { category?: string; level?: string; method?: string; unit?: string }

export function filterRows<T extends BimRowLike & { category?: string; level?: string }>(
  rows: T[],
  f: BimFilters,
): T[] {
  return rows.filter((r) => {
    if (f.category && r.category !== f.category) return false
    if (f.level && !String(r.level ?? '').toLowerCase().includes(f.level.toLowerCase())) return false
    if (f.method && r.method !== f.method) return false
    if (f.unit && !sameUnit(r.unit, f.unit)) return false
    return true
  })
}

export function summarizeSelection(rows: BimRowLike[], visible: BimRowLike[], keys: string[]) {
  const chosen = rows.filter((r) => keys.includes(String(r.key ?? '')))
  const visibleKeys = new Set(visible.map((r) => String(r.key ?? '')))
  const byUnit: Record<string, number> = {}
  for (const r of chosen) {
    const q = rowQty(r)
    if (q !== null && Number.isFinite(q)) {
      const u = canonUnit(r.unit)
      byUnit[u] = (byUnit[u] ?? 0) + q
    }
  }
  return {
    selected: chosen.length,
    hiddenSelected: chosen.filter((r) => !visibleKeys.has(String(r.key ?? ''))).length,
    uniqueAll: uniqueElementCount(rows),
    uniqueVisible: uniqueElementCount(visible),
    byUnit,
  }
}

export type TargetSource = 'eksplisit' | 'tujuan' | 'route' | 'indeks' | 'tidak-ada'

/// Selesaikan pekerjaan tujuan dari sumber berprioritas: pilihan
/// eksplisit pengguna, lalu targetId eksplisit pemanggil (klik tautan),
/// lalu route, lalu indeks awal. ID yang hilang tidak jatuh ke sumber
/// lain; hasilnya ditandai missing agar pemanggil gagal dengan jelas.
export function resolveTarget(
  items: { id?: string }[],
  opts: { explicitId?: string; targetId?: string; routeId?: string; initialIndex?: number } = {},
): { id: string; index: number; missing: boolean; source: TargetSource } {
  const candidates: [string | undefined, TargetSource][] = [
    [opts.explicitId, 'eksplisit'],
    [opts.targetId, 'tujuan'],
    [opts.routeId, 'route'],
  ]
  for (const [id, source] of candidates) {
    if (id) {
      const index = items.findIndex((x) => x.id === id)
      return { id, index, missing: index < 0, source }
    }
  }
  const idx = opts.initialIndex ?? 0
  if (idx >= 0 && idx < items.length) {
    return { id: String(items[idx].id ?? ''), index: idx, missing: false, source: 'indeks' }
  }
  return { id: '', index: -1, missing: true, source: 'tidak-ada' }
}

function pairIdentity(item: { id?: string }, idx: number, a: BimRowLike, i: number, b: BimRowLike, j: number): string {
  const ka = String(a.key || `#${i}:${a.uid ?? ''}:${a.method ?? ''}`)
  const kb = String(b.key || `#${j}:${b.uid ?? ''}:${b.method ?? ''}`)
  return `${String(item.id ?? idx)}|${ka <= kb ? `${ka}\0${kb}` : `${kb}\0${ka}`}`
}

export type ItemReadings = { id?: string; readings?: BimRowLike[] }

/// Pasangan overlap pada `after` yang tidak ada pada `before`
/// (cerminan fresh_descriptions di Rust untuk perlindungan pratinjau).
export function newOverlapPairs(before: ItemReadings[], after: ItemReadings[]) {
  const known = new Set<string>()
  before.forEach((item, idx) => {
    const rs = item.readings ?? []
    overlapPairs(rs).forEach(([i, j]) => known.add(pairIdentity(item, idx, rs[i], i, rs[j], j)))
  })
  const out: { itemIndex: number; itemId: string; id: string; methodA: string; methodB: string; keyA: string; keyB: string }[] = []
  after.forEach((item, idx) => {
    const rs = item.readings ?? []
    overlapPairs(rs).forEach(([i, j]) => {
      if (!known.has(pairIdentity(item, idx, rs[i], i, rs[j], j))) {
        out.push({
          itemIndex: idx,
          itemId: String(item.id ?? ''),
          id: String(rs[i].id ?? rs[i].element_id ?? rs[i].uid ?? ''),
          methodA: String(rs[i].method ?? ''),
          methodB: String(rs[j].method ?? ''),
          keyA: String(rs[i].key ?? ''),
          keyB: String(rs[j].key ?? ''),
        })
      }
    })
  })
  return out
}

export function disabledReason(
  row: BimRowLike & { stale?: boolean },
  itemUnit: unknown,
  used: boolean,
): string {
  if (used) return 'Sudah tertaut'
  if (row.stale) return 'Data lama'
  if (rowQty(row) === null) return 'Tanpa nilai'
  if (!sameUnit(itemUnit, row.unit)) return 'Satuan berbeda'
  return ''
}
