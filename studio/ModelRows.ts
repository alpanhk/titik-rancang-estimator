// Utilitas murni panel Kuantitas Model (R11).
// Dua bentuk baris yang sah di ekosistem ini:
//  1) Baris schedule dari quick_groups (bim.rs): id(=element_id string), uid,
//     link, category, family, type, level, zone, material, method, unit,
//     qty(number|null), group, key, basis, stale, workset, design_option.
//     TANPA edges/dimensions/tags (dipotong backend untuk ukuran payload).
//  2) Baris snapshot mentah (bridge.rs Row / snapshot.json): element_id
//     string, uid, link, category, family, type_name, level, material,
//     method, unit, quantity(number|null), basis, zone, dimensions
//     ([x,y,z]|null), edges ([[x1,y1,z1,x2,y2,z2],...]|null), stale, phase,
//     workset, design_option, cost_code, tags, bar.
// Helper di sini membaca keduanya tanpa mengarang field yang tidak ada.

export type ModelRowLike = {
  id?: unknown
  element_id?: unknown
  uid?: unknown
  link?: unknown
  category?: unknown
  family?: unknown
  type?: unknown
  type_name?: unknown
  level?: unknown
  zone?: unknown
  material?: unknown
  method?: unknown
  unit?: unknown
  qty?: unknown
  quantity?: unknown
  basis?: unknown
  stale?: unknown
  group?: unknown
  key?: unknown
  workset?: unknown
  design_option?: unknown
  phase?: unknown
  cost_code?: unknown
  dimensions?: unknown
  edges?: unknown
  tags?: unknown
}

const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' })
export const bandingId = (a: string, b: string) => collator.compare(a, b)

export function teks(v: unknown): string {
  return v == null ? '' : String(v)
}

/** ID elemen selalu string (mis. "891537"); tidak pernah via Number(). */
export function elemIdOf(r: ModelRowLike): string {
  return teks(r.id ?? r.element_id)
}

export function elemKeyOf(r: ModelRowLike, index = 0): string {
  const uid = teks(r.uid)
  if (uid) return `${teks(r.link)}\0${uid}`
  const id = elemIdOf(r)
  return id ? `${teks(r.link)}\0id:${id}` : `row:${teks(r.key) || index}`
}

export function typeOf(r: ModelRowLike): string {
  return teks(r.type ?? r.type_name)
}

export function qtyOf(r: ModelRowLike): number | null {
  if (typeof r.qty === 'number' && Number.isFinite(r.qty)) return r.qty
  if (typeof r.quantity === 'number' && Number.isFinite(r.quantity)) return r.quantity
  return null
}

export function boolStale(r: ModelRowLike): boolean {
  return r.stale === true
}

export function rowsForElement(rows: readonly ModelRowLike[], elementId: string): ModelRowLike[] {
  if (!elementId) return []
  return resolveModelRef(elementId, rows).rows
}

export interface HasilResolveRef {
  found: boolean
  ambiguous: boolean
  rows: ModelRowLike[]
  elementIds: string[]
  identities: string[]
}

/** Resolver identitas elemen (R11 Integrasi): satu pintu untuk token polos
 *  element_id/uid/key maupun kanonis `link|uid` (atau `link\0uid` internal).
 *  Tanpa koersi Number; token polos yang cocok pada >1 identitas ditandai
 *  ambiguous (pemanggil wajib memberitahu, bukan memilih sembarang). */
export function resolveModelRef(token: unknown, rows: readonly ModelRowLike[]): HasilResolveRef {
  const raw = teks(token)
  const kosong: HasilResolveRef = { found: false, ambiguous: false, rows: [], elementIds: [], identities: [] }
  if (!raw.trim()) return kosong
  const sep = raw.includes('|') ? '|' : raw.includes('\0') ? '\0' : null
  const linkPart = sep ? raw.slice(0, raw.indexOf(sep)) : null
  const uidPart = sep ? raw.slice(raw.indexOf(sep) + 1) : null
  const cocok = (rows || []).filter((r) => {
    const id = elemIdOf(r), uid = teks(r.uid), link = teks(r.link), key = teks(r.key)
    if (key && raw === key) return true
    if (sep && uid && link === linkPart && uid === uidPart) return true
    if (sep && id && link === linkPart && id === uidPart) return true
    if (!sep && uid && raw === uid) return true
    if (!sep && id && raw === id) return true
    return false
  })
  const identities = [...new Set(cocok.map((r) => elemKeyOf(r, 0)))]
  const ambiguous = !sep && linkPart === null && identities.length > 1
  return {
    found: cocok.length > 0,
    ambiguous,
    rows: cocok,
    elementIds: [...new Set(cocok.map((r) => elemIdOf(r)).filter(Boolean))],
    identities,
  }
}

export interface HasilResolveItems {
  found: boolean
  multi: boolean
  indices: number[]
  codes: string[]
  readingKeys: string[]
}

/** Petakan token elemen ke pekerjaan proyek lewat readings nyata
 *  (element_id/uid/key/id/kanonis). Mengembalikan SEMUA kandidat;
 *  satu elemen sah tertaut ke >1 pekerjaan — bukan tebakan pertama. */
export function itemsForModelRef(items: readonly any[] | undefined | null, token: unknown): HasilResolveItems {
  const raw = teks(token)
  const out: HasilResolveItems = { found: false, multi: false, indices: [], codes: [], readingKeys: [] }
  if (!raw.trim() || !Array.isArray(items)) return out
  const sep = raw.includes('|') ? '|' : raw.includes('\0') ? '\0' : null
  const linkPart = sep ? raw.slice(0, raw.indexOf(sep)) : null
  const uidPart = sep ? raw.slice(raw.indexOf(sep) + 1) : null
  items.forEach((item: any, idx: number) => {
    const cocok = (item?.readings || []).filter((r: any) => {
      const id = teks(r?.element_id ?? r?.id), uid = teks(r?.uid), link = teks(r?.link), key = teks(r?.key)
      if (key && raw === key) return true
      if (sep && uid && link === linkPart && uid === uidPart) return true
      if (sep && id && link === linkPart && id === uidPart) return true
      if (!sep && uid && raw === uid) return true
      if (!sep && id && raw === id) return true
      return false
    })
    if (cocok.length) {
      out.indices.push(idx)
      if (item?.code) out.codes.push(String(item.code))
      for (const r of cocok) { const k = teks(r?.key); if (k) out.readingKeys.push(k) }
    }
  })
  out.found = out.indices.length > 0
  out.multi = out.indices.length > 1
  return out
}

export function jumlahElemenUnik(rows: readonly ModelRowLike[]): number {
  return new Set(rows.map((r, i) => elemKeyOf(r, i))).size
}

// --- Pohon struktur model: Level -> Kategori -> Tipe -> Elemen (OBQ-06) ---

export interface ModelTreeElement {
  id: string
  key: string
  label: string
  uid: string
}
export interface ModelTreeType {
  type: string
  family: string
  count: number
  elements: ModelTreeElement[]
}
export interface ModelTreeCategory {
  category: string
  count: number
  types: ModelTreeType[]
}
export interface ModelTreeLevel {
  level: string
  count: number
  categories: ModelTreeCategory[]
}

export function buildModelTree(rows: readonly ModelRowLike[]): ModelTreeLevel[] {
  const levels = new Map<string, Map<string, Map<string, { type: string; family: string; elements: Map<string, ModelTreeElement> }>>>()
  rows.forEach((r, i) => {
    const level = teks(r.level) || 'Tanpa level'
    const category = teks(r.category) || 'Tanpa kategori'
    const type = typeOf(r) || 'Tanpa tipe'
    const family = teks(r.family)
    const ek = elemKeyOf(r, i)
    if (!levels.has(level)) levels.set(level, new Map())
    const cats = levels.get(level)!
    if (!cats.has(category)) cats.set(category, new Map())
    const types = cats.get(category)!
    const tk = `${type}\0${family}`
    if (!types.has(tk)) types.set(tk, { type, family, elements: new Map() })
    const bucket = types.get(tk)!
    if (!bucket.elements.has(ek)) {
      const id = elemIdOf(r)
      const zone = teks(r.zone)
      bucket.elements.set(ek, {
        id,
        key: ek,
        uid: teks(r.uid),
        label: `${id ? 'ID ' + id : 'Tanpa ID'}${zone ? ' · ' + zone : ''}`,
      })
    }
  })
  return [...levels.entries()]
    .sort(([a], [b]) => bandingId(a, b))
    .map(([level, cats]) => ({
      level,
      count: new Set([...cats.values()].flatMap((t) => [...t.values()].flatMap((x) => [...x.elements.keys()]))).size,
      categories: [...cats.entries()]
        .sort(([a], [b]) => bandingId(a, b))
        .map(([category, types]) => ({
          category,
          count: new Set([...types.values()].flatMap((x) => [...x.elements.keys()])).size,
          types: [...types.values()]
            .sort((a, b) => bandingId(a.type, b.type) || bandingId(a.family, b.family))
            .map((t) => ({ type: t.type, family: t.family, count: t.elements.size, elements: [...t.elements.values()].sort((a, b) => bandingId(a.label, b.label)) })),
        })),
    }))
}

/** Kunci simpul pohon yang dibuka untuk mencapai satu elemen. */
export function pathKunciUntukElemen(tree: readonly ModelTreeLevel[], elementId: string): string[] {
  const out: string[] = []
  for (const l of tree) {
    const lk = `L:${l.level}`
    for (const c of l.categories) {
      const ck = `${lk}/K:${c.category}`
      for (const t of c.types) {
        const tk = `${ck}/T:${t.type}\0${t.family}`
        if (t.elements.some((e) => e.id === elementId)) out.push(lk, ck, tk)
      }
    }
  }
  return out
}

export function kunciLevelKategori(tree: readonly ModelTreeLevel[]): string[] {
  const out: string[] = []
  for (const l of tree) {
    out.push(`L:${l.level}`)
    for (const c of l.categories) out.push(`L:${l.level}/K:${c.category}`)
  }
  return out
}

// --- Kuantitas per elemen (OBQ-20: satu elemen, banyak hasil ukur) ---

export interface RingkasanMetode {
  method: string
  unit: string
  material: string
  qty: number | null
  count: number
  review: number
}

const urutanMetode = ['count', 'area', 'volume', 'length', 'weight', 'exterior', 'material_area', 'material_volume']

export function ringkasanPerMetode(rows: readonly ModelRowLike[]): RingkasanMetode[] {
  const map = new Map<string, RingkasanMetode>()
  for (const r of rows) {
    const method = teks(r.method)
    const unit = teks(r.unit)
    const material = teks(r.material)
    const k = `${method}\0${unit}\0${material}`
    let g = map.get(k)
    if (!g) { g = { method, unit, material, qty: null, count: 0, review: 0 }; map.set(k, g) }
    g.count++
    const q = qtyOf(r)
    if (q === null) g.review++
    else g.qty = (g.qty ?? 0) + q
  }
  return [...map.values()].sort((a, b) => {
    const ia = urutanMetode.indexOf(a.method), ib = urutanMetode.indexOf(b.method)
    return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || bandingId(a.method, b.method) || bandingId(a.material, b.material)
  })
}

// --- Geometri pada baris mentah (untuk label jujur, bukan untuk menggambar) ---

export interface InfoGeometri {
  adaBarisMentah: boolean
  barisCocok: number
  ruasEdges: number
  adaDimensions: boolean
}

/**
 * Periksa apakah baris mentah untuk elemen ini membawa geometri.
 * Pencocokan: element_id sama, atau uid+link sama (geometri elemen pada
 * fixture asli menempel pada baris count, bukan baris area/volume).
 */
export function infoGeometri(rawRows: readonly unknown[], elementId: string, uid = '', link = ''): InfoGeometri {
  const rows = (rawRows || []) as ModelRowLike[]
  let cocok = 0, ruas = 0, dims = false
  for (const r of rows) {
    const cocokId = elemIdOf(r) === elementId && elementId !== ''
    const cocokUid = uid !== '' && teks(r.uid) === uid && teks(r.link) === link
    if (!cocokId && !cocokUid) continue
    cocok++
    if (Array.isArray(r.edges)) ruas += r.edges.filter((e) => Array.isArray(e) && e.length >= 6).length
    if (Array.isArray(r.dimensions) && r.dimensions.some((v) => typeof v === 'number' && Number(v) > 0)) dims = true
  }
  return { adaBarisMentah: rows.length > 0, barisCocok: cocok, ruasEdges: ruas, adaDimensions: dims }
}

// --- Prop opsional dari integrator: baris mentah & info sumber ---

export interface InfoSumber {
  title: string
  model: string
  scope: string
  stamp: string
  path: string
  stale: boolean
  barisMentah: number
}

/** Baris snapshot mentah bila pemanggil meneruskannya; [] bila tidak ada. */
export function rawRowsFromProps(props: any): unknown[] {
  if (Array.isArray(props?.snapshotRows)) return props.snapshotRows
  if (Array.isArray(props?.rawRows)) return props.rawRows
  if (Array.isArray(props?.modelRows)) return props.modelRows
  if (Array.isArray(props?.snapshot?.rows)) return props.snapshot.rows
  return []
}

/** Info sumber hanya dari field yang benar-benar diteruskan pemanggil. */
export function sourceInfoFromProps(props: any, barisMentah: number): InfoSumber | null {
  const s = props?.sourceInfo ?? props?.info ?? props?.snapshot ?? props?.hasil
  if (!s || typeof s !== 'object') return null
  const info: InfoSumber = {
    title: teks(s.title),
    model: teks(s.model ?? s.model_id),
    scope: teks(s.scope),
    stamp: teks(s.stamp ?? s.timestamp),
    path: teks(s.path ?? s.file),
    stale: s.stale === true,
    barisMentah,
  }
  return info.title || info.model || info.scope || info.stamp || info.path ? info : null
}
