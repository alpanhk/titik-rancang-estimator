// Logika murni navigasi WBS hierarkis untuk Volume (R5).
// Kontrak group: jalur WBS memakai pemisah persis " > ",
// mis. "Lampung Selatan > Serbaguna > Arsitektur > Dinding".
// Item.location adalah lokasi rinci; Item.code unik; Item.source
// menyimpan referensi sel, kode AHSP asli, dan token [NONPPN].

export const WBS_SEP = ' > '
export const NO_GROUP = '__tanpa_kelompok__'

export type WbsNode = {
  path: string
  segment: string
  depth: number
  count: number
  subtotal: number
  children: WbsNode[]
}

export function splitGroup(group?: string | null): string[] {
  if (!group) return []
  return group
    .split(WBS_SEP)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function isInBranch(group: string | undefined | null, branchPath: string): boolean {
  if (!branchPath) return true
  if (branchPath === NO_GROUP) return !group
  const g = group || ''
  return g === branchPath || g.startsWith(branchPath + WBS_SEP)
}

type MutableNode = WbsNode & { kids: Map<string, MutableNode> }

function newNode(path: string, segment: string, depth: number): MutableNode {
  return { path, segment, depth, count: 0, subtotal: 0, children: [], kids: new Map() }
}

function finalize(n: MutableNode): WbsNode {
  const children = [...n.kids.values()]
    .sort((a, b) => a.segment.localeCompare(b.segment, 'id'))
    .map(finalize)
  return {
    path: n.path,
    segment: n.segment,
    depth: n.depth,
    count: n.count,
    subtotal: n.subtotal,
    children,
  }
}

/// Bangun pohon dari Item.group; setiap cabang menjumlahkan pekerjaan
/// dan rupiah seluruh keturunannya (amounts sejajar items).
export function buildWbsTree(
  items: { group?: string }[],
  amounts: number[],
): WbsNode[] {
  const roots = new Map<string, MutableNode>()
  items.forEach((item, i) => {
    const amount = Number.isFinite(amounts?.[i]) ? amounts[i] : 0
    const segs = splitGroup(item.group)
    if (!segs.length) {
      let root = roots.get(NO_GROUP)
      if (!root) {
        root = newNode(NO_GROUP, '(Tanpa kelompok)', 0)
        roots.set(NO_GROUP, root)
      }
      root.count += 1
      root.subtotal += amount
      return
    }
    let map = roots
    let prefix: string[] = []
    segs.forEach((seg, depth) => {
      prefix = [...prefix, seg]
      const path = prefix.join(WBS_SEP)
      let node = map.get(path)
      if (!node) {
        node = newNode(path, seg, depth)
        map.set(path, node)
      }
      node.count += 1
      node.subtotal += amount
      map = node.kids
    })
  })
  return [...roots.values()]
    .sort((a, b) => a.segment.localeCompare(b.segment, 'id'))
    .map(finalize)
}

export function flattenNodes(nodes: WbsNode[]): WbsNode[] {
  const out: WbsNode[] = []
  const walk = (ns: WbsNode[]) => ns.forEach((n) => { out.push(n); walk(n.children) })
  walk(nodes)
  return out
}

export function findNode(nodes: WbsNode[], path: string): WbsNode | undefined {
  return flattenNodes(nodes).find((n) => n.path === path)
}

/// Hitungan halaman paging murni: halaman diminta dijepit ke rentang valid;
/// indeks fokus (bila >= 0 dan caller memutuskan melompat) menentukan halaman.
/// Pemanggil mereset halaman diminta ke 1 setiap filter/sumber berubah.
export function halamanPaging(total: number, perPage = 100, diminta = 1, fokusIndex = -1) {
  const per = Math.max(1, Math.floor(perPage) || 100)
  const n = Math.max(0, Math.floor(total) || 0)
  const totalPages = Math.max(1, Math.ceil(n / per))
  let page = fokusIndex >= 0
    ? Math.floor(fokusIndex / per) + 1
    : Math.min(Math.max(1, Math.floor(diminta) || 1), totalPages)
  page = Math.min(Math.max(1, page), totalPages)
  const start = n > 0 ? (page - 1) * per : 0
  const end = Math.min(n, start + per)
  return { page, totalPages, start, end, count: end - start, perPage: per }
}

export interface PenjadwalQ {
  attach(el: { value: string } | null): void
  ketik(): void
  mulaiKomposisi(): void
  selesaiKomposisi(): void
  sinkronEksternal(q: string): void
  readonly terapan: string
}

/// Penjadwal penerapan saringan dari DOM input yang dimiliki pengguna
/// (uncontrolled/ref): nilai dibaca dari elemen saat timer menyala —
/// bukan dari closure state lama — sehingga ketikan cepat tidak dapat
/// ditimpa nilai basi. Perubahan eksternal (reset/route) membatalkan
/// timer tertunda dan menulis DOM secara eksplisit; echo dari penerapan
/// sendiri tidak menulis apa pun.
export function buatAntiHilangQ(
  apply: (v: string) => void,
  delay = 150,
  timers: { setTimeout?: typeof setTimeout; clearTimeout?: typeof clearTimeout } = {},
): PenjadwalQ {
  const atur = timers.setTimeout ?? globalThis.setTimeout
  const batal = timers.clearTimeout ?? globalThis.clearTimeout
  let el: { value: string } | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let terapan = ''
  let pernah = false
  let komposisi = false
  const jadwalkan = () => {
    if (timer !== null) batal(timer)
    timer = atur(() => {
      timer = null
      if (el) { terapan = el.value; pernah = true; apply(el.value) }
    }, delay)
  }
  return {
    attach(e) { el = e },
    ketik() { if (!komposisi) jadwalkan() },
    mulaiKomposisi() { komposisi = true },
    selesaiKomposisi() { komposisi = false; jadwalkan() },
    sinkronEksternal(q: string) {
      if (pernah && terapan === q) return
      terapan = q
      pernah = true
      if (timer !== null) { batal(timer); timer = null }
      if (el && el.value !== q) el.value = q
    },
    get terapan() { return terapan },
  }
}

export function branchIndices(items: { group?: string }[], branchPath: string): number[] {
  if (!branchPath) return items.map((_, i) => i)
  const out: number[] = []
  items.forEach((item, i) => {
    if (isInBranch(item.group, branchPath)) out.push(i)
  })
  return out
}

export type ItemBadges = {
  wilayah: string
  hargaLangsung: boolean
  nonppn: boolean
  sumber: string
  ahspSumber: string
}

/// Token [NONPPN] persis seperti Rust `Project::has_nonppn`:
/// batas bukan huruf/angka/garis bawah di kedua sisi, huruf besar persis.
export function hasNonppn(sumber?: string | null): boolean {
  return /(^|[^A-Za-z0-9_])\[NONPPN\](?![A-Za-z0-9_])/.test(sumber || '')
}

/// Kode AHSP asli dari teks sumber bila tersedia. Impor Lampung menulis
/// penanda eksplisit `· AHSP <kode> ·` pada baris terukur — itu didahulukan.
/// Tanpa penanda, hanya pola kode kuat yang diterima (huruf-angka atau
/// numerik bertitik ≥2); referensi sel (D40, E12) dan desimal
/// pengali formula (1.11) bukan kode AHSP.
/// Token sesudah penanda `AHSP` pada sumber; kosong bila penanda tak ada
/// atau kodenya memang kosong (`AHSP · …` pada sebagian baris nyata).
export function ahspMarkerToken(sumber?: string | null): string {
  const m = (sumber || '').match(/\bAHSP\s+([^\s·]+)/i)
  if (!m) return ''
  return m[1].replace(/[.,;:)\]]+$/, '')
}

/// Keberadaan segmen penanda AHSP pada sumber (kode boleh kosong pada
/// sebagian baris rincian nyata); inilah pembeda rincian vs agregat
/// pada klasifikasi importer, terpisah dari kode yang dapat diekstrak.
export function hasAhspMarker(sumber?: string | null): boolean {
  return /(?:^|\s)AHSP\s/.test(sumber || '')
}

export function parseAhspSource(sumber?: string | null): string {
  const s = sumber || ''
  const ditandai = ahspMarkerToken(s)
  if (ditandai) return ditandai
  const huruf = s.match(/\b[A-Za-z]{1,5}-\d+(?:[-.]\d+)*\b/)
  if (huruf) return huruf[0]
  const titik = s.match(/\b\d+(?:\.\d+){2,}\b/)
  return titik ? titik[0] : ''
}

/// (definisi paket ada pada isPaketPerluDipecah di bawah)
/// Kuantitas efektif item untuk deteksi paket: qty terhitung bila ada,
/// lalu override, lalu jumlah rincian + bacaan.
export function paketQty(item: {
  qty?: number
  override_qty?: number | null
  details?: { qty?: number }[]
  readings?: { qty?: number }[]
}): number {
  if (typeof item?.qty === 'number' && Number.isFinite(item.qty)) return item.qty
  if (typeof item?.override_qty === 'number') return item.override_qty
  const sum = (arr?: { qty?: number }[]) =>
    (arr || []).reduce((a, d) => a + (Number.isFinite(d?.qty) ? (d.qty as number) : 0), 0)
  return sum(item?.details) + sum(item?.readings)
}

/// Paket yang perlu dipecah, mengikuti klasifikasi importer Lampung:
/// agregat paket/disiplin = tanpa penanda `· AHSP <kode> ·`, berflag
/// satuan LS dan kuantitas tepat 1. Baris rincian asli (termasuk yang
/// kebetulan LS qty=1 tetapi berpenanda AHSP) bukan paket. Label
/// "Paket" pada jalur tanpa flag LS qty=1 tidak diterima. Untuk proyek
/// lain tanpa penanda AHSP, definisi ini jatuh ke flag generik yang sama.
export function isPaketPerluDipecah(item: {
  group?: string
  unit?: string
  qty?: number
  source?: string
  override_qty?: number | null
  details?: { qty?: number }[]
  readings?: { qty?: number }[]
}): boolean {
  if ((item?.unit || '').trim().toUpperCase() !== 'LS') return false
  if (hasAhspMarker(item?.source)) return false
  return Math.abs(paketQty(item) - 1) < 1e-9
}

export interface FinansialProyek {
  profit: number
  overhead: number
  smkk: number
  tax: number
  rounding: number
  roundDown: boolean
}

export interface AuditWilayah {
  wilayah: string
  totalItems: number
  /// Rincian terverifikasi: berpenanda AHSP bila proyek memuat penanda,
  /// selain itu fallback generik kuantitas terhitung > 0.
  measured: number
  agregat: number
  direct: number
  nonppnDirect: number
  nonppnCount: number
  directPriceCount: number
  lsCount: number
  lsMeasured: number
  /// Subtotal wilayah sebelum pajak (direct × markup proyek).
  beforeTax: number
  /// Sesudah pajak hanya terdefinisi persis bila tanpa markup/SMKK
  /// tambahan (kasus Lampung); selain itu null agar tidak mengarang alokasi.
  afterTax: number | null
}

export interface AuditRingkasan {
  direct: number
  subtotal: number
  nonppnDirect: number
  nonppnCount: number
  taxBase: number
  taxAmount: number
  grandTotal: number
  perWilayah: AuditWilayah[]
  ls: { measured: number; total: number } | null
  /// Baris rincian asli berpenanda AHSP (fallback generik: qty terhitung > 0).
  rincian: number
  /// Sumber agregat yang perlu verifikasi/dipecah (konsisten dengan filter paket).
  perluVerifikasi: number
  /// Item bertoken [PERLU VERIFIKASI] pada source (uraian/satuan warisan
  /// atau kosong menurut importer) — kategori tersendiri dari agregat.
  cekUraianSatuan: number
  /// Nilai rupiah item paket agregat dan persentasenya dari direct.
  paketRupiah: number
  paketPersen: number
}

/// Ringkasan audit mencerminkan kontrak Rust persis:
/// subtotal = direct×(1+(profit+overhead)%) + SMKK;
/// dasar pajak = subtotal − pengecualian [NONPPN];
/// total = subtotal + dasar×tax% lalu pembulatan proyek.
export function auditRingkasan(
  items: {
    group?: string; source?: string; unit?: string; analysis?: string; price?: number
    qty?: number; override_qty?: number | null
    details?: { qty?: number }[]; readings?: { qty?: number }[]
  }[],
  computed: { qty?: number; amount?: number }[],
  fin: FinansialProyek,
): AuditRingkasan {
  let direct = 0
  let nonppnDirect = 0
  let nonppnCount = 0
  let rincian = 0
  let perluVerifikasi = 0
  let cekUraianSatuan = 0
  let paketRupiah = 0
  const adaMarker = items.some((i) => hasAhspMarker(i.source))
  const per = new Map<string, AuditWilayah>()
  items.forEach((item, i) => {
    const amount = Number.isFinite(computed?.[i]?.amount) ? computed[i].amount! : 0
    const qty = Number.isFinite(computed?.[i]?.qty) ? computed[i].qty! : 0
    const nonppn = hasNonppn(item.source)
    direct += amount
    if (nonppn) { nonppnDirect += amount; nonppnCount++ }
    const wilayah = splitGroup(item.group)[0] || '(Tanpa wilayah)'
    let w = per.get(wilayah)
    if (!w) {
      w = { wilayah, totalItems: 0, measured: 0, agregat: 0, direct: 0, nonppnDirect: 0, nonppnCount: 0, directPriceCount: 0, lsCount: 0, lsMeasured: 0, beforeTax: 0, afterTax: null }
      per.set(wilayah, w)
    }
    w.totalItems++
    // Klasifikasi sumber ala importer: rincian asli berpenanda AHSP;
    // tanpa penanda proyek (fallback generik) rincian = qty terhitung > 0.
    const isRincian = adaMarker ? hasAhspMarker(item.source) : qty > 0
    if (isRincian) w.measured++
    else if (adaMarker ? true : isPaketPerluDipecah(item)) w.agregat++
    if (isRincian) rincian++
    else if (adaMarker ? true : isPaketPerluDipecah(item)) perluVerifikasi++
    if ((item.source || '').includes('[PERLU VERIFIKASI]')) cekUraianSatuan++
    if (isPaketPerluDipecah(item)) paketRupiah += amount
    w.direct += amount
    if (nonppn) { w.nonppnDirect += amount; w.nonppnCount++ }
    if (!item.analysis && Number(item.price) > 0) w.directPriceCount++
    if ((item.unit || '').trim().toUpperCase() === 'LS') {
      w.lsCount++
      if (qty > 0) w.lsMeasured++
    }
  })
  const perWilayah = [...per.values()].sort((a, b) => a.wilayah.localeCompare(b.wilayah, 'id'))
  const markupFactor = 1 + ((fin.profit || 0) + (fin.overhead || 0)) / 100
  const tanpaMarkupSmkk = (fin.profit || 0) + (fin.overhead || 0) === 0 && !(fin.smkk || 0)
  for (const w of perWilayah) {
    w.beforeTax = w.direct * markupFactor
    w.afterTax = tanpaMarkupSmkk
      ? w.direct + ((w.direct - w.nonppnDirect) * (fin.tax || 0)) / 100
      : null
  }
  const subtotal = direct * (1 + ((fin.profit || 0) + (fin.overhead || 0)) / 100) + (fin.smkk || 0)
  const taxBase = subtotal - nonppnDirect
  const taxAmount = (taxBase * (fin.tax || 0)) / 100
  const raw = subtotal + taxAmount
  const grandTotal = fin.rounding > 0
    ? (fin.roundDown ? Math.floor(raw / fin.rounding) : Math.round(raw / fin.rounding)) * fin.rounding
    : raw
  const lsWilayah =
    perWilayah.find((w) => w.wilayah.toLowerCase().startsWith('lampung selatan')) ||
    perWilayah.find((w) => w.wilayah.toLowerCase().startsWith('lampung')) ||
    perWilayah.find((w) => w.lsCount > 0)
  return {
    direct,
    subtotal,
    nonppnDirect,
    nonppnCount,
    taxBase,
    taxAmount,
    grandTotal,
    perWilayah,
    ls: lsWilayah ? { measured: lsWilayah.lsMeasured, total: lsWilayah.lsCount } : null,
    rincian,
    perluVerifikasi,
    cekUraianSatuan,
    paketRupiah,
    paketPersen: direct > 0 ? (paketRupiah / direct) * 100 : 0,
  }
}

/// Tanda tampil dari kontrak sumber: wilayah = segmen akar WBS,
/// harga langsung = tanpa AHSP tetapi berharga, [NONPPN] dari source.
export function parseItemBadges(item: {
  group?: string
  source?: string
  analysis?: string
  price?: number
}): ItemBadges {
  const segs = splitGroup(item.group)
  const sumber = item.source || ''
  return {
    wilayah: segs[0] || '',
    hargaLangsung: !item.analysis && Number(item.price) > 0,
    nonppn: hasNonppn(sumber),
    sumber,
    ahspSumber: parseAhspSource(sumber),
  }
}

function uniqueCode(baseRaw: string, used: Set<string>): string {
  const base = (baseRaw || '').trim() || 'BARU'
  let candidate = `${base}A`
  if (!used.has(candidate.toUpperCase())) return candidate
  for (let c = 'B'.charCodeAt(0); c <= 'Z'.charCodeAt(0); c++) {
    candidate = `${base}${String.fromCharCode(c)}`
    if (!used.has(candidate.toUpperCase())) return candidate
  }
  let n = 2
  candidate = `${base}-2`
  while (used.has(candidate.toUpperCase())) {
    n += 1
    candidate = `${base}-${n}`
  }
  return candidate
}

export type DuplicateResult<T> = { items: T[]; newPath: string; count: number }

/**
 * Duplikasi satu cabang WBS ke segmen nama baru di bawah induk yang sama.
 * Tautan Revit tidak digandakan: readings dan bars dikosongkan, koreksi
 * override dan jadwal mingguan direset; rincian manual, AHSP/harga, dan
 * sumber (dengan catatan duplikasi) disalin sebagai titik awal.
 * Kode dan id baru unik. Melempar Error berbahasa Indonesia bila nama
 * tidak valid, cabang tidak ada, atau nama baru sudah dipakai.
 */
export function duplicateBranchItems<T extends Record<string, any>>(
  items: T[],
  nodePath: string,
  newSegmentRaw: string,
  makeId: () => string,
): DuplicateResult<T> {
  const newSegment = (newSegmentRaw || '').trim()
  if (!nodePath || nodePath === NO_GROUP) {
    throw new Error('Pilih cabang WBS yang akan diduplikasi terlebih dahulu.')
  }
  if (!newSegment) throw new Error('Isi nama cabang baru.')
  if (newSegment.includes('>') || newSegment.includes('/')) {
    throw new Error('Nama cabang baru tidak boleh memuat tanda > atau /.')
  }
  const idxs = branchIndices(items, nodePath)
  if (!idxs.length) throw new Error(`Cabang ${nodePath} tidak ditemukan.`)
  const parentSegs = splitGroup(nodePath).slice(0, -1)
  const newPath = [...parentSegs, newSegment].join(WBS_SEP)
  if (items.some((it) => isInBranch(it.group, newPath))) {
    throw new Error(`Nama cabang baru ${newPath} sudah dipakai. Pilih nama lain.`)
  }
  const usedCodes = new Set(items.map((it) => String(it.code || '').trim().toUpperCase()))
  const copies = idxs.map((i) => {
    const src = items[i]
    const code = uniqueCode(String(src.code || ''), usedCodes)
    usedCodes.add(code.toUpperCase())
    const srcSegs = splitGroup(src.group)
    const rest = srcSegs.slice(splitGroup(nodePath).length)
    const group = [...splitGroup(newPath), ...rest].join(WBS_SEP)
    return {
      ...src,
      id: makeId(),
      code,
      group,
      details: Array.isArray(src.details) ? src.details.map((d: any) => ({ ...d })) : src.details,
      readings: [],
      bars: [],
      override_qty: null,
      reason: '',
      weekly: [],
      predecessor: '',
      source: src.source ? `${src.source} · Duplikat ${src.code || ''}`.trim() : `Duplikat ${src.code || ''}`,
    } as T
  })
  return { items: [...items, ...copies], newPath, count: copies.length }
}
