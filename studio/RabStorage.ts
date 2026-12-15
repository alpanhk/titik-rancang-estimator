import { RAB_STORAGE_KEY, type RabUiState } from './RabTypes'

// Preferensi UI mode utama R13 (bukan data proyek): mode, panel, tab detail, splitter kanan.
const DEFAULT_UI: RabUiState = { mode: 'utama', showAudit: false, showCakupan: false, detailTab: 'data', splitRight: 39 }

export function rabLoadUiState(): RabUiState {
  try {
    const mentah = localStorage.getItem(RAB_STORAGE_KEY)
    if (!mentah) return { ...DEFAULT_UI }
    const p: any = JSON.parse(mentah)
    if (!p || typeof p !== 'object') return { ...DEFAULT_UI }
    const split = Number(p.splitRight)
    return {
      mode: p.mode === 'lama' ? 'lama' : 'utama',
      showAudit: p.showAudit === true,
      showCakupan: p.showCakupan === true,
      detailTab: typeof p.detailTab === 'string' && p.detailTab ? p.detailTab : 'data',
      splitRight: Number.isFinite(split) ? Math.min(55, Math.max(25, split)) : 39,
    }
  } catch {
    return { ...DEFAULT_UI }
  }
}

export function rabSaveUiState(s: RabUiState): void {
  try {
    localStorage.setItem(RAB_STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Penyimpanan tidak tersedia (mode privat dsb.) — mode utama tetap berlaku sesi ini.
  }
}
