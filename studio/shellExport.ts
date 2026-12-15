export type ExportLevel = 'blocked' | 'draft-confirm' | 'clean'

export interface ExportAssessment {
  kind: string
  known: boolean
  level: ExportLevel
  blockers: string[]
  problems: string[]
  canDraft: boolean
  itemCount: number
  usedAhspCount: number
}

export interface ExportSnapshot {
  name: string
  code: string
  revision: number
  total: number
  itemCount: number
  problemCount: number
  path: string
}

const knownKinds = ['xlsx', 'pdf', 'ahsp', 'print']
const draftCapable = ['xlsx', 'pdf']

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !item.trim()) continue
    const text = item.trim()
    if (!seen.has(text)) {
      seen.add(text)
      out.push(text)
    }
  }
  return out
}

export function usedAhspCount(p: any): number {
  const items: any[] = Array.isArray(p?.items) ? p.items : []
  const analyses: any[] | null = Array.isArray(p?.analyses) ? p.analyses : null
  return items.filter((i) => {
    if (!i?.analysis) return false
    return analyses ? analyses.some((a) => a?.code === i.analysis) : true
  }).length
}

export function assessExport(input: {kind: string; p?: any; issues?: unknown; warnings?: unknown}): ExportAssessment {
  const kind = String(input?.kind ?? '')
  const known = knownKinds.includes(kind)
  const items: any[] = Array.isArray(input?.p?.items) ? input.p.items : []
  const itemCount = items.length
  const used = usedAhspCount(input?.p)
  const problems = asList([...asList(input?.issues), ...asList(input?.warnings)])
  const canDraft = known && draftCapable.includes(kind)
  const blockers: string[] = []

  if (!known) blockers.push(`Jenis laporan tidak dikenal: ${kind || '(kosong)'}. Ekspor dibatalkan.`)
  if (itemCount === 0) blockers.push('Proyek belum memiliki pekerjaan. Tambahkan pekerjaan sebelum ekspor; laporan biaya kosong tidak dibuat.')
  if (kind === 'ahsp' && itemCount > 0 && used === 0) blockers.push('Belum ada AHSP terpakai yang terhubung ke pekerjaan. Hubungkan pekerjaan ke AHSP sebelum mengekspor PDF AHSP.')
  if (problems.length > 0 && known && itemCount > 0 && !canDraft) {
    blockers.push(kind === 'print'
      ? 'Cetak jilid tidak memuat tanda DRAF yang jelas pada lembar terpilih, jadi jalur berisiko diblokir. Selesaikan pemeriksaan, atau ekspor draf Excel/PDF ringkas.'
      : 'PDF AHSP tidak memuat tanda DRAF yang jelas, jadi jalur berisiko diblokir. Selesaikan pemeriksaan sebelum mengekspor PDF AHSP.')
  }

  const level: ExportLevel = blockers.length ? 'blocked' : problems.length ? 'draft-confirm' : 'clean'
  return {kind, known, level, blockers, problems, canDraft, itemCount, usedAhspCount: used}
}

export function exportSnapshot(p: any, c: any, path?: string | null): ExportSnapshot {
  const totalRaw = Number(c?.total)
  const total = Number.isFinite(totalRaw) ? Math.round(totalRaw * 100) / 100 : 0
  const revisionRaw = Number(p?.revision)
  return {
    name: typeof p?.name === 'string' ? p.name : '',
    code: typeof p?.code === 'string' ? p.code : '',
    revision: Number.isFinite(revisionRaw) ? revisionRaw : 0,
    total,
    itemCount: Array.isArray(p?.items) ? p.items.length : 0,
    problemCount: asList(c?.issues).length + asList(p?.warnings).length,
    path: typeof path === 'string' ? path : '',
  }
}

export type RevitLaunchAction = 'blank-then-quick' | 'open-quick' | 'none'

/**
 * Bolehkah completion sebuah call() menghapus path tersimpan ('path')?
 * Hanya bila nilai localStorage sama persis dengan saat call dimulai.
 * Mencegah race: completion async lama (mis. startup load(null) ->
 * blank-then-quick) menghapus preset path yang ditetapkan sesudah call
 * dimulai (harness reload / fuelur lain) — preset itu milik incarnation baru.
 */
export function bolehBersihkanPathTersimpan(pathSaatCall: unknown, pathKini: unknown): boolean {
  const norm = (v: unknown): string => (typeof v === 'string' ? v : '')
  return norm(pathSaatCall) === norm(pathKini)
}

export function revitLaunchAction(input: {session?: unknown; path?: unknown; code?: unknown; firstLoad?: boolean} | null | undefined): RevitLaunchAction {
  if (!input?.firstLoad) return 'none'
  if (typeof input.session !== 'string' || !input.session) return 'none'
  if (!input.path && input.code === 'DEMO-01') return 'blank-then-quick'
  return 'open-quick'
}

export interface DirtyDocumentLike {
  querySelector?: (selector: string) => unknown
}

export function hasDirtyEditor(doc?: DirtyDocumentLike | null): boolean {
  const target = doc ?? (typeof document !== 'undefined' ? (document as DirtyDocumentLike) : null)
  try {
    return !!target?.querySelector?.('[data-tr-dirty="true"]')
  } catch {
    return false
  }
}

export interface PrintConfirmState {
  snapshot: ExportSnapshot
  pages: string[]
  a3: boolean
}

export function printChanged(confirm: PrintConfirmState | null | undefined, current: PrintConfirmState | null | undefined): boolean {
  if (!confirm || !current) return true
  if (confirm.a3 !== current.a3) return true
  if (confirm.pages.join('|') !== current.pages.join('|')) return true
  return snapshotChanged(confirm.snapshot, current.snapshot)
}

export function snapshotChanged(a: ExportSnapshot | null | undefined, b: ExportSnapshot | null | undefined): boolean {
  if (!a || !b) return true
  return a.name !== b.name || a.code !== b.code || a.revision !== b.revision ||
    a.total !== b.total || a.itemCount !== b.itemCount || a.problemCount !== b.problemCount || a.path !== b.path
}
