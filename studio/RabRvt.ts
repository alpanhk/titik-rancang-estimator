// RabRvt.ts — loader VALIDASI model Revit EKSTERNAL untuk RabModel (lot Rvt13).
// Sumber viewer SATU-SATUNYA: payload invoke backend 'snapshot' / 'quick_groups'
// (hasil ukur perantara connector Revit di mesin). File ini TIDAK membaca
// project.items[].readings (termasuk edges tersimpan .tre3), tidak membaca
// file langsung, tidak memutasi proyek, dan tidak memanggil save/transaksi.
// Payload snapshot adalah BERKAS hasil ukur: tidak ada bukti di payload bahwa
// proses Revit sedang terbuka/terhubung — karena itu tidak ada label "live".
import type { RabProject } from './RabTypes'

export type RabRvtInvoke = (command: string, args?: Record<string, unknown>) => Promise<any>
export type RabRvtVia = 'snapshot' | 'quick_groups'
export type RabRvtStatus =
  | 'ready'
  | 'empty'
  | 'no-session'
  | 'model-mismatch'
  | 'path-mismatch'
  | 'stamp-mismatch'
  | 'stale'
  | 'cancelled'
  | 'load-failed'

/** Langkah Revit bila sumber eksternal tidak terhubung / terputus. */
export const RAB_RVT_REVIT_STEPS: readonly string[] = [
  'Buka Revit 2027 dengan dokumen RVT yang sama persis dengan proyek ini (jalur pada label sumber / field path proyek).',
  'Di ribbon Titik Rancang pilih Panel volume / Ambil volume, tentukan lingkup (elemen terpilih, tampilan aktif, atau seluruh proyek), lalu klik Ambil volume.',
  'Kembali ke Studio lalu klik Muat ulang model (atau Sesi terbaru bila Studio diluncurkan tanpa --revit).',
  'Bila stamp snapshot berubah, angka RAB belum berubah: sinkronkan/tautkan lewat Volume & pemetaan atau Ambil dari Revit, lalu periksa RAB.',
  'Bila Revit terputus, snapshot berkas lama tetap dapat ditampilkan berlabel snapshot; sorot di Revit nonaktif sampai sesi konektor tersedia lagi.',
]

const teks = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v).trim() : ''

const angkaHingga = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null

/** Samakan jalur Windows untuk perbandingan path RVT (pemisah + huruf besar/kecil). */
const kunciPath = (v: string): string => teks(v).replace(/\//g, '\\').toLowerCase()

/** Token kanonis satu baris eksternal: (link,uid) utama, (link,element_id) cadangan; '' bila tak ada identitas. */
export function rabCanonicalOfRow(row: any): string {
  const link = teks(row?.link)
  const uid = teks(row?.uid ?? row?.Uid ?? row?.uniqueId)
  if (uid) return `${link}|${uid}`
  const eid = teks(row?.element_id ?? row?.id ?? row?.elementId)
  if (eid) return `${link}|${eid}`
  return ''
}

/** ID elemen polos satu baris (string, tidak pernah via Number()). */
export function rabPlainIdOfRow(row: any): string {
  return teks(row?.element_id ?? row?.id ?? row?.elementId)
}

export interface RabRvtRow {
  key: string
  id: string
  element_id: string
  uid: string
  link: string
  category: string
  family: string
  type: string
  type_name: string
  level: string
  zone: string
  material: string
  method: string
  unit: string
  basis: string
  label: string
  qty: number | null
  quantity: number | null
  stale: boolean
  derived: boolean
  group: string
  dimensions: [number, number, number] | null
  edges: number[][] | null
  workset: string
  design_option: string
}

export interface RabRvtStats {
  /** Baris payload mentah dari backend (sebelum saring stale). */
  rawRows: number
  /** Baris viewer hasil normalisasi (stale disaring). */
  rows: number
  staleRowsExcluded: number
  uniqueElements: number
  rowsWithEdges: number
  edgesSegments: number
  invalidEdgesSets: number
  dimensionsRows: number
  invalidDimensions: number
  duplicateKeys: number
  foreignKeyRows: number
  rowsWithoutIdentity: number
}

const EDGES_MAKS_PER_BARIS = 256

function edgesBersih(v: unknown): { edges: number[][] | null; invalid: boolean } {
  if (!Array.isArray(v) || v.length === 0) return { edges: null, invalid: false }
  if (v.length > EDGES_MAKS_PER_BARIS) return { edges: null, invalid: true }
  const bersih: number[][] = []
  const seen = new Set<string>()
  for (const seg of v) {
    if (!Array.isArray(seg) || seg.length < 6) return { edges: null, invalid: true }
    const n = [seg[0], seg[1], seg[2], seg[3], seg[4], seg[5]].map(angkaHingga)
    if (n.some((x) => x === null)) return { edges: null, invalid: true }
    const s = n as number[]
    // Ruas titik (ujung sama) menolak seluruh himpunan — paritas bim.rs.
    if (s[0] === s[3] && s[1] === s[4] && s[2] === s[5]) return { edges: null, invalid: true }
    const k = s.join(',')
    if (!seen.has(k)) {
      seen.add(k)
      bersih.push(s)
    }
  }
  return { edges: bersih.length ? bersih : null, invalid: false }
}

function dimensiBersih(v: unknown): { dims: [number, number, number] | null; invalid: boolean } {
  if (v == null) return { dims: null, invalid: false }
  if (!Array.isArray(v) || v.length < 3) return { dims: null, invalid: true }
  const n = [angkaHingga(v[0]), angkaHingga(v[1]), angkaHingga(v[2])]
  if (n.some((x) => x === null || (x as number) < 0)) return { dims: null, invalid: true }
  return { dims: n as [number, number, number], invalid: false }
}

export interface RabRvtPayloadMeta {
  via: RabRvtVia | null
  file: string
  /** Flag sesi backend (`live` dari command snapshot); null bila via quick_groups (bridge tak mengirimnya). Bukan bukti Revit aktif. */
  sessionFile: boolean | null
  modelId: string
  stamp: string
  title: string
  path: string
  scope: string
  stale: boolean
  warnings: string[]
}

/** Normalisasi murni payload backend ('snapshot'.rows | 'quick_groups'.schedule) -> baris viewer. Baris stale disaring. */
export function rabNormalizeExternalPayload(
  payload: any,
  via?: RabRvtVia,
): { meta: RabRvtPayloadMeta; rows: RabRvtRow[]; stats: RabRvtStats } {
  const petaVia: RabRvtVia | null = via ?? (Array.isArray(payload?.rows) ? 'snapshot' : Array.isArray(payload?.schedule) ? 'quick_groups' : null)
  const mentah: any[] = petaVia === 'quick_groups' ? (Array.isArray(payload?.schedule) ? payload.schedule : []) : Array.isArray(payload?.rows) ? payload.rows : []
  const meta: RabRvtPayloadMeta = {
    via: petaVia,
    file: teks(payload?.file),
    sessionFile: petaVia === 'snapshot' ? payload?.live === true : null,
    modelId: teks(payload?.model ?? payload?.model_id),
    stamp: teks(payload?.stamp ?? payload?.timestamp),
    title: teks(payload?.title),
    path: teks(payload?.path ?? payload?.file_path),
    scope: teks(payload?.scope),
    stale: payload?.stale === true,
    warnings: Array.isArray(payload?.warnings) ? payload.warnings.map((w: any) => teks(w)).filter(Boolean) : [],
  }
  const rows: RabRvtRow[] = []
  const stats: RabRvtStats = {
    rawRows: mentah.length,
    rows: 0,
    staleRowsExcluded: 0,
    uniqueElements: 0,
    rowsWithEdges: 0,
    edgesSegments: 0,
    invalidEdgesSets: 0,
    dimensionsRows: 0,
    invalidDimensions: 0,
    duplicateKeys: 0,
    foreignKeyRows: 0,
    rowsWithoutIdentity: 0,
  }
  const seenKey = new Set<string>()
  const elemen = new Set<string>()
  for (const r of mentah) {
    if (!r || typeof r !== 'object') continue
    const key = teks(r.key)
    if (key) {
      if (seenKey.has(key)) stats.duplicateKeys++
      else seenKey.add(key)
      if (meta.modelId && !key.startsWith(`${meta.modelId}/`)) stats.foreignKeyRows++
    }
    if (r.stale === true) {
      stats.staleRowsExcluded++
      continue
    }
    const eg = edgesBersih(r.edges)
    if (eg.invalid) stats.invalidEdgesSets++
    const dm = dimensiBersih(r.dimensions)
    if (dm.invalid) stats.invalidDimensions++
    const qty = angkaHingga(r.qty ?? r.quantity)
    const eid = rabPlainIdOfRow(r)
    const baris: RabRvtRow = {
      key,
      id: eid,
      element_id: eid,
      uid: teks(r.uid ?? r.Uid ?? r.uniqueId),
      link: teks(r.link),
      category: teks(r.category),
      family: teks(r.family),
      type: teks(r.type ?? r.type_name),
      type_name: teks(r.type_name ?? r.type),
      level: teks(r.level),
      zone: teks(r.zone),
      material: teks(r.material),
      method: teks(r.method),
      unit: teks(r.unit),
      basis: teks(r.basis),
      label: teks(r.label),
      qty,
      quantity: qty,
      stale: false,
      derived: r.derived === true,
      group: teks(r.group),
      dimensions: dm.dims,
      edges: eg.edges,
      workset: teks(r.workset),
      design_option: teks(r.design_option),
    }
    const kanon = rabCanonicalOfRow(baris)
    if (kanon) elemen.add(kanon)
    else stats.rowsWithoutIdentity++
    if (eg.edges) {
      stats.rowsWithEdges++
      stats.edgesSegments += eg.edges.length
    }
    if (dm.dims) stats.dimensionsRows++
    rows.push(baris)
  }
  stats.rows = rows.length
  stats.uniqueElements = elemen.size
  return { meta, rows, stats }
}

// --- Resolusi token atas baris EKSTERNAL (sorot viewer) ---

export type RabRvtTokenStatus = 'found' | 'ambiguous' | 'not-found' | 'empty'

export interface RabRvtTokenResolution {
  status: RabRvtTokenStatus
  /** Aman untuk sorot/aktifkan hanya bila status 'found'. */
  safe: boolean
  canonical: string | null
  plain: string | null
  canonicalTokens: string[]
  /** Baris seluruh elemen bila found; [] bila ambigu/tak ditemukan (pemanggil tidak memilih pertama diam-diam). */
  rows: RabRvtRow[]
  message: string
}

/**
 * Selesaikan token (kanonis `link|uid`/`link\0uid`, uid polos, element_id polos — string atau angka — atau key baris)
 * ke baris eksternal. Token polos yang menunjuk >1 identitas kanonis = ambigu.
 * Urutan argumen (rows, token) disengaja berbeda dari ModelRows.resolveModelRef(token, rows) agar tak tertukar.
 */
export function rabResolveExternalToken(rows: readonly RabRvtRow[], token: unknown): RabRvtTokenResolution {
  const raw = teks(token)
  const kosong: RabRvtTokenResolution = {
    status: 'empty',
    safe: false,
    canonical: null,
    plain: null,
    canonicalTokens: [],
    rows: [],
    message: 'Tidak ada token elemen untuk diselesaikan pada sumber eksternal.',
  }
  if (!raw) return kosong
  const daftar: readonly RabRvtRow[] = Array.isArray(rows) ? rows : []
  if (!daftar.length) {
    return { ...kosong, status: 'not-found', message: `Elemen ${raw} tidak dapat diselesaikan: tidak ada baris model eksternal yang dimuat.` }
  }
  const sepAt = raw.search(/[|\0]/)
  let cocok: RabRvtRow[]
  if (sepAt >= 0) {
    const linkPart = raw.slice(0, sepAt)
    let rest = raw.slice(sepAt + 1)
    if (rest.startsWith('id:')) rest = rest.slice(3)
    cocok = daftar.filter((r) => r.link === linkPart && (r.uid === rest || r.element_id === rest))
  } else {
    cocok = daftar.filter((r) => r.key === raw || r.uid === raw || r.element_id === raw)
  }
  if (!cocok.length) {
    return {
      ...kosong,
      status: 'not-found',
      message: `Elemen ${raw} tidak ditemukan pada snapshot eksternal yang dimuat (${daftar.length} baris). Proyek/model tidak diganti otomatis.`,
    }
  }
  // Baris hasil pencocokan key tanpa uid/eid: identitasnya kunci itu sendiri.
  const perKanonis = new Map<string, RabRvtRow[]>()
  for (const r of cocok) {
    const kanon = rabCanonicalOfRow(r) || (r.key ? `key:${r.key}` : '')
    if (!kanon) continue
    const list = perKanonis.get(kanon)
    if (list) list.push(r)
    else perKanonis.set(kanon, [r])
  }
  const canonicalTokens = [...perKanonis.keys()]
  if (canonicalTokens.length > 1) {
    return {
      status: 'ambiguous',
      safe: false,
      canonical: null,
      plain: null,
      canonicalTokens,
      rows: [],
      message: `Token ${raw} ambigu pada sumber eksternal: cocok dengan ${canonicalTokens.length} identitas objek berbeda. Pilih objeknya secara eksplisit; tidak ada objek yang dipilih otomatis.`,
    }
  }
  const canonical = canonicalTokens[0]
  // Paparkan seluruh baris elemen (semua metode ukur), bukan hanya baris yang cocok persis token.
  const semuaBaris = canonical.startsWith('key:')
    ? (perKanonis.get(canonical) ?? [])
    : daftar.filter((r) => rabCanonicalOfRow(r) === canonical)
  const pertama = semuaBaris[0]
  return {
    status: 'found',
    safe: true,
    canonical,
    plain: pertama ? rabPlainIdOfRow(pertama) || teks(pertama.uid) || null : null,
    canonicalTokens,
    rows: [...semuaBaris],
    message: `Elemen ${raw} ditemukan pada sumber eksternal (${semuaBaris.length} baris ukur).`,
  }
}

// --- Loader async (invoke disuntikkan pemanggil; RabModel meneruskan invoke Tauri) ---

export interface RabRvtLoadArgs {
  /** Proyek aktif — hanya model/model_path/last_sync dibaca. items/readings tidak dibaca. */
  project?: RabProject | null
  modelId?: string
  modelPath?: string
  /** Stamp sinkron terakhir proyek untuk label perbandingan (default project.last_sync). */
  stamp?: string
  /** Bila diisi: payload wajib ber-stamp persis ini, selain itu ditolak (baris dikosongkan). */
  expectedStamp?: string
  /** Bila true: stamp payload wajib sama dengan stamp proyek, selain itu ditolak. Default false (beda stamp dilabeli, bukan ditolak). */
  requireProjectStamp?: boolean
  session?: string | null
  invoke: RabRvtInvoke
  via?: RabRvtVia
  /** Default: 'read' bila session ada, 'live' bila tidak (backend memilih sesi terbaru yang cocok modelnya). 'pick' hanya untuk klik eksplisit pemanggil. */
  source?: 'read' | 'live' | 'pick'
  /** Bila false dan session kosong: langsung 'no-session' tanpa memanggil backend. Default true. */
  allowLive?: boolean
}

export interface RabRvtResult {
  ok: boolean
  status: RabRvtStatus
  label: string
  detail: string
  /** Label asal jujur untuk status bar RabModel. Tidak pernah mengklaim Revit sedang terhubung. */
  sourceLabel: string
  rows: RabRvtRow[]
  stats: RabRvtStats | null
  via: RabRvtVia | null
  file: string
  /** Backend 'live' command snapshot: berkas di folder sesi konektor. null bila via quick_groups. */
  sessionFile: boolean | null
  /** SELALU false: payload berkas snapshot bukan bukti proses Revit aktif/terhubung saat ini. */
  liveRevit: false
  modelId: string
  stamp: string
  title: string
  path: string
  scope: string
  stale: boolean
  warnings: string[]
  stampVsProject: 'same' | 'different' | 'unknown'
  modelVerified: boolean
  /** null bila tak dapat diverifikasi dari payload (quick_groups tak mengirim path; backend memverifikasi via check()). */
  pathVerified: boolean | null
  reloadHint: string
  revitSteps: readonly string[]
}

const labelSumber = (meta: RabRvtPayloadMeta, ditolak: boolean): string => {
  const bagian = [
    meta.title,
    meta.modelId ? `model ${meta.modelId}` : '',
    meta.stamp ? `stamp ${meta.stamp}` : '',
    meta.path,
    meta.file ? `berkas snapshot ${meta.file}` : '',
  ].filter(Boolean)
  const awalan = ditolak ? 'Sumber eksternal ditolak' : 'Snapshot eksternal'
  return bagian.length ? `${awalan}: ${bagian.join(' · ')}` : `${awalan} (tanpa metadata) bukan bukti Revit sedang terbuka`
}

const hasilGagal = (
  partial: Partial<RabRvtResult> & { status: RabRvtStatus; label: string; detail: string },
): RabRvtResult => ({
  ok: false,
  rows: [],
  stats: null,
  via: null,
  file: '',
  sessionFile: null,
  liveRevit: false,
  modelId: '',
  stamp: '',
  title: '',
  path: '',
  scope: '',
  stale: false,
  warnings: [],
  stampVsProject: 'unknown',
  modelVerified: false,
  pathVerified: null,
  sourceLabel: '',
  reloadHint: 'Klik Muat ulang model untuk membaca snapshot eksternal lagi; RAB dan angka ukur tetap tersedia tanpa viewer.',
  revitSteps: RAB_RVT_REVIT_STEPS,
  ...partial,
})

const pesanBackend = (e: unknown): string => String(e).replace(/^Error:\s*/, '')

/**
 * Muat & validasi snapshot eksternal Revit untuk viewer RabModel.
 * Fail-closed: status selain 'ready' selalu berrows [] — pemanggil menampilkan
 * status + revitSteps dan tetap memakai RAB tanpa viewer.
 */
export async function rabLoadExternalModel(args: RabRvtLoadArgs): Promise<RabRvtResult> {
  const project: any = args?.project ?? null
  const expectedModel = teks(args?.modelId) || teks(project?.model ?? project?.model_id)
  const expectedPath = teks(args?.modelPath) || teks(project?.model_path)
  const projectStamp = teks(args?.stamp) || teks(project?.last_sync ?? project?.stamp ?? project?.timestamp)
  const expectedStamp = teks(args?.expectedStamp)
  const via: RabRvtVia = args?.via ?? 'snapshot'
  const session = teks(args?.session)
  const allowLive = args?.allowLive !== false
  const source: 'read' | 'live' | 'pick' =
    args?.source ?? (session ? 'read' : allowLive ? 'live' : 'read')

  if (typeof args?.invoke !== 'function') {
    return hasilGagal({
      status: 'load-failed',
      label: 'Loader tidak dapat berjalan',
      detail: 'Fungsi invoke tidak tersedia dari pemanggil — model eksternal tidak dimuat. RAB tetap dapat dipakai tanpa viewer.',
    })
  }
  if (source === 'read' && !session) {
    return hasilGagal({
      status: 'no-session',
      label: 'Belum ada snapshot sesi Revit',
      detail:
        'Studio diluncurkan tanpa sesi snapshot (--revit) dan tidak ada sumber sesi yang diminta. Ambil volume di Revit (ribbon Titik Rancang → Ambil volume), lalu muat ulang model — atau luncurkan Studio dengan --revit <snapshot sesi>.',
    })
  }
  if (!session && source === 'live' && !allowLive) {
    return hasilGagal({
      status: 'no-session',
      label: 'Belum ada snapshot sesi Revit',
      detail: 'Pencarian sesi konektor terbaru dinonaktifkan pemanggil dan tidak ada sesi snapshot. Ambil volume di Revit lalu muat ulang model.',
    })
  }
  if (via === 'quick_groups' && !project) {
    return hasilGagal({
      status: 'load-failed',
      label: 'Proyek diperlukan',
      detail: 'via quick_groups memerlukan objek proyek untuk verifikasi backend check(); gunakan via snapshot atau teruskan project.',
    })
  }

  let payload: any
  try {
    payload =
      via === 'quick_groups'
        ? await args.invoke('quick_groups', {
            source,
            file: source === 'read' ? session : null,
            p: project,
          })
        : await args.invoke('snapshot', {
            source,
            file: source === 'read' ? session : null,
            model: expectedModel,
          })
  } catch (e) {
    const pesan = pesanBackend(e)
    if (/Dibatalkan/.test(pesan)) {
      return hasilGagal({
        via,
        status: 'cancelled',
        label: 'Pemilihan berkas dibatalkan',
        detail: 'Pemilihan data Revit dibatalkan — model yang tampil tidak diubah. RAB tetap dapat dipakai.',
      })
    }
    if (/Model berbeda/i.test(pesan)) {
      return hasilGagal({
        via,
        status: 'model-mismatch',
        label: 'Model Revit berbeda dari proyek',
        detail: `Backend menolak: ${pesan} Ambil model RVT yang sama persis dengan proyek aktif, lalu muat ulang.`,
      })
    }
    if (/Lokasi RVT berubah/i.test(pesan)) {
      return hasilGagal({
        via,
        status: 'path-mismatch',
        label: 'Lokasi RVT berubah',
        detail: `Backend menolak: ${pesan} Jalur dokumen RVT harus sama dengan yang tertaut pada proyek, lalu muat ulang.`,
      })
    }
    if (/Tidak ada data sesi|Ambil volume melalui ribbon|Pilih sumber/i.test(pesan)) {
      return hasilGagal({
        via,
        status: 'no-session',
        label: 'Belum ada snapshot sesi Revit yang cocok',
        detail: `Sumber eksternal tidak tersedia: ${pesan} Ambil volume di Revit untuk model yang benar, lalu muat ulang model.`,
      })
    }
    return hasilGagal({
      via,
      status: 'load-failed',
      label: 'Snapshot eksternal tidak dapat dimuat',
      detail: `Gagal membaca snapshot Revit: ${pesan} Proyek/model tidak diganti; RAB tetap tersedia tanpa viewer.`,
    })
  }

  const bentukSalah =
    !payload ||
    typeof payload !== 'object' ||
    (via === 'quick_groups' ? !Array.isArray(payload.schedule) : !Array.isArray(payload.rows))
  if (bentukSalah) {
    return hasilGagal({
      via,
      status: 'load-failed',
      label: 'Hasil pembacaan Revit tidak dikenal',
      detail: `Payload ${via} dari backend tidak berbentuk yang diharapkan (baris sumber tidak ada) — model tidak ditampilkan daripada menebak.`,
    })
  }

  const { meta, rows, stats } = rabNormalizeExternalPayload(payload, via)
  const stampVsProject: RabRvtResult['stampVsProject'] =
    !projectStamp || !meta.stamp ? 'unknown' : projectStamp === meta.stamp ? 'same' : 'different'
  const dasar: Partial<RabRvtResult> = {
    via,
    file: meta.file,
    sessionFile: meta.sessionFile,
    modelId: meta.modelId,
    stamp: meta.stamp,
    title: meta.title,
    path: meta.path,
    scope: meta.scope,
    stale: meta.stale,
    warnings: meta.warnings,
    stats,
    stampVsProject,
    sourceLabel: labelSumber(meta, false),
  }
  const tolak = (status: RabRvtStatus, label: string, detail: string, extra?: Partial<RabRvtResult>) =>
    hasilGagal({ ...dasar, sourceLabel: labelSumber(meta, true), status, label, detail, ...extra })

  if (!meta.modelId) {
    return tolak('model-mismatch', 'ID model snapshot kosong', 'Payload eksternal tidak memuat ID model — tidak dapat dipastikan milik proyek ini, sehingga ditolak. Ambil ulang volume di Revit.')
  }
  if (expectedModel && meta.modelId !== expectedModel) {
    return tolak(
      'model-mismatch',
      'Model Revit berbeda dari proyek',
      `Snapshot berisi model ${meta.modelId}, bukan model proyek aktif (${expectedModel}). Baris model lain tidak ditampilkan — ambil dokumen RVT yang benar di Revit lalu muat ulang.`,
      { modelVerified: false },
    )
  }
  const modelVerified = Boolean(expectedModel && meta.modelId === expectedModel)

  let pathVerified: boolean | null = null
  if (expectedPath && meta.path) {
    pathVerified = kunciPath(meta.path) === kunciPath(expectedPath)
    if (!pathVerified) {
      return tolak(
        'path-mismatch',
        'Lokasi RVT berbeda dari proyek',
        `Snapshot berasal dari ${meta.path}, sedangkan proyek tertaut ke ${expectedPath}. Baris ditolak — buka dokumen RVT pada jalur proyek lalu ambil ulang volume.`,
        { modelVerified, pathVerified },
      )
    }
  } else if (expectedPath && !meta.path) {
    if (via === 'snapshot') {
      return tolak(
        'path-mismatch',
        'Jalur RVT tidak ada pada snapshot',
        'Payload snapshot tidak memuat jalur dokumen RVT (path) padahal proyek memiliki model_path — asal tidak dapat diverifikasi, sehingga ditolak.',
        { modelVerified, pathVerified: false },
      )
    }
    // quick_groups: bridge tidak mengirim path; backend check() sudah memverifikasi path proyek.
    pathVerified = null
  }

  if (!meta.stamp) {
    return tolak('stamp-mismatch', 'Stamp snapshot kosong', 'Payload eksternal tidak memuat stamp waktu pengukuran — kedaluwarsa tidak dapat dinilai, sehingga ditolak. Ambil ulang volume di Revit.', {
      modelVerified,
      pathVerified,
    })
  }
  if (expectedStamp && meta.stamp !== expectedStamp) {
    return tolak(
      'stamp-mismatch',
      'Stamp snapshot berubah',
      `Snapshot kini ber-stamp ${meta.stamp}, bukan ${expectedStamp} yang dimuat sebelumnya. Muat ulang model dan periksa kembali sebelum melanjutkan — sorot/key lama tidak dipertahankan.`,
      { modelVerified, pathVerified },
    )
  }
  if (args.requireProjectStamp && projectStamp && meta.stamp !== projectStamp) {
    return tolak(
      'stamp-mismatch',
      'Stamp berbeda dari sinkron proyek',
      `Stamp snapshot ${meta.stamp} tidak sama dengan sinkron terakhir proyek (${projectStamp}) padahal mode ketat diminta. Sinkronkan lewat Volume & pemetaan atau ambil ulang.`,
      { modelVerified, pathVerified },
    )
  }
  if (meta.stale) {
    return tolak(
      'stale',
      'Snapshot kedaluwarsa',
      'Backend menandai snapshot kedaluwarsa (stale). Ambil ulang volume di Revit untuk dokumen yang sama, lalu muat ulang — baris lama tidak ditampilkan sebagai model kini.',
      { modelVerified, pathVerified },
    )
  }
  if (!rows.length) {
    const semuaStale = stats.rawRows > 0 && stats.staleRowsExcluded === stats.rawRows
    return tolak(
      semuaStale ? 'stale' : 'empty',
      semuaStale ? 'Semua baris snapshot kedaluwarsa' : 'Snapshot eksternal kosong',
      semuaStale
        ? `Seluruh ${stats.rawRows} baris snapshot bertanda stale dan disaring. Ambil ulang volume di Revit untuk dokumen yang sama.`
        : 'Snapshot eksternal yang cocok tidak memuat baris ukur. Periksa lingkup pengambilan di Revit (elemen/tampilan/seluruh proyek) lalu muat ulang.',
      { modelVerified, pathVerified },
    )
  }

  const label =
    via === 'quick_groups'
      ? 'Hasil ukur eksternal cocok (quick_groups)'
      : meta.sessionFile === true
        ? 'Snapshot sesi konektor Revit — cocok dengan proyek'
        : 'Snapshot berkas eksternal — cocok dengan proyek (bukan berkas sesi)'
  const keteranganStamp =
    stampVsProject === 'same'
      ? 'Stamp sama dengan sinkron terakhir proyek.'
      : stampVsProject === 'different'
        ? `Stamp berbeda dari sinkron terakhir proyek (${projectStamp}) — pengukuran ini dapat lebih baru; angka RAB belum berubah sampai disinkronkan lewat Volume & pemetaan.`
        : 'Stamp sinkron proyek tidak diketahui untuk dibandingkan.'
  const keteranganModel = modelVerified
    ? 'ID model sama dengan proyek.'
    : 'Proyek belum menetapkan model — snapshot ditampilkan sebagai sumber eksternal belum-tertaut, bukan sebagai model proyek yang terverifikasi.'
  const detail = [
    `${stats.rows} baris ukur · ${stats.uniqueElements} elemen unik · ${stats.edgesSegments} ruas edges pada ${stats.rowsWithEdges} baris pembawa${meta.title ? ` · ${meta.title}` : ''}${meta.scope ? ` · ${meta.scope}` : ''}.`,
    keteranganModel,
    keteranganStamp,
    meta.warnings.length ? `Peringatan backend: ${meta.warnings.join(' ')}` : '',
    'Ini snapshot berkas hasil ukur konektor, bukan bukti Revit sedang terbuka.',
  ]
    .filter(Boolean)
    .join(' ')

  return {
    ...hasilGagal({ ...dasar, status: 'ready', label, detail }),
    ok: true,
    rows,
    sourceLabel: labelSumber(meta, false),
    modelVerified,
    pathVerified,
  }
}

/** True bila dua hasil muat berbeda stamp (termasuk salah satunya kosong). */
export function rabExternalStampChanged(
  sebelumnya: { stamp?: string } | null | undefined,
  kini: { stamp?: string } | null | undefined,
): boolean {
  return teks(sebelumnya?.stamp) !== teks(kini?.stamp)
}

// --- Sorot di Revit (validasi ulang sesi + stamp sebelum revit_action) ---

export type RabRvtHighlightStatus = 'sent' | 'bukan-sesi' | 'stamp-mismatch' | 'model-mismatch' | 'tanpa-key' | 'load-failed'

export interface RabRvtHighlightResult {
  ok: boolean
  status: RabRvtHighlightStatus
  message: string
}

export interface RabRvtHighlightArgs {
  invoke: RabRvtInvoke
  project?: RabProject | null
  /** Meta hasil rabLoadExternalModel yang sedang tampil (file/modelId/stamp). */
  meta: { file?: string; modelId?: string; stamp?: string }
  /** Kunci baris snapshot (field key) — dari baris terpilih hasil rabResolveExternalToken/rabNormalizeExternalPayload. */
  key: string
}

/**
 * Pola Volume lama, diperketat: baca ulang snapshot sesi, wajibkan model+stamp
 * persis meta yang tampil dan berkas berada di sesi konektor, baru kirim
 * revit_action highlight. Backend tetap penegak terakhir (check + session).
 * Sukses hanya berarti permintaan tertulis ke folder sesi — Revit dapat
 * memprosesnya secara tak-sinkron; bukan bukti Revit menanggapi.
 */
export async function rabHighlightExternal(args: RabRvtHighlightArgs): Promise<RabRvtHighlightResult> {
  const key = teks(args?.key)
  if (!key) {
    return { ok: false, status: 'tanpa-key', message: 'Sorot di Revit butuh kunci baris snapshot dari baris eksternal terpilih — sorot lokal pada pohon/viewer tetap berlaku.' }
  }
  const fileMeta = teks(args?.meta?.file)
  const modelMeta = teks(args?.meta?.modelId)
  const stampMeta = teks(args?.meta?.stamp)
  if (!fileMeta || !modelMeta || !stampMeta) {
    return { ok: false, status: 'load-failed', message: 'Meta snapshot yang tampil tidak lengkap (berkas/model/stamp) — muat ulang model lebih dulu. Sorot lokal tetap berlaku.' }
  }
  if (typeof args?.invoke !== 'function') {
    return { ok: false, status: 'load-failed', message: 'Fungsi invoke tidak tersedia — sorot Revit tidak dikirim. Sorot lokal tetap berlaku.' }
  }
  let snap: any
  try {
    snap = await args.invoke('snapshot', { source: 'read', file: fileMeta, model: modelMeta })
  } catch (e) {
    return { ok: false, status: 'load-failed', message: `Baca ulang snapshot untuk sorot gagal: ${pesanBackend(e)} Sorot lokal tetap berlaku.` }
  }
  const modelSnap = teks(snap?.model ?? snap?.model_id)
  const stampSnap = teks(snap?.stamp ?? snap?.timestamp)
  if (!modelSnap || modelSnap !== modelMeta) {
    return { ok: false, status: 'model-mismatch', message: `Snapshot sesi kini berisi model ${modelSnap || '(kosong)'}, bukan ${modelMeta} yang tampil. Muat ulang model — sorot tidak dikirim ke model lain.` }
  }
  if (!stampSnap || stampSnap !== stampMeta) {
    return { ok: false, status: 'stamp-mismatch', message: `Stamp snapshot berubah (${stampMeta} → ${stampSnap || '(kosong)'}). Muat ulang model dan pilih objeknya kembali — sorot tidak dikirim dengan stamp lama.` }
  }
  if (snap?.live !== true) {
    return { ok: false, status: 'bukan-sesi', message: 'Berkas yang tampil bukan sesi konektor Revit (backend: bukan berkas sesi) — sorot hanya di pohon/viewer lokal. Untuk sorot di Revit, ambil volume lewat ribbon konektor lalu muat ulang.' }
  }
  if (!args.project) {
    return { ok: false, status: 'load-failed', message: 'Objek proyek diperlukan backend untuk verifikasi sorot — sorot tidak dikirim. Sorot lokal tetap berlaku.' }
  }
  try {
    await args.invoke('revit_action', {
      file: teks(snap.file) || fileMeta,
      model: modelSnap,
      stamp: stampSnap,
      p: args.project,
      op: 'highlight',
      index: 0,
      keys: [key],
      targetId: null,
    })
  } catch (e) {
    return { ok: false, status: 'load-failed', message: `Sorot di Revit gagal: ${pesanBackend(e)} Sorot lokal pada pohon/viewer tetap berlaku.` }
  }
  return { ok: true, status: 'sent', message: 'Permintaan sorot ditulis ke sesi konektor — periksa tampilan Revit aktif (Revit memprosesnya tak-sinkron, bukan bukti sudah tersorot).' }
}

// --- Pilihan Revit -> Studio (selection.json sesi konektor, fail-closed) ---

export type RabRvtSelectionStatus =
  | 'unique'
  | 'multiple'
  | 'empty'
  | 'not-found'
  | 'no-session'
  | 'bukan-sesi'
  | 'stamp-mismatch'
  | 'model-mismatch'
  | 'path-mismatch'
  | 'load-failed'

export interface RabRvtSelectionToken { link: string; uid: string }

export interface RabRvtSelectionResult {
  ok: boolean
  status: RabRvtSelectionStatus
  message: string
  /** Token {link,uid} tervalidasi backend (model+stamp sesi cocok). */
  tokens: RabRvtSelectionToken[]
  /** Identitas kanonis `link|uid` distinct yang ditemukan pada baris eksternal tampil. */
  canonicals: string[]
  /** Seluruh baris elemen bila status 'unique'; [] selain itu (tidak pernah memilih diam-diam). */
  rows: RabRvtRow[]
  /** Token kanonis yang tidak ditemukan unik pada baris tampil. */
  unresolved: string[]
}

export interface RabRvtSelectionArgs {
  invoke: RabRvtInvoke
  project?: RabProject | null
  /** Meta hasil rabLoadExternalModel yang sedang tampil (file/modelId/stamp). */
  meta: { file?: string; modelId?: string; stamp?: string }
  /** Baris eksternal tampil (hasil rabLoadExternalModel) untuk resolusi token. */
  rows: readonly RabRvtRow[]
}

const hasilPilihanGagal = (
  status: RabRvtSelectionStatus,
  message: string,
  extra?: Partial<RabRvtSelectionResult>,
): RabRvtSelectionResult => ({
  ok: false, status, message, tokens: [], canonicals: [], rows: [], unresolved: [], ...extra,
})

/**
 * Baca pilihan elemen saat ini di Revit dari `selection.json` sesi konektor
 * lewat backend (`revit_selection` memvalidasi ulang sesi + model + stamp +
 * path proyek). Token hanya diselesaikan terhadap baris eksternal yang sedang
 * tampil; >1 identitas ditemukan dinyatakan 'multiple' tanpa memilih diam-diam.
 * Fungsi ini tidak menulis apa pun (bukan save/transaksi, bukan highlight).
 */
export async function rabLoadRevitSelection(args: RabRvtSelectionArgs): Promise<RabRvtSelectionResult> {
  const file = teks(args?.meta?.file)
  const model = teks(args?.meta?.modelId)
  const stamp = teks(args?.meta?.stamp)
  if (!file || !model || !stamp) {
    return hasilPilihanGagal('load-failed', 'Meta snapshot yang tampil tidak lengkap (berkas/model/stamp) — muat ulang model lebih dulu. Pilihan Revit tidak dibaca.')
  }
  if (typeof args?.invoke !== 'function') {
    return hasilPilihanGagal('load-failed', 'Fungsi invoke tidak tersedia — pilihan Revit tidak dibaca.')
  }
  if (!args.project) {
    return hasilPilihanGagal('load-failed', 'Objek proyek diperlukan backend untuk verifikasi pilihan — pilihan Revit tidak dibaca.')
  }
  let payload: any
  try {
    payload = await args.invoke('revit_selection', { file, model, stamp, p: args.project })
  } catch (e) {
    const pesan = pesanBackend(e)
    if (/Stamp/i.test(pesan)) return hasilPilihanGagal('stamp-mismatch', `${pesan} Pilihan tidak diterapkan terhadap snapshot tampil.`)
    if (/Model berbeda|Model pilihan berbeda/i.test(pesan)) return hasilPilihanGagal('model-mismatch', `${pesan} Pilihan dari model lain tidak diterapkan.`)
    if (/Lokasi RVT berubah/i.test(pesan)) return hasilPilihanGagal('path-mismatch', `${pesan} Pilihan tidak diterapkan.`)
    if (/Pilih sesi konektor|bukan sesi/i.test(pesan)) return hasilPilihanGagal('bukan-sesi', `${pesan} Ambil volume lewat ribbon konektor lalu muat ulang model.`)
    if (/Belum ada pilihan Revit/i.test(pesan)) return hasilPilihanGagal('empty', pesan)
    if (/Tidak ada data sesi|Ambil volume melalui ribbon/i.test(pesan)) {
      return hasilPilihanGagal('no-session', `${pesan} Ambil volume di Revit untuk model yang benar, lalu baca pilihan lagi.`)
    }
    return hasilPilihanGagal('load-failed', `Gagal membaca pilihan Revit: ${pesan}`)
  }
  const mentah: unknown = payload?.tokens
  if (!payload || typeof payload !== 'object' || !Array.isArray(mentah)) {
    return hasilPilihanGagal('load-failed', 'Payload pilihan Revit dari backend tidak berbentuk yang diharapkan (daftar token tidak ada) — pilihan tidak diterapkan daripada menebak.')
  }
  const tokens: RabRvtSelectionToken[] = []
  for (const t of mentah as any[]) {
    const link = teks(t?.link)
    const uid = teks(t?.uid)
    if (!uid) continue
    if (!tokens.some((x) => x.link === link && x.uid === uid)) tokens.push({ link, uid })
  }
  if (!tokens.length) {
    return hasilPilihanGagal('empty', 'Pilihan Revit pada sesi ini kosong — pilih elemen di Revit (satu elemen) lalu baca pilihan lagi. Baris terpilih tidak diubah.')
  }
  const daftar: readonly RabRvtRow[] = Array.isArray(args.rows) ? args.rows : []
  const perKanonis = new Map<string, RabRvtRow[]>()
  const unresolved: string[] = []
  for (const t of tokens) {
    const kandidat = `${t.link}|${t.uid}`
    const res = rabResolveExternalToken(daftar, kandidat)
    if (res.status === 'found' && res.canonical) {
      const list = perKanonis.get(res.canonical)
      if (list) { for (const r of res.rows) if (!list.includes(r)) list.push(r) }
      else perKanonis.set(res.canonical, [...res.rows])
    } else if (!unresolved.includes(kandidat)) {
      unresolved.push(kandidat)
    }
  }
  const canonicals = [...perKanonis.keys()]
  if (canonicals.length > 1) {
    return hasilPilihanGagal(
      'multiple',
      `Pilihan Revit berisi ${canonicals.length} identitas berbeda (${tokens.length} token) — tidak ada yang dipilih diam-diam. Pilih satu elemen di Revit lalu baca pilihan lagi, atau klik objeknya langsung pada pohon/viewer.`,
      { tokens, canonicals, unresolved },
    )
  }
  if (canonicals.length === 1) {
    const canonical = canonicals[0]
    const baris = perKanonis.get(canonical) ?? []
    const sisa = unresolved.length ? ` Token lain tidak ditemukan pada snapshot tampil dan diabaikan: ${unresolved.join(', ')}.` : ''
    return {
      ok: true,
      status: 'unique',
      message: `Pilihan Revit menunjuk satu elemen (${canonical}) dengan ${baris.length} baris ukur pada snapshot tampil.${sisa}`,
      tokens, canonicals, rows: baris, unresolved,
    }
  }
  return hasilPilihanGagal(
    'not-found',
    `Token pilihan Revit (${unresolved.join(', ')}) tidak ditemukan unik pada snapshot eksternal yang tampil — pilihan tidak diterapkan dan sorot tidak diubah.`,
    { tokens, unresolved },
  )
}
