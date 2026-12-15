// S/RabTypes.ts — hanya tipe. Proyek/computed adalah model nyata App (any) apa adanya.
export type RabProject = any
export type RabComputedRow = { qty?: number; hsp?: number; amount?: number; sources?: any[]; [k: string]: any }
export type RabSelectionOrigin = 'grid' | 'model' | 'audit' | 'detail' | 'route'
export interface RabSelection {
  itemKey: string            // item.id bila ada, else `__rab_<idx>` (pola BoqRab keyOf / QsAudit qsItemKey)
  itemIndex: number          // indeks asli pada project.items (-1 bila belum ada pilihan)
  sectionPath: string        // project.items[itemIndex].group || ''
  detailIndex: number        // indeks pada details[] item terpilih, -1 bila baris item itu sendiri
  elementId: string          // identitas kanonis elemen model terpilih, '' bila tidak ada
  origin: RabSelectionOrigin
}
export interface RabDirtyInfo { dirty: boolean; label: string } // hanya tampilan footer; kebenaran simpan tetap save() lama
export type RabMode = 'utama' | 'lama'
export interface RabUiState { mode: RabMode; showAudit: boolean; showCakupan: boolean; detailTab: string; splitRight: number }
export type RabTransaction =
  | { kind: 'add-section'; parentPath: string; code: string; summary: string }
  | { kind: 'add-item'; sectionPath: string; item: Record<string, any> }
  | { kind: 'add-items-batch'; sectionPath: string; items: Record<string, any>[] }
  | { kind: 'add-detail'; itemKey: string; detail: { qty: number; location: string; note: string } }
  | { kind: 'update-detail'; itemKey: string; detailIndex: number; patch: { qty?: number; location?: string; note?: string } }
  | { kind: 'delete-detail'; itemKey: string; detailIndex: number }
  | { kind: 'update-item'; itemKey: string; patch: Record<string, any> }
  | { kind: 'set-analysis'; itemKey: string; analysisCode: string }
  | { kind: 'duplicate-item'; itemKey: string }
  | { kind: 'delete-item'; itemKey: string }
  | { kind: 'displace-item'; itemKey: string; dir: -1 | 1 }
export interface RabActions {
  onSelect: (sel: RabSelection) => void
  onTransact: (tx: RabTransaction) => void            // SHELL: RabEdit.apply -> save(next); gagal -> pesan footer, tanpa save
  onNavigateItem: (itemKey: string) => void           // audit/model: bersihkan saringan, ke halaman item, pilih, buka leluhur
  onOpenLegacy: (page: number, route?: Record<string, any>) => void  // go()/advanced() lama apa adanya
  onOpenInput: (kind: 'ahsp' | 'paste') => void       // SHELL membuka RabInput yang dirender SHELL
}
export const RAB_STORAGE_KEY = 'rab13-ui-v1'
export const RAB_EMPTY_SELECTION: RabSelection = { itemKey: '', itemIndex: -1, sectionPath: '', detailIndex: -1, elementId: '', origin: 'grid' }
/** Kebijakan sumber model eksternal (ShellJoin13): sorot/pratinjau hanya dari snapshot RVT eksternal yang cocok. */
export interface RabExternalModelPolicy {
  /** true: hanya aktifkan bila RabSync.safeToActivate (model+stamp cocok); false: perilaku lama (fallback readings proyek). */
  requireExternalSnapshot: boolean
}
/** Kabar pilih bab dari GRID ke SHELL (Compose13, opsional pada RabGridProps pemilik GRID). */
export interface RabGridPickProps {
  /** group: jalur path asli penuh bab terpilih; '' = akar/total; null = item yang dipilih. */
  onPickGroup?: (group: string | null) => void
}
/** Keadaan grup terpilih untuk DETAIL (Compose13, opsional pada RabDetailProps pemilik DETAIL). */
export interface RabDetailGroupProps {
  /** Jalur path asli penuh bab terpilih; '' = akar/total RAB; null = mode item. */
  pickedGroup?: string | null
  /** Data hitung keseluruhan backend (c dari App/Pages) diteruskan utuh — DETAIL tidak menghitung ulang total. */
  projectTotals?: any
}
