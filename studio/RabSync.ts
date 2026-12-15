// RabSync.ts — indeks sinkron RAB <-> objek model (BIM, Kontrak13 §4.6). Murni: tanpa React,
// tanpa window/listener, tanpa invoke. Token kanonis = `${link}|${uid}`, cadangan `${link}|${element_id}`
// (pola ModelSpatial.idKanonis + BoqRab.boqReadingCocok B, ditulis ulang di sini; JANGAN impor BoqRab).
// Kebijakan aman: token polos (element_id/uid/key/id) hanya terpakai bila menunjuk TEPAT SATU identitas
// kanonis pada proyek aktif; >1 identitas = ambigu (pemanggil wajib memberi pilihan, tidak memilih diam-diam).
// Reading tanpa uid/element_id/id/key tidak diindeks (fallback nomor baris ala `baris-N` tidak dipakai:
// nomor baris bukan identitas dan bisa menunjuk objek salah lintas revisi).
import type { RabProject } from './RabTypes'

const teks = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v).trim() : ''

/** Kunci item pola RabTypes §2: item.id bila ada, else `__rab_<idx>`. */
export function rabItemKeyOf(item: any, idx: number): string {
  return item?.id ? String(item.id) : `__rab_${idx}`
}

/** Indeks item dari itemKey; menerima juga alias lama `__boq_<idx>` (B) agar seleksi lama tetap terbaca. */
export function rabItemIndexOfKey(project: RabProject, itemKey: string): number {
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const key = teks(itemKey)
  if (!key) return -1
  for (let i = 0; i < items.length; i++) if (rabItemKeyOf(items[i], i) === key) return i
  const legacy = /^__boq_(\d+)$/.exec(key)
  if (legacy) {
    const i = Number(legacy[1])
    return i >= 0 && i < items.length ? i : -1
  }
  return -1
}

/** Normalisasi token untuk pencocokan: samakan pemisah `\0` (ModelRows.elemKeyOf) menjadi `|`,
 *  dan bentuk `link|id:<eid>` / `link\0id:<eid>` menjadi `link|<eid>`. */
export function rabNormalizeToken(token: unknown): string {
  const raw = teks(token)
  if (!raw) return ''
  const sepAt = raw.search(/[|\0]/)
  if (sepAt < 0) return raw
  const head = raw.slice(0, sepAt)
  let tail = raw.slice(sepAt + 1)
  if (tail.startsWith('id:')) tail = tail.slice(3)
  return `${head}|${tail}`
}

export function rabSameCanonicalToken(a: unknown, b: unknown): boolean {
  const na = rabNormalizeToken(a)
  return na !== '' && na === rabNormalizeToken(b)
}

interface ReadingRef {
  link: string
  uid: string
  elementId: string
  key: string
  rowId: string
}

function readingRef(r: any): ReadingRef {
  return {
    link: teks(r?.link),
    uid: teks(r?.uid ?? r?.Uid ?? r?.uniqueId),
    elementId: teks(r?.element_id ?? r?.id ?? r?.elementId),
    key: teks(r?.key),
    rowId: teks(r?.id),
  }
}

/** Token kanonis satu bacaan/baris model: (link,uid) utama, (link,element_id) cadangan; '' bila tak ada identitas stabil. */
export function rabTokenOfReading(reading: any): string {
  const { link, uid, elementId } = readingRef(reading)
  if (uid) return `${link}|${uid}`
  if (elementId) return `${link}|${elementId}`
  return ''
}

export interface RabSyncScopeOptions {
  modelId?: string
  stamp?: string
  projectKey?: string
}

export interface RabSyncScope {
  modelId: string
  stamp: string
  revision: string
  projectKey: string
}

/** Ruang lingkup proyek untuk guard silang-proyek: model aktif p.model + stamp p.last_sync (proyek B tak punya
 *  field stamp; snapshot memakai timestamp — diteruskan pemanggil lewat opts bila ada). */
export function rabProjectScope(project: RabProject, opts?: RabSyncScopeOptions): RabSyncScope {
  const modelId = teks(opts?.modelId) || teks(project?.model ?? project?.model_id)
  const stamp = teks(opts?.stamp) || teks(project?.last_sync ?? project?.stamp ?? project?.timestamp)
  const revision = teks(project?.revision)
  const projectKey =
    teks(opts?.projectKey) ||
    [teks(project?.code) || teks(project?.name), modelId, revision].filter(Boolean).join('|')
  return { modelId, stamp, revision, projectKey }
}

export interface RabSyncItemEntry {
  itemKey: string
  itemIndex: number
  code: string
  group: string
  tokens: string[]
  readingCount: number
  staleReadings: number
}

export interface RabTokenItemHit {
  itemKey: string
  itemIndex: number
  readingIndex: number
}

export interface RabSyncIndex {
  scope: RabSyncScope
  /** Kontrak §4.6: token kanonis -> itemKeys (dedup, urut indeks item). Perlakukan baca-saja. */
  byCanonical: Map<string, string[]>
  itemsByKey: Map<string, RabSyncItemEntry>
  tokenItems: Map<string, RabTokenItemHit[]>
  /** Referensi bacaan pertama per token kanonis (untuk MODEL: link/uid/elementId/key). */
  tokenRefs: Map<string, { link: string; uid: string; elementId: string; key: string }>
  aliasExact: Map<string, string[]>
  aliasLower: Map<string, string[]>
  stats: {
    items: number
    readings: number
    indexedReadings: number
    tokens: number
    itemsWithoutToken: number
    staleReadings: number
    duplicateItemKeys: number
    ambiguousAliases: number
  }
}

function addAlias(map: Map<string, string[]>, alias: string, canonical: string): void {
  if (!alias) return
  const list = map.get(alias)
  if (!list) map.set(alias, [canonical])
  else if (!list.includes(canonical)) list.push(canonical)
}

/** Bangun indeks sinkron SEKALI per objek proyek (satu lintasan items×readings). Panggil lewat
 *  useMemo [project] di pemanggil, atau rabSyncIndexFor untuk memo internal. Hasil idempoten:
 *  proyek sama (termasuk salinan mendalam) menghasilkan peta yang sama persis. */
export function rabBuildSyncIndex(project: RabProject, opts?: RabSyncScopeOptions): RabSyncIndex {
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const byCanonical = new Map<string, string[]>()
  const itemsByKey = new Map<string, RabSyncItemEntry>()
  const tokenItems = new Map<string, RabTokenItemHit[]>()
  const tokenRefs = new Map<string, { link: string; uid: string; elementId: string; key: string }>()
  const aliasExact = new Map<string, string[]>()
  const aliasLower = new Map<string, string[]>()
  let readings = 0
  let indexedReadings = 0
  let staleReadings = 0
  let itemsWithoutToken = 0
  let duplicateItemKeys = 0

  items.forEach((item: any, idx: number) => {
    const itemKey = rabItemKeyOf(item, idx)
    const itemReadings: any[] = Array.isArray(item?.readings) ? item.readings : []
    readings += itemReadings.length
    const tokens: string[] = []
    let itemStale = 0
    itemReadings.forEach((r: any, readingIndex: number) => {
      if (r?.stale === true) itemStale++
      const ref = readingRef(r)
      const canonical = rabTokenOfReading(r)
      if (!canonical) return
      indexedReadings++
      if (!tokens.includes(canonical)) tokens.push(canonical)
      // byCanonical: itemKeys dedup per token, urut indeks item (lintasan menaik).
      const keys = byCanonical.get(canonical)
      if (!keys) byCanonical.set(canonical, [itemKey])
      else if (!keys.includes(itemKey)) keys.push(itemKey)
      const hits = tokenItems.get(canonical)
      const hit: RabTokenItemHit = { itemKey, itemIndex: idx, readingIndex }
      if (!hits) tokenItems.set(canonical, [hit])
      else if (!hits.some((h) => h.itemKey === itemKey)) hits.push(hit)
      if (!tokenRefs.has(canonical)) {
        tokenRefs.set(canonical, { link: ref.link, uid: ref.uid, elementId: ref.elementId, key: ref.key })
      }
      // Alias polos untuk token masuk non-kanonis (ModelTree mengirim element_id polos,
      // ModelSpatial mengirim element_id bila ada, rute r11 dapat berbentuk uid/key/id polos).
      addAlias(aliasExact, ref.elementId, canonical)
      addAlias(aliasExact, ref.uid, canonical)
      addAlias(aliasExact, ref.key, canonical)
      if (ref.rowId && ref.rowId !== ref.elementId) addAlias(aliasExact, ref.rowId, canonical)
      if (ref.elementId) addAlias(aliasExact, `${ref.link}|${ref.elementId}`, canonical)
      if (ref.uid) addAlias(aliasExact, `${ref.link}\0${ref.uid}`, canonical)
      if (ref.elementId) addAlias(aliasExact, `${ref.link}\0id:${ref.elementId}`, canonical)
      // Lowercase hanya untuk eid/uid (paritas eqCI boqReadingCocok B); key/id tetap eksak.
      if (ref.elementId) addAlias(aliasLower, ref.elementId.toLowerCase(), canonical)
      if (ref.uid) addAlias(aliasLower, ref.uid.toLowerCase(), canonical)
    })
    staleReadings += itemStale
    if (!tokens.length) itemsWithoutToken++
    if (itemsByKey.has(itemKey)) duplicateItemKeys++
    else {
      itemsByKey.set(itemKey, {
        itemKey,
        itemIndex: idx,
        code: teks(item?.code),
        group: teks(item?.group),
        tokens,
        readingCount: itemReadings.length,
        staleReadings: itemStale,
      })
    }
  })

  let ambiguousAliases = 0
  for (const list of aliasExact.values()) if (list.length > 1) ambiguousAliases++

  return {
    scope: rabProjectScope(project, opts),
    byCanonical,
    itemsByKey,
    tokenItems,
    tokenRefs,
    aliasExact,
    aliasLower,
    stats: {
      items: items.length,
      readings,
      indexedReadings,
      tokens: byCanonical.size,
      itemsWithoutToken,
      staleReadings,
      duplicateItemKeys,
      ambiguousAliases,
    },
  }
}

interface RabSyncCacheEntry {
  index: RabSyncIndex
  itemsRef: unknown
  scopeSig: string
}

const rabSyncCache = new WeakMap<object, RabSyncCacheEntry>()

/** Indeks termemo per identitas objek proyek (WeakMap). Bangun ulang otomatis bila referensi
 *  items, model, revision, atau stamp berubah — pemanggil tak perlu scan ulang per ketikan/render. */
export function rabSyncIndexFor(project: RabProject, opts?: RabSyncScopeOptions): RabSyncIndex {
  const scope = rabProjectScope(project, opts)
  const scopeSig = `${scope.modelId}\0${scope.stamp}\0${scope.revision}\0${scope.projectKey}`
  if (!project || typeof project !== 'object') return rabBuildSyncIndex(project, opts)
  const hit = rabSyncCache.get(project as object)
  if (hit && hit.itemsRef === project?.items && hit.scopeSig === scopeSig) return hit.index
  const index = rabBuildSyncIndex(project, opts)
  rabSyncCache.set(project as object, { index, itemsRef: project?.items, scopeSig })
  return index
}

/** Kontrak §4.6: token kanonis -> itemKeys. Memo di pemanggil pada [project]; atau pakai rabSyncIndexFor. */
export function rabBuildIndex(project: RabProject, opts?: RabSyncScopeOptions): Map<string, string[]> {
  return rabBuildSyncIndex(project, opts).byCanonical
}

export type RabResolutionStatus = 'found' | 'not-found' | 'ambiguous' | 'model-mismatch' | 'empty'

export interface RabResolveOptions {
  /** Model asal token (mis. ref.model rute r11). Bila dua-duanya diketahui dan berbeda: ditolak, seperti main.tsx B. */
  modelId?: string
  /** Stamp snapshot asal token. Beda stamp hanya menurunkan `safeToActivate` untuk jalur fallback polos;
   *  token kanonis (model+link+uid) tetap sah karena uid identitas stabil lintas revisi. */
  stamp?: string
  allowPlainFallback?: boolean
}

export interface RabResolution {
  status: RabResolutionStatus
  /** Hanya true bila boleh langsung mengaktifkan item: found, tidak ambigu, dan bukan fallback polos beda-stamp. */
  safeToActivate: boolean
  via: 'canonical' | 'plain' | 'plain-ci' | null
  canonicalTokens: string[]
  itemKeys: string[]
  itemIndexes: number[]
  matches: { itemKey: string; itemIndex: number; readingIndex: number; token: string }[]
  stampMismatch: boolean
  message: string
}

const kosongResolution = (
  status: RabResolutionStatus,
  message: string,
  stampMismatch = false,
): RabResolution => ({
  status,
  safeToActivate: false,
  via: null,
  canonicalTokens: [],
  itemKeys: [],
  itemIndexes: [],
  matches: [],
  stampMismatch,
  message,
})

/** Selesaikan token elemen (kanonis/polos/ci) ke item RAB proyek pada indeks ini. Satu-ke-banyak sah:
 *  satu objek boleh tertaut ke banyak item. Ambigu hanya bila token polos menunjuk >1 identitas kanonis. */
export function rabResolveToken(
  index: RabSyncIndex,
  token: unknown,
  opts?: RabResolveOptions,
): RabResolution {
  const raw = teks(token)
  const expectedModel = teks(opts?.modelId)
  const stampMismatch = Boolean(teks(opts?.stamp) && index.scope.stamp && teks(opts?.stamp) !== index.scope.stamp)
  if (!raw) return kosongResolution('empty', 'Tidak ada token elemen untuk diselesaikan.', stampMismatch)
  if (expectedModel && index.scope.modelId && expectedModel !== index.scope.modelId) {
    return kosongResolution(
      'model-mismatch',
      `Telusur ditolak: model asal (${expectedModel}) tidak sama dengan model proyek aktif (${index.scope.modelId}). Proyek/model tidak diganti otomatis.`,
      stampMismatch,
    )
  }

  const variants = [...new Set([raw, rabNormalizeToken(raw)].filter(Boolean))]
  let via: RabResolution['via'] = null
  let canonicals: string[] | null = null

  for (const v of variants) {
    if (index.byCanonical.has(v)) {
      via = 'canonical'
      canonicals = [v]
      break
    }
  }
  if (!canonicals && opts?.allowPlainFallback !== false) {
    for (const v of variants) {
      const hit = index.aliasExact.get(v)
      if (hit?.length) {
        canonicals = [...hit]
        via = 'plain'
        break
      }
    }
    if (!canonicals) {
      const hit = index.aliasLower.get(raw.toLowerCase())
      if (hit?.length) {
        canonicals = [...hit]
        via = 'plain-ci'
      }
    }
  }
  if (!canonicals) {
    return kosongResolution(
      'not-found',
      `Elemen ${raw} tidak ditemukan pada bacaan RAB proyek saat ini (belum tertaut ke readings). Saringan tidak diubah.`,
      stampMismatch,
    )
  }

  const itemKeys: string[] = []
  const itemIndexes: number[] = []
  const matches: RabResolution['matches'] = []
  for (const canonical of canonicals) {
    for (const hit of index.tokenItems.get(canonical) ?? []) {
      matches.push({ ...hit, token: canonical })
      if (!itemKeys.includes(hit.itemKey)) {
        itemKeys.push(hit.itemKey)
        itemIndexes.push(hit.itemIndex)
      }
    }
  }

  if (canonicals.length > 1) {
    return {
      status: 'ambiguous',
      safeToActivate: false,
      via,
      canonicalTokens: canonicals,
      itemKeys,
      itemIndexes,
      matches,
      stampMismatch,
      message: `Token ${raw} ambigu: cocok dengan ${canonicals.length} identitas objek berbeda pada proyek aktif. Pilih objeknya secara eksplisit; tidak ada item yang diaktifkan otomatis.`,
    }
  }

  const safeToActivate = !(via !== 'canonical' && stampMismatch)
  return {
    status: 'found',
    safeToActivate,
    via,
    canonicalTokens: canonicals,
    itemKeys,
    itemIndexes,
    matches,
    stampMismatch,
    message: safeToActivate
      ? `Elemen ${raw} tertaut ke ${itemKeys.length} pekerjaan pada proyek aktif.`
      : `Elemen ${raw} cocok lewat token polos tetapi stamp sumber berbeda dari proyek aktif. Periksa pilihan sebelum mengaktifkan item.`,
  }
}

/** Selesaikan token langsung dari proyek (memakai indeks termemo rabSyncIndexFor; tanpa scan berulang). */
export function rabResolveTokenForProject(
  project: RabProject,
  token: unknown,
  opts?: RabResolveOptions & RabSyncScopeOptions,
): RabResolution {
  return rabResolveToken(rabSyncIndexFor(project, opts), token, opts)
}

/** Kontrak §4.6: kanonis -> itemKeys. Menerima Map hasil rabBuildIndex (token kanonis saja) atau
 *  RabSyncIndex penuh. Mengembalikan [] bila tidak ditemukan/ambigu/tidak aman — untuk alasan lengkap
 *  pakai rabResolveToken. Hasil salinan; memanggil tidak merusak indeks. */
export function rabItemKeysForToken(
  index: Map<string, string[]> | RabSyncIndex,
  token: string,
  opts?: RabResolveOptions,
): string[] {
  if (index instanceof Map) {
    const raw = teks(token)
    if (!raw) return []
    for (const v of [...new Set([raw, rabNormalizeToken(raw)])]) {
      const hit = index.get(v)
      if (hit) return [...hit]
    }
    return []
  }
  const res = rabResolveToken(index, token, opts)
  return res.safeToActivate ? [...res.itemKeys] : []
}

/** Arah item -> objek: token kanonis bacaan item (pertama yang stabil, atau readingIndex tertentu). */
export function rabTokenOfItem(project: RabProject, itemKey: string, readingIndex?: number): string {
  const idx = rabItemIndexOfKey(project, itemKey)
  if (idx < 0) return ''
  const readings: any[] = Array.isArray(project?.items?.[idx]?.readings) ? project.items[idx].readings : []
  if (readingIndex != null) return rabTokenOfReading(readings[readingIndex])
  for (const r of readings) {
    const t = rabTokenOfReading(r)
    if (t) return t
  }
  return ''
}

/** Semua token kanonis distinct milik satu item (dari indeks; O(hasil), tanpa scan proyek). */
export function rabTokensOfItem(index: RabSyncIndex, itemKey: string): string[] {
  const key = teks(itemKey)
  const direct = index.itemsByKey.get(key)
  if (direct) return [...direct.tokens]
  // Alias lama __boq_<idx> (B) untuk item tanpa id: di indeks ini kuncinya __rab_<idx>.
  const legacy = /^__boq_(\d+)$/.exec(key)
  if (legacy) {
    const hit = index.itemsByKey.get(`__rab_${legacy[1]}`)
    if (hit) return [...hit.tokens]
  }
  return []
}

/** Semua token kanonis distinct milik satu item langsung dari proyek (indeks termemo). */
export function rabTokensOfItemInProject(project: RabProject, itemKey: string): string[] {
  return rabTokensOfItem(rabSyncIndexFor(project), itemKey)
}

/** Referensi bacaan milik token (kanonis langsung, atau polos unik): untuk MODEL menerjemahkan
 *  elementId seleksi RAB ke selectedId pohon/viewer (ModelTree membandingkan element_id polos,
 *  ModelSpatial menerima kanonis/aliasnya). Null bila tidak ditemukan/ambigu. */
export function rabTokenRef(
  index: RabSyncIndex,
  token: unknown,
): { canonical: string; link: string; uid: string; elementId: string; key: string } | null {
  const res = rabResolveToken(index, token, { allowPlainFallback: true })
  if (res.status !== 'found' || res.canonicalTokens.length !== 1) return null
  const canonical = res.canonicalTokens[0]
  const ref = index.tokenRefs.get(canonical)
  return ref ? { canonical, ...ref } : null
}

export interface RabSyncGuard {
  ok: boolean
  itemIndex: number
  manualOnly: boolean
  protectedVolume: boolean
  ratesLocked: boolean
  staleReadings: number
  reasons: string[]
}

/** Guard sinkron per item (paritas Editor B: protectedVolume dari readings/bars; rates_locked mengunci harga,
 *  BUKAN seleksi/sorot). Seleksi tetap boleh untuk item apa pun yang ada; guard ini memberi alasan teks
 *  ke pemanggil (MODEL/DETAIL) agar tidak menawarkan aksi model pada item manual/terkunci. */
export function rabSyncGuard(project: RabProject, itemKey: string): RabSyncGuard {
  const idx = rabItemIndexOfKey(project, itemKey)
  const ratesLocked = project?.rates_locked === true
  if (idx < 0) {
    return {
      ok: false,
      itemIndex: -1,
      manualOnly: false,
      protectedVolume: false,
      ratesLocked,
      staleReadings: 0,
      reasons: ['Item tidak ditemukan pada proyek aktif.'],
    }
  }
  const item = project.items[idx]
  const readings: any[] = Array.isArray(item?.readings) ? item.readings : []
  const bars: any[] = Array.isArray(item?.bars) ? item.bars : []
  const manualOnly = readings.length === 0 && bars.length === 0
  const protectedVolume = readings.length > 0 || bars.length > 0
  const staleReadings = readings.filter((r: any) => r?.stale === true).length
  const reasons: string[] = []
  if (manualOnly) reasons.push('Item manual tanpa readings/bars: tidak tertaut objek model; sorot dari model tidak berlaku.')
  if (protectedVolume) reasons.push('Volume terproteksi (readings/bars): perubahan lewat jalur umum ditolak; pakai Volume & pemetaan.')
  if (ratesLocked) reasons.push('Harga terkunci (rates_locked): seleksi dan sorot tetap boleh, perubahan harga ditolak jalur edit.')
  if (staleReadings > 0) reasons.push(`${staleReadings} bacaan bertanda stale pada item ini.`)
  return { ok: true, itemIndex: idx, manualOnly, protectedVolume, ratesLocked, staleReadings, reasons }
}
