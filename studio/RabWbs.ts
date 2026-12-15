// RabWbs.ts — helper murni hierarki bab/subbab/item (lot WbsData13).
// Skema .tre3 tidak berubah: hierarki hanya `item.group` (jalur segmen nama
// berpisah " > ", pola WbsModel). Nomor romawi/titik-nomor adalah caption
// tampilan terpisah dari posisi pohon buildWbsTree — tidak pernah disimpan.
// API diterbitkan di H\WbsData13.md; tanpa React/invoke dan tanpa menulis ulang group lama.
import type { RabProject } from './RabTypes'
import { WBS_SEP, NO_GROUP, splitGroup, isInBranch, buildWbsTree, flattenNodes } from './WbsModel'
import type { WbsNode } from './WbsModel'

const itemsDari = (project: RabProject): any[] => (Array.isArray(project?.items) ? project.items : [])
const labelGrup = (path: string): string => (path ? path : '(Tanpa kelompok)')

/** Segmen jalur ternormalisasi (trim per segmen); ''/null/NO_GROUP → []. */
export function rabWbsSegments(path?: string | null): string[] {
  if (path === NO_GROUP) return []
  return splitGroup(path ?? '')
}

/** Validasi satu segmen nama bab: trim, tak kosong, tanpa tanda > atau /. */
export function rabWbsValidasiSegmen(segment: unknown): { ok: boolean; segment: string; error: string | null } {
  if (typeof segment !== 'string') return { ok: false, segment: '', error: 'Nama bab harus berupa teks.' }
  const s = segment.trim()
  if (!s) return { ok: false, segment: '', error: 'Isi nama bab baru.' }
  if (s.includes('>') || s.includes('/') || s.includes('\n')) return { ok: false, segment: s, error: `Nama bab “${s}” tidak boleh memuat tanda > atau /.` }
  return { ok: true, segment: s, error: null }
}

/** Validasi & normalisasi jalur penuh; '' sah (= tanpa kelompok). */
export function rabWbsValidasiJalur(path: unknown): { ok: boolean; path: string; error: string | null } {
  if (path == null) return { ok: true, path: '', error: null }
  if (typeof path !== 'string') return { ok: false, path: '', error: 'Kelompok harus berupa teks.' }
  const t = path.trim()
  if (!t || t === NO_GROUP) return { ok: true, path: '', error: null }
  const segs = t.split(WBS_SEP).map((x) => x.trim())
  for (const s of segs) {
    if (!s) return { ok: false, path: '', error: 'Kelompok tidak valid: ada segmen kosong. Periksa pemisah “ > ” antar-segmen.' }
    if (s.includes('>') || s.includes('/') || s.includes('\n')) return { ok: false, path: '', error: `Nama segmen kelompok “${s}” tidak boleh memuat tanda > atau /.` }
  }
  return { ok: true, path: segs.join(WBS_SEP), error: null }
}

/** Gabung induk + segmen menjadi jalur ternormalisasi (prasyarat: segmen/jalur valid). */
export function rabWbsGabung(parentPath: string, segment: string): string {
  const induk = rabWbsSegments(parentPath).join(WBS_SEP)
  const seg = String(segment ?? '').trim()
  return induk ? `${induk}${WBS_SEP}${seg}` : seg
}

/** Jalur induk ('' bila kedalaman ≤ 1). */
export function rabWbsInduk(path?: string | null): string {
  const segs = rabWbsSegments(path)
  return segs.length > 1 ? segs.slice(0, -1).join(WBS_SEP) : ''
}

/** Segmen terakhir jalur ('' bila kosong). */
export function rabWbsSegmenTerakhir(path?: string | null): string {
  const segs = rabWbsSegments(path)
  return segs.length ? segs[segs.length - 1] : ''
}

/** Kedalaman jalur: 0 = akar/tanpa kelompok, 1 = bab level pertama, dst. */
export function rabWbsKedalaman(path?: string | null): number {
  return rabWbsSegments(path).length
}

/** Apakah group berada di dalam cabang branchPath (termasuk dirinya)? Pola isInBranch WbsModel. */
export function rabWbsDiDalam(group: string | undefined | null, branchPath: string): boolean {
  return isInBranch(group, branchPath)
}

const ROMAWI: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
/** Angka 1–3999 ke Romawi besar; di luar rentang → desimal; < 1 → ''. */
export function rabWbsKeRomawi(n: number): string {
  const v = Math.floor(n)
  if (!Number.isFinite(v) || v < 1) return ''
  if (v > 3999) return String(v)
  let sisa = v
  let hasil = ''
  for (const [nilai, lambang] of ROMAWI) {
    while (sisa >= nilai) { hasil += lambang; sisa -= nilai }
  }
  return hasil
}

/** Format caption murni dari indeks saudara 0-berbasis per level: ([3,1,0]) → "IV.2.1". */
export function rabWbsCaption(path: string, indeks: number[]): string {
  if (!path || !indeks.length) return ''
  return indeks.map((v, i) => (i === 0 ? rabWbsKeRomawi(v + 1) : String(v + 1))).join('.')
}

/** Peta path → caption mengikuti urutan anak simpul apa adanya. NO_GROUP → ''. */
export function rabWbsPetaCaption(nodes: WbsNode[]): Map<string, string> {
  const peta = new Map<string, string>()
  const jalan = (daftar: WbsNode[], captionInduk: string | null): void => {
    let nomor = 0
    for (const node of daftar) {
      if (node.path === NO_GROUP) {
        peta.set(node.path, '')
        jalan(node.children, null)
        continue
      }
      nomor++
      const caption = captionInduk === null ? rabWbsKeRomawi(nomor) : `${captionInduk}.${nomor}`
      peta.set(node.path, caption)
      jalan(node.children, caption)
    }
  }
  jalan(Array.isArray(nodes) ? nodes : [], null)
  return peta
}

/**
 * Caption satu jalur dari pohon proyek saat ini ('' bila jalur tak ada/NO_GROUP).
 * Path masukan dinormalisasi segmennya; caption final mengikuti posisi pohon.
 */
export function rabWbsCaptionPath(project: RabProject, amounts: number[] | undefined | null, path: string): string {
  if (!path || path === NO_GROUP) return ''
  const items = itemsDari(project)
  const ternormal = rabWbsSegments(path).join(WBS_SEP)
  if (!ternormal) return ''
  return rabWbsPetaCaption(buildWbsTree(items, amounts ?? items.map(() => 0))).get(ternormal) ?? ''
}

/** Nomor anak berikutnya di bawah induk (untuk hint dialog); null bila induk tak ditemukan di pohon. */
export function rabWbsNomorAnakBerikutnya(nodes: WbsNode[], parentPath: string): { indeks: number; caption: string } | null {
  const daftar = Array.isArray(nodes) ? nodes : []
  if (!parentPath || parentPath === NO_GROUP) {
    const indeks = daftar.filter((n) => n.path !== NO_GROUP).length + 1
    return { indeks, caption: rabWbsKeRomawi(indeks) }
  }
  const node = flattenNodes(daftar).find((n) => n.path === parentPath)
  if (!node) return null
  const indeks = node.children.length + 1
  const captionInduk = rabWbsPetaCaption(daftar).get(parentPath) ?? ''
  return { indeks, caption: captionInduk ? `${captionInduk}.${indeks}` : String(indeks) }
}

/** Jalur anak langsung yang hidup di pohon proyek ('' → level-1 apa adanya, termasuk NO_GROUP bila ada). */
export function rabWbsJalurAnak(project: RabProject, parentPath: string): string[] {
  const items = itemsDari(project)
  const tree = buildWbsTree(items, items.map(() => 0))
  if (!parentPath) return tree.map((n) => n.path)
  const node = flattenNodes(tree).find((n) => n.path === parentPath)
  return node ? node.children.map((n) => n.path) : []
}

const samaCI = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()
function prefiksSamaCI(segsItem: string[], prefiks: string[]): boolean {
  if (segsItem.length < prefiks.length) return false
  return prefiks.every((s, i) => samaCI(segsItem[i], s))
}

/** True bila item mana pun berada di cabang path (sama persis per segmen, huruf-kecil diabaikan). */
export function rabWbsAdaJalurSerupa(items: any[], path: string): boolean {
  const segs = rabWbsSegments(path)
  if (!segs.length) return false
  return (Array.isArray(items) ? items : []).some((it) => prefiksSamaCI(rabWbsSegments(it?.group), segs))
}

/** True bila nama segmen sudah dipakai saudara kandung di bawah parentPath (trim + huruf-kecil). */
export function rabWbsSegmenSudahAda(project: RabProject, parentPath: string, segment: string): boolean {
  const induk = rabWbsSegments(parentPath)
  const target = String(segment ?? '').trim().toLowerCase()
  if (!target) return false
  return itemsDari(project).some((it) => {
    const segs = rabWbsSegments(it?.group)
    return segs.length > induk.length && prefiksSamaCI(segs, induk) && segs[induk.length].trim().toLowerCase() === target
  })
}

/** Usulan nama segmen bebas di bawah induk: base, lalu "base 2", "base 3", … (base tak valid → pola "Bab baru"). */
export function rabWbsUsulanSegmen(project: RabProject, parentPath: string, base: string): string {
  const v = rabWbsValidasiSegmen(base)
  const awal = v.ok ? v.segment : 'Bab baru'
  if (!rabWbsSegmenSudahAda(project, parentPath, awal)) return awal
  let n = 2
  while (rabWbsSegmenSudahAda(project, parentPath, `${awal} ${n}`)) n++
  return `${awal} ${n}`
}

/** Siapkan jalur bab baru: validasi induk+segmen dan cek duplikat saudara. Belum membuat transaksi apa pun. */
export function rabWbsBuatJalurBab(project: RabProject, parentPath: string, summary: unknown): { path: string; segment: string; error: string | null } {
  const pv = rabWbsValidasiJalur(parentPath ?? '')
  if (!pv.ok) return { path: '', segment: '', error: pv.error }
  const sv = rabWbsValidasiSegmen(summary)
  if (!sv.ok) return { path: '', segment: sv.segment, error: sv.error }
  if (rabWbsSegmenSudahAda(project, pv.path, sv.segment)) {
    return { path: '', segment: sv.segment, error: `Bab “${sv.segment}” sudah ada di bawah ${labelGrup(pv.path)}. Pilih nama lain.` }
  }
  return { path: rabWbsGabung(pv.path, sv.segment), segment: sv.segment, error: null }
}

/** Daftarkan semua prefiks jalur ke peta kanonis (kapitalisasi pertama yang terlihat menang). */
export function rabWbsDaftarkanJalur(peta: Map<string, string>, path: string): void {
  const pref: string[] = []
  for (const s of rabWbsSegments(path)) {
    pref.push(s)
    const p = pref.join(WBS_SEP)
    const k = p.toLowerCase()
    if (!peta.has(k)) peta.set(k, p)
  }
}

/** Peta jalur huruf-kecil → jalur berkasus asli, dari semua prefiks group item. */
export function rabWbsPetaKanonis(items: any[]): Map<string, string> {
  const peta = new Map<string, string>()
  for (const it of Array.isArray(items) ? items : []) rabWbsDaftarkanJalur(peta, String(it?.group ?? ''))
  return peta
}

/** Samakan kapitalisasi tiap segmen dengan peta kanonis; segmen tak dikenal dipertahankan. */
export function rabWbsKanonisDariPeta(peta: Map<string, string>, path: string): string {
  const segs = rabWbsSegments(path)
  if (!segs.length) return ''
  const pref: string[] = []
  const hasil: string[] = []
  for (const s of segs) {
    pref.push(s)
    const ketemu = peta.get(pref.join(WBS_SEP).toLowerCase())
    if (ketemu) {
      const ks = rabWbsSegments(ketemu)
      const asli = ks[ks.length - 1]
      hasil.push(asli)
      pref[pref.length - 1] = asli
    } else hasil.push(s)
  }
  return hasil.join(WBS_SEP)
}

/** Kanonisasi jalur terhadap cabang hidup proyek (abaikanIdx untuk mengecualikan satu item, mis. saat memindah group-nya). */
export function rabWbsKanonisasiJalur(project: RabProject, path: string, abaikanIdx = -1): string {
  const items = itemsDari(project).filter((_: any, i: number) => i !== abaikanIdx)
  return rabWbsKanonisDariPeta(rabWbsPetaKanonis(items), path)
}

/** Σ amount item di dalam cabang — tiap item dihitung sekali; '' = total semua item. */
export function rabWbsSubtotalCabang(items: any[], amounts: number[] | undefined | null, branchPath: string): number {
  let total = 0
  ;(Array.isArray(items) ? items : []).forEach((it, i) => {
    if (!isInBranch(it?.group, branchPath)) return
    const a = amounts?.[i]
    total += typeof a === 'number' && Number.isFinite(a) ? a : 0
  })
  return total
}

/** Total semua amount (sekali hitung; dasar total akar). */
export function rabWbsTotal(amounts: number[] | undefined | null): number {
  return (Array.isArray(amounts) ? amounts : []).reduce((s, a) => s + (typeof a === 'number' && Number.isFinite(a) ? a : 0), 0)
}

/** Jumlah item di dalam cabang. */
export function rabWbsJumlahItem(items: any[], branchPath: string): number {
  return (Array.isArray(items) ? items : []).filter((it) => isInBranch(it?.group, branchPath)).length
}
