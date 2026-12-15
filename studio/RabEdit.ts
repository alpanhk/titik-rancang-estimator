// RabEdit.ts — lapisan transaksi murni mode utama RAB (Kontrak13 §4.2).
// Tanpa React/invoke dan tanpa menghitung total/harga baru: setiap transaksi
// mengembalikan objek proyek BARU gaya Editor ({...p, approved:false, items})
// dengan item tak berubah direferensikan ulang; SHELL memanggil save(next)
// lama dan backend menghitung c sesudahnya. Urungkan batch = satu push history.
import type { RabProject, RabTransaction } from './RabTypes'
import { parseAngka, parseRupiah, formatRupiah } from './money'
import { WBS_SEP, NO_GROUP, isInBranch } from './WbsModel'
import { rabWbsAdaJalurSerupa, rabWbsDaftarkanJalur, rabWbsKanonisasiJalur, rabWbsKanonisDariPeta, rabWbsPetaKanonis } from './RabWbs'

export interface RabTxResult { ok: boolean; errors: string[]; summary: string; next: RabProject | null }
export interface RabPreview { ok: boolean; errors: string[]; affected: { itemKey: string; label: string; before: string; after: string }[]; deltaTampil: number | null }
export interface RabHistory { push(p: RabProject): void; undo(): RabProject | null; redo(): RabProject | null; canUndo: boolean; canRedo: boolean; clear(): void }
export type RabFieldEdit = 'code' | 'group' | 'name' | 'unit' | 'location' | 'analysis' | 'price' | 'detail' | 'volume'

const MAKS_BATCH = 5000
let penghitungId = 0

const teks = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim())
const kunciKode = (v: unknown): string => teks(v).toLowerCase()
// Satuan: banding pola Editor unit() (trim, lower, ²→2, ³→3); simpan pola Editor submit (trim saja,
// ²/³ dipertahankan apa adanya seperti data lama — pencocokan AHSP tetap lewat normUnit).
const normUnit = (v: unknown): string => String(v ?? '').trim().toLowerCase().replace(/²/g, '2').replace(/³/g, '3')
const simpanUnit = (v: unknown): string => String(v ?? '').trim()
const labelGrup = (path: string): string => path || '(Tanpa kelompok)'
const ringkasItem = (item: any): string => `${teks(item?.code) || '(tanpa kode)'} — ${teks(item?.name) || '(tanpa uraian)'}`
const fmtVol = (n: unknown): string => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('id-ID', { maximumFractionDigits: 5 }) : '—')
const jumlahDetails = (item: any): number => (Array.isArray(item?.details) ? item.details.reduce((s: number, d: any) => s + (typeof d?.qty === 'number' && Number.isFinite(d.qty) ? d.qty : 0), 0) : 0)

function gagal(errors: string[], summary = 'Transaksi ditolak, data tidak berubah.'): RabTxResult {
  return { ok: false, errors, summary, next: null }
}
function sukses(next: RabProject, summary: string): RabTxResult {
  return { ok: true, errors: [], summary, next }
}
function proyekBaru(p: RabProject, items: any[]): RabProject {
  return { ...p, approved: false, items }
}
function proyekTanpaPerubahan(p: RabProject): RabProject {
  return { ...p, items: p.items }
}
function buatIdBaru(terpakai: Set<string>): string {
  for (let i = 0; i < 16; i++) {
    const k = (globalThis as any).crypto?.randomUUID?.()
    const id = typeof k === 'string' && k ? k : `rab-${Date.now().toString(36)}-${(++penghitungId).toString(36)}-${Math.random().toString(36).slice(2, 9)}`
    if (!terpakai.has(id)) return id
  }
  penghitungId++
  return `rab-${Date.now().toString(36)}-${penghitungId.toString(36)}-akhir`
}
// Kode unik pola uniqueCode WbsModel (base+A, lalu B..Z, lalu base-2, base-3, …), kunci huruf kecil pola Editor.
function unikKode(baseMentah: string, terpakai: Set<string>): string {
  const base = teks(baseMentah) || 'BARU'
  let kandidat = `${base}A`
  if (!terpakai.has(kunciKode(kandidat))) return kandidat
  for (let c = 'B'.charCodeAt(0); c <= 'Z'.charCodeAt(0); c++) {
    kandidat = `${base}${String.fromCharCode(c)}`
    if (!terpakai.has(kunciKode(kandidat))) return kandidat
  }
  let n = 2
  kandidat = `${base}-2`
  while (terpakai.has(kunciKode(kandidat))) { n++; kandidat = `${base}-${n}` }
  return kandidat
}

/** Kunci stabil item: `item.id` bila ada, else `__rab_<idx>` (kontrak RabTypes; resolver juga menerima pola lama `__boq_<idx>`). */
export function rabItemKey(item: any, idx: number): string {
  return item?.id ? String(item.id) : `__rab_${idx}`
}

/** Indeks asli item dari itemKey: id persis, lalu `__rab_<idx>`/`__boq_<idx>`, lalu kode. -1 bila tak ditemukan. */
export function rabCariIndeksByItemKey(project: RabProject, itemKey: unknown): number {
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const key = teks(itemKey)
  if (!key) return -1
  let i = items.findIndex((it) => it != null && it.id != null && String(it.id) === key)
  if (i >= 0) return i
  const m = /^__(?:rab|boq)_(\d+)$/.exec(key)
  if (m) {
    const n = Number(m[1])
    return n >= 0 && n < items.length ? n : -1
  }
  i = items.findIndex((it) => teks(it?.code) === key)
  if (i >= 0) return i
  return items.findIndex((it) => kunciKode(it?.code) === kunciKode(key))
}

// Otoritas terproteksi pola Editor protectedVolume + Kontrak13 §4.2 (readings/bars selalu terproteksi).
function alasanTerproteksi(item: any): string[] {
  const r: string[] = []
  if (!item || typeof item !== 'object') return ['Item tidak ditemukan.']
  if (Array.isArray(item.readings) && item.readings.length > 0) r.push('Volume berasal dari bacaan model (tertaut Revit). Ubah lewat Volume & pemetaan Revit, bukan dari grid RAB.')
  if (Array.isArray(item.bars) && item.bars.length > 0) r.push('Item memuat daftar potong besi (BBS). Ubah batang hanya di editor Pembesian.')
  if (item.override_qty != null) r.push('Volume memakai koreksi timpa tersimpan. Ubah sumber koreksinya; jangan ditimpa diam-diam dari sini.')
  if (Array.isArray(item.details) && item.details.some((d: any) => typeof d?.note === 'string' && d.note.includes(' = '))) r.push('Rincian memuat formula terhitung (catatan “ = ”). Volumenya tidak dapat ditimpa manual.')
  return r
}

/** Bolehkah item disunting umum? false bila terproteksi model/BBS/formula; kunci harga dilaporkan sebagai alasan (rincian manual tetap boleh). */
export function rabCanEditItem(project: RabProject, item: any): { ok: boolean; reasons: string[] } {
  if (!item || typeof item !== 'object') return { ok: false, reasons: ['Item tidak ditemukan.'] }
  const prot = alasanTerproteksi(item)
  const reasons = [...prot]
  if (project?.rates_locked) reasons.push('Harga terkunci: kode, kelompok, uraian, satuan, analisis, dan harga tidak dapat diubah; hanya rincian volume manual yang boleh diperbarui.')
  return { ok: prot.length === 0, reasons }
}

/** Izin per field untuk panel detail/grid. Terkunci (rates_locked) mengunci identitas + harga; volume/rincian manual tetap boleh. */
export function rabBolehEditField(project: RabProject, itemOrKey: any, field: RabFieldEdit): { ok: boolean; reasons: string[] } {
  let item = itemOrKey
  if (typeof itemOrKey === 'string') {
    const i = rabCariIndeksByItemKey(project, itemOrKey)
    item = i >= 0 ? project.items[i] : null
  }
  if (!item || typeof item !== 'object') return { ok: false, reasons: ['Item tidak ditemukan.'] }
  const prot = alasanTerproteksi(item)
  if (prot.length) return { ok: false, reasons: prot }
  if (field === 'detail' || field === 'volume') return { ok: true, reasons: [] }
  if (field === 'location') return { ok: true, reasons: [] }
  if (project?.rates_locked) return { ok: false, reasons: ['Harga terkunci: field ini hanya dapat diubah sesudah kunci harga dibuka. Rincian volume manual tetap boleh.'] }
  if (field === 'code' || field === 'group' || field === 'name' || field === 'unit' || field === 'analysis' || field === 'price') return { ok: true, reasons: [] }
  return { ok: false, reasons: [`Field tidak dikenal: ${String(field)}.`] }
}

function validasiJalur(raw: unknown): { path: string; error: string | null } {
  if (raw == null) return { path: '', error: null }
  if (typeof raw !== 'string') return { path: '', error: 'Kelompok harus berupa teks.' }
  const t = raw.trim()
  if (!t || t === NO_GROUP) return { path: '', error: null }
  for (const s of t.split(WBS_SEP).map((x) => x.trim())) {
    if (!s) return { path: '', error: 'Kelompok tidak valid: ada segmen kosong. Periksa pemisah “ > ” antar-segmen.' }
    if (s.includes('>') || s.includes('/') || s.includes('\n')) return { path: '', error: `Nama segmen kelompok “${s}” tidak boleh memuat tanda > atau /.` }
  }
  return { path: t.split(WBS_SEP).map((x) => x.trim()).join(WBS_SEP), error: null }
}

function parseHarga(v: unknown, konteks: string): { nilai: number; error: string | null } {
  if (typeof v === 'number') {
    return Number.isFinite(v) && v >= 0
      ? { nilai: v, error: null }
      : { nilai: 0, error: `${konteks} tidak valid: ${v}. Harga harus bilangan ≥ 0.` }
  }
  if (typeof v === 'string') {
    const n = parseRupiah(v)
    return n !== null && n >= 0
      ? { nilai: n, error: null }
      : { nilai: 0, error: `${konteks} tidak valid: “${v.trim()}”. Contoh format Indonesia: 140.000 atau 140000,50.` }
  }
  return { nilai: 0, error: `${konteks} tidak valid. Contoh: 140.000.` }
}
function parseVolume(v: unknown, konteks: string): { nilai: number; error: string | null } {
  const n = parseAngka(v as string | number)
  if (n === null) return { nilai: 0, error: `${konteks} tidak valid: “${teks(v)}”. Contoh: 1,5 atau 2 (koma desimal Indonesia).` }
  if (n < 0) return { nilai: 0, error: `${konteks} tidak boleh negatif (${n}).` }
  return { nilai: n, error: null }
}
function cariAnalisis(project: RabProject, code: string): any | null {
  const list: any[] = Array.isArray(project?.analyses) ? project.analyses : []
  return list.find((a) => teks(a?.code) === code) ?? null
}
function cekAnalisisCocok(project: RabProject, analysisCode: string, unitTersimpan: string, errors: string[]): boolean {
  if (!analysisCode) return true
  const a = cariAnalisis(project, analysisCode)
  if (!a) { errors.push(`Kode AHSP “${analysisCode}” tidak ditemukan pada pustaka analisis proyek.`); return false }
  if (normUnit(a.unit) !== normUnit(unitTersimpan)) {
    errors.push(`Satuan AHSP ${teks(a.code)} (${teks(a.unit) || 'kosong'}) tidak sama dengan satuan pekerjaan (${unitTersimpan || 'kosong'}). Pilih AHSP bersatuan sama atau kosongkan analisis untuk harga langsung.`)
    return false
  }
  return true
}

/** Usulan kode berikutnya: naikkan segmen numerik terakhir kode sesama bab bila berpola angka, else pola BARU+A…. */
export function rabKodeBerikutnya(project: RabProject, sectionPath: unknown): string {
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const terpakai = new Set(items.map((it) => kunciKode(it?.code)).filter(Boolean))
  const path = typeof sectionPath === 'string' ? validasiJalur(sectionPath).path : ''
  let terakhir: any = null
  for (const it of items) if (isInBranch(it?.group, path)) terakhir = it
  const mentah = teks(terakhir?.code)
  const m = /^(\d+(?:\.\d+)*)$/.exec(mentah)
  if (m) {
    const segs = m[1].split('.')
    let naik = Number(segs[segs.length - 1])
    for (let coba = 0; coba < terpakai.size + 2; coba++) {
      naik++
      const kandidat = [...segs.slice(0, -1), String(naik)].join('.')
      if (!terpakai.has(kunciKode(kandidat))) return kandidat
    }
  }
  return unikKode('', terpakai)
}

interface KonteksItemBaru { terpakaiKode: Set<string>; terpakaiId: Set<string>; acuan: any[]; petaKanonis: Map<string, string> }

function normalisasiRincian(rawList: any[], konteks: string, errors: string[]): { qty: number; location: string; note: string }[] {
  const out: { qty: number; location: string; note: string }[] = []
  rawList.forEach((d: any, i: number) => {
    if (!d || typeof d !== 'object' || Array.isArray(d)) { errors.push(`${konteks} ${i + 1} harus berupa objek volume/lokasi/keterangan.`); return }
    const v = parseVolume(d.qty, `${konteks} ${i + 1} volume`)
    if (v.error) { errors.push(v.error); return }
    if (d.location !== undefined && typeof d.location !== 'string') { errors.push(`${konteks} ${i + 1} lokasi harus teks.`); return }
    if (d.note !== undefined && typeof d.note !== 'string') { errors.push(`${konteks} ${i + 1} keterangan harus teks.`); return }
    out.push({ qty: v.nilai, location: typeof d.location === 'string' ? d.location.trim() : '', note: typeof d.note === 'string' ? d.note.trim() : '' })
  })
  return out
}

function normalisasiItemBaru(raw: any, sectionPath: string, ctx: KonteksItemBaru): { item: any | null; errors: string[] } {
  const errors: string[] = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { item: null, errors: ['Data pekerjaan harus berupa satu objek.'] }
  // Anti-duplikasi data BIM/BBS: tautan model tidak boleh lahir dari tambah manual/tempel.
  if (Array.isArray(raw.readings) && raw.readings.length > 0) errors.push('Pekerjaan baru tidak boleh membawa bacaan model (readings). Tautkan elemen Revit lewat Volume & pemetaan.')
  if (Array.isArray(raw.bars) && raw.bars.length > 0) errors.push('Pekerjaan baru tidak boleh membawa daftar potong besi (BBS) dari sini. Tambahkan batang lewat editor Pembesian.')
  if (raw.override_qty != null) errors.push('Pekerjaan baru tidak boleh membawa koreksi timpa (override_qty). Volume manual berasal dari rincian.')

  const sv = validasiJalur(sectionPath)
  if (sv.error) errors.push(sv.error)
  const group = rabWbsKanonisDariPeta(ctx.petaKanonis, sv.path)
  if (raw.group != null && typeof raw.group === 'string' && raw.group.trim() !== '') {
    const gv = validasiJalur(raw.group)
    if (gv.error) errors.push(gv.error)
    else if (gv.path.toLowerCase() !== group.toLowerCase()) errors.push(`Kelompok baris “${gv.path}” berbeda dari bab tujuan “${labelGrup(group)}”. Samakan bab baris dengan bab tujuan.`)
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  if (!name) errors.push('Uraian pekerjaan wajib diisi.')
  const unitRaw = typeof raw.unit === 'string' ? simpanUnit(raw.unit) : ''
  if (!unitRaw) errors.push('Satuan wajib diisi (contoh: m2, m3, kg, ls).')

  let code = typeof raw.code === 'string' ? raw.code.trim() : ''
  if (code) {
    if (ctx.terpakaiKode.has(kunciKode(code))) errors.push(`Kode “${code}” sudah dipakai pekerjaan lain. Gunakan kode WBS yang unik.`)
  } else {
    code = rabKodeBerikutnya({ items: ctx.acuan }, group)
    if (ctx.terpakaiKode.has(kunciKode(code))) code = unikKode(code, ctx.terpakaiKode)
  }

  let id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (id) {
    if (ctx.terpakaiId.has(id)) errors.push(`Identitas pekerjaan “${id}” sudah dipakai pekerjaan lain.`)
  } else id = buatIdBaru(ctx.terpakaiId)

  const location = typeof raw.location === 'string' ? raw.location.trim() : ''
  if (raw.location !== undefined && typeof raw.location !== 'string') errors.push('Lokasi pekerjaan harus teks.')
  const analysis = typeof raw.analysis === 'string' ? raw.analysis.trim() : ''
  if (raw.analysis !== undefined && typeof raw.analysis !== 'string') errors.push('Kode analisis harus teks.')

  let price = 0
  if (raw.price !== undefined) {
    const h = parseHarga(raw.price, 'Harga satuan')
    if (h.error) errors.push(h.error); else price = h.nilai
  }
  let rap = 0
  if (raw.rap !== undefined) {
    const n = parseAngka(raw.rap as string | number)
    if (n === null || n < 0) errors.push(`RAP pekerjaan tidak valid: “${teks(raw.rap)}”.`); else rap = n
  }

  let details: { qty: number; location: string; note: string }[] = []
  if (Array.isArray(raw.details) && raw.details.length > 0) {
    details = normalisasiRincian(raw.details, 'Rincian', errors)
  } else if (raw.qty !== undefined) {
    // Jalan pintas tempel/grid: satu rincian dari volume kolom; field qty tak pernah disimpan apa adanya.
    const v = parseVolume(raw.qty, 'Volume')
    if (v.error) errors.push(v.error); else details = [{ qty: v.nilai, location, note: '' }]
  } else if (Array.isArray(raw.details)) {
    details = []
  } else {
    details = [{ qty: 1, location, note: '' }]
  }

  const source = typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : 'Manual'
  const predecessor = typeof raw.predecessor === 'string' ? raw.predecessor.trim() : ''
  const rules = Array.isArray(raw.rules) ? raw.rules.map((r: any) => (r && typeof r === 'object' ? { ...r } : r)) : []

  if (errors.length) return { item: null, errors }
  const itemBaru: Record<string, any> = {
    id, name, code, group, unit: unitRaw, location, analysis, price, source,
    details, readings: [], override_qty: null, reason: '', weekly: [], predecessor, rap, rules, bars: [],
  }
  return { item: itemBaru, errors: [] }
}

function konteksDari(project: RabProject, tambahan: any[] = []): KonteksItemBaru {
  const items: any[] = project.items
  return {
    terpakaiKode: new Set(items.map((it) => kunciKode(it?.code)).filter(Boolean)),
    terpakaiId: new Set(items.map((it) => (it?.id != null ? String(it.id) : '')).filter(Boolean)),
    acuan: [...items, ...tambahan],
    petaKanonis: rabWbsPetaKanonis(items),
  }
}
function indeksSisip(items: any[], sectionPath: string): number {
  let last = -1
  items.forEach((it, i) => { if (isInBranch(it?.group, sectionPath)) last = i })
  return last >= 0 ? last + 1 : items.length
}
function skalaWeekly(item: any, qtyLama: number, qtyBaru: number): any[] | undefined {
  if (!Array.isArray(item?.weekly) || item.weekly.length === 0) return undefined
  if (!(qtyLama > 0) || !Number.isFinite(qtyBaru) || qtyBaru === qtyLama) return undefined
  return item.weekly.map((w: any) => {
    const n = typeof w === 'number' ? w : parseAngka(w as string | number)
    return n !== null && Number.isFinite(n) ? (n * qtyBaru) / qtyLama : w
  })
}
const kunciLockItem = 'Harga terkunci: pekerjaan tidak dapat ditambah, diduplikasi, atau dihapus selama kunci harga aktif (backend save menolak perubahan jumlah pekerjaan). Buka kunci harga terlebih dahulu.'
const kunciLockField = 'Harga terkunci: kode, kelompok, uraian, satuan, analisis, dan harga tidak dapat diubah. Buka kunci harga terlebih dahulu; rincian volume manual tetap boleh.'

function selesaikanItem(project: RabProject, itemKey: unknown): { idx: number; item: any | null; error: string | null } {
  const idx = rabCariIndeksByItemKey(project, itemKey)
  if (idx < 0) return { idx, item: null, error: `Pekerjaan untuk kunci “${teks(itemKey)}” tidak ditemukan pada data saat ini.` }
  const item = project.items[idx]
  if (!item || typeof item !== 'object') return { idx, item: null, error: `Pekerjaan untuk kunci “${teks(itemKey)}” tidak ditemukan pada data saat ini.` }
  return { idx, item, error: null }
}
function gantiPada(items: any[], idx: number, baru: any): any[] {
  return items.map((it, i) => (i === idx ? baru : it))
}

function terapkanAddSection(p: RabProject, tx: Extract<RabTransaction, { kind: 'add-section' }>): RabTxResult {
  const errors: string[] = []
  const pv = validasiJalur(tx.parentPath ?? '')
  if (pv.error) errors.push(pv.error)
  const segmen = teks(tx.summary) || teks(tx.code)
  if (!segmen) errors.push('Isi nama bab baru.')
  else if (segmen.includes('>') || segmen.includes('/') || segmen.includes('\n')) errors.push(`Nama bab “${segmen}” tidak boleh memuat tanda > atau /.`)
  if (errors.length) return gagal(errors)
  const parentPath = pv.error ? pv.path : rabWbsKanonisasiJalur(p, pv.path)
  const full = parentPath ? `${parentPath}${WBS_SEP}${segmen}` : segmen
  if (rabWbsAdaJalurSerupa(p.items, full)) return gagal([`Bab “${full}” sudah ada pada daftar pekerjaan.`])
  // Bab adalah bayang-bayang group pada item (.tre3 tak menyimpan entitas bab kosong); items dipertahankan persis — bab terisi saat item pertama masuk.
  return sukses(proyekBaru(p, p.items), `Bab “${full}” ditambahkan. Bab masih kosong sampai item pertama ditambahkan di bab tersebut.`)
}

function terapkanAddItem(p: RabProject, tx: Extract<RabTransaction, { kind: 'add-item' }>): RabTxResult {
  if (p.rates_locked) return gagal([kunciLockItem])
  const sv = validasiJalur(tx.sectionPath ?? '')
  if (sv.error) return gagal([sv.error])
  const ctx = konteksDari(p)
  const { item, errors } = normalisasiItemBaru(tx.item, sv.path, ctx)
  if (!item || errors.length) return gagal(errors.length ? errors : ['Data pekerjaan tidak valid.'])
  cekAnalisisPadaItemBaru(p, item, errors)
  if (errors.length) return gagal(errors)
  const at = indeksSisip(p.items, sv.path)
  const itemsBaru = [...p.items.slice(0, at), item, ...p.items.slice(at)]
  return sukses(proyekBaru(p, itemsBaru), `Item ${item.code} — ${item.name} ditambahkan ke ${labelGrup(sv.path)}.`)
}
function cekAnalisisPadaItemBaru(p: RabProject, item: any, errors: string[]): void {
  cekAnalisisCocok(p, teks(item.analysis), teks(item.unit), errors)
}

function terapkanAddBatch(p: RabProject, tx: Extract<RabTransaction, { kind: 'add-items-batch' }>): RabTxResult {
  if (p.rates_locked) return gagal([kunciLockItem])
  const sv = validasiJalur(tx.sectionPath ?? '')
  if (sv.error) return gagal([sv.error])
  if (!Array.isArray(tx.items) || tx.items.length === 0) return gagal(['Tidak ada baris pekerjaan untuk ditambahkan.'])
  if (tx.items.length > MAKS_BATCH) return gagal([`Batch terlalu besar (${tx.items.length} baris; batas ${MAKS_BATCH} per transaksi). Bagi tempelan menjadi beberapa batch.`])
  const ctx = konteksDari(p)
  const semua: any[] = []
  const errors: string[] = []
  tx.items.forEach((raw: any, i: number) => {
    ctx.acuan = [...p.items, ...semua]
    const { item, errors: errs } = normalisasiItemBaru(raw, sv.path, ctx)
    if (!item || errs.length) { errs.forEach((e) => errors.push(`Baris ${i + 1}: ${e}`)); return }
    const errs2: string[] = []
    cekAnalisisCocok(p, teks(item.analysis), teks(item.unit), errs2)
    if (errs2.length) { errs2.forEach((e) => errors.push(`Baris ${i + 1}: ${e}`)); return }
    semua.push(item)
    ctx.terpakaiKode.add(kunciKode(item.code))
    ctx.terpakaiId.add(String(item.id))
    rabWbsDaftarkanJalur(ctx.petaKanonis, String(item.group))
  })
  if (errors.length) return gagal(errors, 'Batch ditolak utuh: tidak ada baris yang diterapkan. Perbaiki baris bertanda lalu terapkan ulang.')
  const at = indeksSisip(p.items, sv.path)
  const itemsBaru = [...p.items.slice(0, at), ...semua, ...p.items.slice(at)]
  return sukses(proyekBaru(p, itemsBaru), `Sebanyak ${semua.length} item ditambahkan ke ${labelGrup(sv.path)} dalam satu transaksi (satu langkah urungkan).`)
}

function gerbangItemBolehRincian(item: any): string[] {
  return alasanTerproteksi(item)
}
function terapkanAddDetail(p: RabProject, tx: Extract<RabTransaction, { kind: 'add-detail' }>): RabTxResult {
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const prot = gerbangItemBolehRincian(s.item)
  if (prot.length) return gagal([`Rincian tidak dapat ditambahkan: ${prot.join(' ')}`])
  const errors: string[] = []
  if (!tx.detail || typeof tx.detail !== 'object') return gagal(['Data rincian tidak valid.'])
  const v = parseVolume(tx.detail.qty as unknown, 'Volume rincian')
  if (v.error) errors.push(v.error)
  if (tx.detail.location !== undefined && typeof tx.detail.location !== 'string') errors.push('Lokasi rincian harus teks.')
  if (tx.detail.note !== undefined && typeof tx.detail.note !== 'string') errors.push('Keterangan rincian harus teks.')
  if (errors.length) return gagal(errors)
  const lama: any[] = Array.isArray(s.item.details) ? s.item.details : []
  const details = [...lama, { qty: v.nilai, location: typeof tx.detail.location === 'string' ? tx.detail.location.trim() : '', note: typeof tx.detail.note === 'string' ? tx.detail.note.trim() : '' }]
  const weekly = skalaWeekly(s.item, jumlahDetails(s.item), details.reduce((a, d) => a + d.qty, 0))
  const baru = { ...s.item, details, ...(weekly ? { weekly } : {}) }
  return sukses(proyekBaru(p, gantiPada(p.items, s.idx, baru)), `Rincian ditambahkan pada ${ringkasItem(s.item)}.`)
}

function terapkanUpdateDetail(p: RabProject, tx: Extract<RabTransaction, { kind: 'update-detail' }>): RabTxResult {
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const prot = gerbangItemBolehRincian(s.item)
  if (prot.length) return gagal([`Rincian tidak dapat diubah: ${prot.join(' ')}`])
  const details: any[] = Array.isArray(s.item.details) ? s.item.details : []
  const di = tx.detailIndex
  if (!Number.isInteger(di) || di < 0 || di >= details.length) return gagal([`Indeks rincian tidak valid untuk ${ringkasItem(s.item)}.`])
  if (!tx.patch || typeof tx.patch !== 'object') return gagal(['Perubahan rincian harus berupa objek.'])
  const errors: string[] = []
  const patchNorm: { qty?: number; location?: string; note?: string } = {}
  for (const k of Object.keys(tx.patch)) {
    if (k !== 'qty' && k !== 'location' && k !== 'note') { errors.push(`Field rincian tidak dikenal: “${k}”.`); continue }
    if (k === 'qty') {
      const v = parseVolume((tx.patch as any).qty, 'Volume rincian')
      if (v.error) errors.push(v.error); else patchNorm.qty = v.nilai
    } else if (k === 'location') {
      if (typeof (tx.patch as any).location !== 'string') errors.push('Lokasi rincian harus teks.'); else patchNorm.location = (tx.patch as any).location.trim()
    } else {
      if (typeof (tx.patch as any).note !== 'string') errors.push('Keterangan rincian harus teks.'); else patchNorm.note = (tx.patch as any).note.trim()
    }
  }
  if (errors.length) return gagal(errors)
  const rincianLama = details[di] || {}
  const takBerubah =
    (patchNorm.qty === undefined || Object.is(patchNorm.qty, rincianLama.qty)) &&
    (patchNorm.location === undefined || patchNorm.location === teks(rincianLama.location)) &&
    (patchNorm.note === undefined || patchNorm.note === teks(rincianLama.note))
  if (takBerubah) return sukses(proyekTanpaPerubahan(p), `Tidak ada perubahan pada rincian ${di + 1} ${ringkasItem(s.item)}.`)
  const detailsBaru = details.map((d: any, i: number) => (i === di ? { ...d, ...patchNorm } : d))
  const weekly = skalaWeekly(s.item, jumlahDetails(s.item), detailsBaru.reduce((a: number, d: any) => a + (typeof d?.qty === 'number' && Number.isFinite(d.qty) ? d.qty : 0), 0))
  const baru = { ...s.item, details: detailsBaru, ...(weekly ? { weekly } : {}) }
  return sukses(proyekBaru(p, gantiPada(p.items, s.idx, baru)), `Rincian ${di + 1} pada ${ringkasItem(s.item)} diperbarui.`)
}

function terapkanDeleteDetail(p: RabProject, tx: Extract<RabTransaction, { kind: 'delete-detail' }>): RabTxResult {
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const prot = gerbangItemBolehRincian(s.item)
  if (prot.length) return gagal([`Rincian tidak dapat dihapus: ${prot.join(' ')}`])
  const details: any[] = Array.isArray(s.item.details) ? s.item.details : []
  const di = tx.detailIndex
  if (!Number.isInteger(di) || di < 0 || di >= details.length) return gagal([`Indeks rincian tidak valid untuk ${ringkasItem(s.item)}.`])
  if (details.length <= 1) return gagal(['Rincian terakhir pada pekerjaan tidak dapat dihapus (ikuti editor lama). Ubah isi rincian itu bila volume perlu dikoreksi.'])
  const detailsBaru = details.filter((_: any, i: number) => i !== di)
  const weekly = skalaWeekly(s.item, jumlahDetails(s.item), detailsBaru.reduce((a: number, d: any) => a + (typeof d?.qty === 'number' && Number.isFinite(d.qty) ? d.qty : 0), 0))
  const baru = { ...s.item, details: detailsBaru, ...(weekly ? { weekly } : {}) }
  return sukses(proyekBaru(p, gantiPada(p.items, s.idx, baru)), `Rincian ${di + 1} pada ${ringkasItem(s.item)} dihapus.`)
}

const FIELD_TEKS_ITEM = ['code', 'group', 'name', 'unit', 'location', 'analysis']
const FIELD_DITOLAK_PATCH: Record<string, string> = {
  qty: 'Volume tidak dapat ditimpa langsung dari isian item. Ubah volume lewat rincian pada panel Rincian (volume pekerjaan adalah jumlah rincian manualnya).',
  amount: 'Jumlah rupiah adalah hasil hitung backend dari volume × harga; tidak dapat ditulis dari panel ini.',
  readings: 'Bacaan model tidak dapat diubah dari transaksi ini; gunakan Volume & pemetaan Revit.',
  bars: 'Daftar potong besi (BBS) tidak dapat diubah dari transaksi ini; gunakan editor Pembesian.',
  override_qty: 'Koreksi timpa volume tidak dapat ditulis dari transaksi ini; ubah sumber koreksinya.',
}
function terapkanUpdateItem(p: RabProject, tx: Extract<RabTransaction, { kind: 'update-item' }>): RabTxResult {
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const prot = alasanTerproteksi(s.item)
  if (prot.length) return gagal([`Pekerjaan terproteksi tidak dapat disunting umum: ${prot.join(' ')}`])
  if (!tx.patch || typeof tx.patch !== 'object' || Array.isArray(tx.patch)) return gagal(['Perubahan pekerjaan harus berupa objek.'])
  const kunciPatch = Object.keys(tx.patch)
  if (kunciPatch.length === 0) return sukses(proyekTanpaPerubahan(p), `Tidak ada perubahan pada ${ringkasItem(s.item)}.`)
  const errors: string[] = []
  const candidate: Record<string, any> = { ...s.item }
  const tersentuh: string[] = []
  for (const k of kunciPatch) {
    if (k === 'price') {
      if (p.rates_locked) { errors.push(kunciLockField); continue }
      const h = parseHarga((tx.patch as any).price, 'Harga satuan')
      if (h.error) errors.push(h.error); else { candidate.price = h.nilai; tersentuh.push('price') }
      continue
    }
    if (FIELD_TEKS_ITEM.includes(k)) {
      const nilai = (tx.patch as any)[k]
      if (typeof nilai !== 'string') { errors.push(`Field “${k}” harus teks.`); continue }
      if (p.rates_locked && k !== 'location') { errors.push(kunciLockField); continue }
      tersentuh.push(k)
      if (k === 'name') candidate.name = nilai.trim()
      else if (k === 'group') {
        const gv = validasiJalur(nilai)
        if (gv.error) errors.push(gv.error); else candidate.group = rabWbsKanonisasiJalur(p, gv.path, s.idx)
      } else if (k === 'unit') candidate.unit = simpanUnit(nilai)
      else if (k === 'location') candidate.location = nilai.trim()
      else if (k === 'analysis') candidate.analysis = nilai.trim()
      else if (k === 'code') candidate.code = nilai.trim()
      continue
    }
    if (FIELD_DITOLAK_PATCH[k]) { errors.push(FIELD_DITOLAK_PATCH[k]); continue }
    if (k === 'id') { errors.push('Identitas pekerjaan (id) tidak dapat diubah.'); continue }
    errors.push(`Field “${k}” tidak dapat diubah lewat transaksi pekerjaan ini.`)
  }
  if (!errors.length && tersentuh.includes('name') && !teks(candidate.name)) errors.push('Uraian pekerjaan wajib diisi.')
  if (!errors.length && tersentuh.includes('unit') && !teks(candidate.unit)) errors.push('Satuan wajib diisi (contoh: m2, m3, kg, ls).')
  if (!errors.length && tersentuh.includes('code')) {
    if (!teks(candidate.code)) errors.push('Kode pekerjaan wajib diisi.')
    else if (kunciKode(candidate.code) !== kunciKode(s.item.code)) {
      const tabrakan = p.items.some((it: any, i: number) => i !== s.idx && kunciKode(it?.code) === kunciKode(candidate.code))
      if (tabrakan) errors.push(`Kode “${candidate.code}” sudah dipakai pekerjaan lain. Gunakan kode WBS yang unik.`)
    }
  }
  if (!errors.length && (tersentuh.includes('unit') || tersentuh.includes('analysis'))) {
    cekAnalisisCocok(p, teks(candidate.analysis), teks(candidate.unit), errors)
  }
  if (errors.length) return gagal(errors)
  const berubah = tersentuh.filter((k) => !Object.is(candidate[k], s.item[k]))
  if (berubah.length === 0) return sukses(proyekTanpaPerubahan(p), `Tidak ada perubahan pada ${ringkasItem(s.item)}.`)
  const kodeBerubah = tersentuh.includes('code') && kunciKode(candidate.code) !== kunciKode(s.item.code)
  const summary = kodeBerubah
    ? `Kode ${teks(s.item.code) || '(tanpa kode)'} diubah menjadi ${candidate.code} pada ${ringkasItem(candidate)}. Teks pendahulu item lain tidak ikut diubah.`
    : `${ringkasItem(candidate)} diperbarui.`
  return sukses(proyekBaru(p, gantiPada(p.items, s.idx, candidate)), summary)
}

function terapkanSetAnalysis(p: RabProject, tx: Extract<RabTransaction, { kind: 'set-analysis' }>): RabTxResult {
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const prot = alasanTerproteksi(s.item)
  if (prot.length) return gagal([`Analisis tidak dapat diganti pada pekerjaan terproteksi: ${prot.join(' ')}`])
  if (p.rates_locked) return gagal(['Harga terkunci: analisis tidak dapat diganti. Buka kunci harga terlebih dahulu.'])
  const code = teks(tx.analysisCode)
  const errors: string[] = []
  cekAnalisisCocok(p, code, teks(s.item.unit), errors)
  if (errors.length) return gagal(errors)
  if (code === teks(s.item.analysis)) return sukses(proyekTanpaPerubahan(p), `Analisis pada ${ringkasItem(s.item)} tidak berubah.`)
  const baru = { ...s.item, analysis: code }
  return sukses(proyekBaru(p, gantiPada(p.items, s.idx, baru)), code ? `${ringkasItem(s.item)} kini memakai AHSP ${code}.` : `${ringkasItem(s.item)} kini memakai harga langsung.`)
}

function terapkanDuplicateItem(p: RabProject, tx: Extract<RabTransaction, { kind: 'duplicate-item' }>): RabTxResult {
  if (p.rates_locked) return gagal([kunciLockItem])
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const ctx = konteksDari(p)
  const codeBaru = unikKode(teks(s.item.code), ctx.terpakaiKode)
  const idBaru = buatIdBaru(ctx.terpakaiId)
  const srcKode = teks(s.item.code)
  const salinan: Record<string, any> = {
    ...s.item,
    id: idBaru,
    code: codeBaru,
    details: Array.isArray(s.item.details) ? s.item.details.map((d: any) => ({ ...d })) : s.item.details,
    readings: [],
    bars: [],
    override_qty: null,
    reason: '',
    weekly: [],
    predecessor: '',
    rules: Array.isArray(s.item.rules) ? s.item.rules.map((r: any) => (r && typeof r === 'object' ? { ...r } : r)) : s.item.rules,
    source: s.item.source ? `${s.item.source} · Duplikat ${srcKode}`.trim() : `Duplikat ${srcKode}`,
  }
  const itemsBaru = [...p.items.slice(0, s.idx + 1), salinan, ...p.items.slice(s.idx + 1)]
  return sukses(proyekBaru(p, itemsBaru), `Duplikat ${codeBaru} — ${teks(s.item.name) || '(tanpa uraian)'} disisipkan setelah ${srcKode || '(tanpa kode)'}. Bacaan model, daftar potong, koreksi timpa, jadwal mingguan, dan pendahulu tidak disalin.`)
}

function terapkanDeleteItem(p: RabProject, tx: Extract<RabTransaction, { kind: 'delete-item' }>): RabTxResult {
  if (p.rates_locked) return gagal([kunciLockItem])
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const itemsBaru = p.items.filter((_: any, i: number) => i !== s.idx)
  return sukses(proyekBaru(p, itemsBaru), `${ringkasItem(s.item)} dihapus.`)
}

function terapkanDisplaceItem(p: RabProject, tx: Extract<RabTransaction, { kind: 'displace-item' }>): RabTxResult {
  if (tx.dir !== -1 && tx.dir !== 1) return gagal(['Arah perpindahan harus -1 (ke atas) atau 1 (ke bawah).'])
  const s = selesaikanItem(p, tx.itemKey)
  if (!s.item) return gagal([s.error as string])
  const j = s.idx + tx.dir
  if (j < 0 || j >= p.items.length) return gagal([tx.dir < 0 ? 'Pekerjaan ini sudah berada paling atas pada daftarnya.' : 'Pekerjaan ini sudah berada paling bawah pada daftarnya.'])
  const grupIni = String(s.item.group ?? '')
  const grupTujuan = String(p.items[j]?.group ?? '')
  if (grupIni !== grupTujuan) return gagal([`Pekerjaan berada di batas kelompok ${labelGrup(grupIni)}; urutan antar-kelompok tidak digeser dari sini. Pindahkan di dalam kelompoknya.`])
  const itemsBaru = [...p.items]
  const tmp = itemsBaru[s.idx]
  itemsBaru[s.idx] = itemsBaru[j]
  itemsBaru[j] = tmp
  return sukses(proyekBaru(p, itemsBaru), `${ringkasItem(s.item)} dipindah ${tx.dir < 0 ? 'ke atas' : 'ke bawah'} dalam kelompok ${labelGrup(grupIni)}.`)
}

function terapkanTransaksi(p: RabProject, tx: RabTransaction): RabTxResult {
  if (!p || typeof p !== 'object' || Array.isArray(p) || !Array.isArray((p as any).items)) {
    return gagal(['Proyek tidak valid: daftar pekerjaan (items) tidak ditemukan.'])
  }
  if (!tx || typeof tx !== 'object' || Array.isArray(tx)) return gagal(['Transaksi tidak valid.'])
  switch ((tx as any).kind) {
    case 'add-section': return terapkanAddSection(p, tx as Extract<RabTransaction, { kind: 'add-section' }>)
    case 'add-item': return terapkanAddItem(p, tx as Extract<RabTransaction, { kind: 'add-item' }>)
    case 'add-items-batch': return terapkanAddBatch(p, tx as Extract<RabTransaction, { kind: 'add-items-batch' }>)
    case 'add-detail': return terapkanAddDetail(p, tx as Extract<RabTransaction, { kind: 'add-detail' }>)
    case 'update-detail': return terapkanUpdateDetail(p, tx as Extract<RabTransaction, { kind: 'update-detail' }>)
    case 'delete-detail': return terapkanDeleteDetail(p, tx as Extract<RabTransaction, { kind: 'delete-detail' }>)
    case 'update-item': return terapkanUpdateItem(p, tx as Extract<RabTransaction, { kind: 'update-item' }>)
    case 'set-analysis': return terapkanSetAnalysis(p, tx as Extract<RabTransaction, { kind: 'set-analysis' }>)
    case 'duplicate-item': return terapkanDuplicateItem(p, tx as Extract<RabTransaction, { kind: 'duplicate-item' }>)
    case 'delete-item': return terapkanDeleteItem(p, tx as Extract<RabTransaction, { kind: 'delete-item' }>)
    case 'displace-item': return terapkanDisplaceItem(p, tx as Extract<RabTransaction, { kind: 'displace-item' }>)
    default: return gagal([`Jenis transaksi tidak dikenal: “${teks((tx as any).kind)}”.`])
  }
}

/** Terapkan satu transaksi secara immutable. Gagal = next null dan proyek masukan tidak disentuh sama sekali. */
export function applyRabTransaction(project: RabProject, tx: RabTransaction): RabTxResult {
  try {
    return terapkanTransaksi(project, tx)
  } catch (e: any) {
    return gagal([`Transaksi gagal dijalankan: ${e?.message ?? String(e)}`])
  }
}

// Pratinjau hanya memakai rows tampil (c.items lama) sebagai acuan; tidak pernah menulis total baru ke data.
function estimasiJumlah(itemSesudah: any, rowAcuan: any): number | null {
  if (!itemSesudah || typeof itemSesudah !== 'object') return null
  if (Array.isArray(itemSesudah.readings) && itemSesudah.readings.length > 0) return null
  if (Array.isArray(itemSesudah.bars) && itemSesudah.bars.length > 0) return null
  const qty = jumlahDetails(itemSesudah)
  let hsp: number | null = null
  if (teks(itemSesudah.analysis)) hsp = rowAcuan && typeof rowAcuan.hsp === 'number' && Number.isFinite(rowAcuan.hsp) ? rowAcuan.hsp : null
  else hsp = typeof itemSesudah.price === 'number' && Number.isFinite(itemSesudah.price) ? itemSesudah.price : null
  return hsp === null ? null : qty * hsp
}
const ringkasDetail = (d: any): string => (d ? `rincian vol ${fmtVol(d.qty)} · ${teks(d.location) || '—'} · ${teks(d.note) || '—'}` : '—')
function ringkasTampil(item: any, row: any): string {
  const dasar = ringkasItem(item)
  return row && typeof row.amount === 'number' && Number.isFinite(row.amount) ? `${dasar} · ${formatRupiah(row.amount)}` : dasar
}

/** Pratinjau dampak satu transaksi terhadap item terpengaruh; deltaTampil = estimasi dari rows lama (null bila tak dapat dinilai jujur). */
export function previewRabTransaction(project: RabProject, rows: any[], tx: RabTransaction): RabPreview {
  const hasil = applyRabTransaction(project, tx)
  if (!hasil.ok || !hasil.next) return { ok: false, errors: hasil.errors, affected: [], deltaTampil: null }
  const lama: any[] = Array.isArray(project?.items) ? project.items : []
  const baru: any[] = hasil.next.items
  const daftarRows: any[] = Array.isArray(rows) ? rows : []
  const affected: RabPreview['affected'] = []
  let delta = 0
  let deltaTakDiketahui = false
  const jumlahBaris = (idxLama: number | null, itemSesudah: any | null, hargaBaruTakDiketahui: boolean): void => {
    if (idxLama === null) {
      const est = itemSesudah ? estimasiJumlah(itemSesudah, undefined) : null
      if (hargaBaruTakDiketahui || est === null) deltaTakDiketahui = true
      else delta += est
      return
    }
    const row = daftarRows[idxLama]
    const sebelum = row && typeof row.amount === 'number' && Number.isFinite(row.amount) ? row.amount : null
    if (sebelum === null) { deltaTakDiketahui = true; return }
    if (itemSesudah === null) { delta -= sebelum; return }
    if (hargaBaruTakDiketahui) { deltaTakDiketahui = true; return }
    const est = estimasiJumlah(itemSesudah, row)
    if (est === null) deltaTakDiketahui = true
    else delta += est - sebelum
  }
  if (baru === lama) return { ok: true, errors: [], affected: [], deltaTampil: 0 }
  const kind = (tx as any)?.kind
  if (kind === 'update-item' || kind === 'set-analysis' || kind === 'update-detail' || kind === 'add-detail' || kind === 'delete-detail') {
    const idx = rabCariIndeksByItemKey(project, (tx as any).itemKey)
    const sebelum = lama[idx]
    const sesudah = baru[idx]
    if (sebelum && sesudah) {
      const label = ringkasItem(sesudah)
      let bTxt = ringkasTampil(sebelum, daftarRows[idx])
      let aTxt = ringkasTampil(sesudah, undefined)
      if (kind === 'update-detail' || kind === 'delete-detail') {
        const di = (tx as any).detailIndex
        bTxt = `${bTxt} · ${ringkasDetail(Array.isArray(sebelum.details) ? sebelum.details[di] : undefined)}`
        aTxt = kind === 'delete-detail' ? `${aTxt} · (rincian dihapus)` : `${aTxt} · ${ringkasDetail(Array.isArray(sesudah.details) ? sesudah.details[di] : undefined)}`
      } else if (kind === 'add-detail') {
        bTxt = `${bTxt} · (sebelum rincian ini)`
        const dBaru = Array.isArray(sesudah.details) ? sesudah.details[sesudah.details.length - 1] : undefined
        aTxt = `${aTxt} · ${ringkasDetail(dBaru)}`
      }
      affected.push({ itemKey: rabItemKey(sesudah, idx), label, before: bTxt, after: aTxt })
      const hargaTakDiketahui = kind === 'set-analysis'
        ? Boolean(teks(sesudah.analysis))
        : kind === 'update-item' && Boolean((tx as any).patch && 'analysis' in (tx as any).patch && teks(sesudah.analysis))
      jumlahBaris(idx, sesudah, hargaTakDiketahui)
    }
  } else if (kind === 'delete-item') {
    const idx = rabCariIndeksByItemKey(project, (tx as any).itemKey)
    const sebelum = lama[idx]
    if (sebelum) {
      affected.push({ itemKey: rabItemKey(sebelum, idx), label: ringkasItem(sebelum), before: ringkasTampil(sebelum, daftarRows[idx]), after: '(dihapus)' })
      jumlahBaris(idx, null, false)
    }
  } else if (kind === 'displace-item') {
    const idx = rabCariIndeksByItemKey(project, (tx as any).itemKey)
    const item = lama[idx]
    if (item) {
      const j = baru.indexOf(item)
      affected.push({ itemKey: rabItemKey(item, idx), label: ringkasItem(item), before: `posisi ${idx + 1}`, after: `posisi ${(j >= 0 ? j : idx) + 1}` })
    }
  } else if (kind === 'add-item' || kind === 'add-items-batch' || kind === 'duplicate-item') {
    const refLama = new Set(lama)
    baru.forEach((it: any, i: number) => {
      if (refLama.has(it)) return
      affected.push({ itemKey: rabItemKey(it, i), label: ringkasItem(it), before: '—', after: ringkasTampil(it, undefined) })
      jumlahBaris(null, it, Boolean(teks(it?.analysis)))
    })
  } else {
    return { ok: true, errors: [], affected: [], deltaTampil: 0 }
  }
  return { ok: true, errors: [], affected, deltaTampil: deltaTakDiketahui ? null : Math.round(delta * 100) / 100 }
}

/**
 * History snapshot (maks 20 default, referensi objek immutable — tanpa salin dalam,
 * kecuali penyegaran revision di bawah).
 * Pakai: push(proyekMuatan) sekali sesudah load berhasil, lalu push(next) setiap
 * save berhasil. undo()/redo() mengembalikan snapshot untuk di-save ulang SHELL;
 * satu transaksi/batch = satu push; push sesudah undo memotong cabang redo.
 *
 * Revision berkas (engine.rs save mensyaratkan p.revision == id versi maksimum):
 * snapshot riwayat adalah objek pra-save sehingga revision-nya basi satu langkah
 * atau lebih. History melacak revision berkas berjalan dari push (push pertama =
 * baseline muatan; push berikutnya = snapshot pra-save -> berkas +1) dan
 * undo()/redo() mengembalikan salinan snapshot dengan revision disegarkan ke
 * revision berkas tersebut (clone dangkal hanya bila revision basi).
 * Save urung yang gagal lalu dikompensasi pemanggil (undo/redo balik) dapat
 * menggeser taksiran +1 per kegagalan — muat ulang proyek menyembuhkannya.
 * Proyek tanpa field revision numerik dikembalikan apa adanya (referensi sama).
 */
export function createRabHistory(cap = 20): RabHistory {
  const batas = Number.isFinite(cap) && cap > 0 ? Math.max(1, Math.floor(cap)) : 20
  let jejak: RabProject[] = []
  let posisi = -1
  let revBerkas: number | null = null
  let dasar = false
  const segarkan = (target: any): any => {
    if (!target || typeof target !== 'object' || revBerkas === null || typeof target.revision !== 'number' || !Number.isFinite(target.revision)) return target
    const hasil = target.revision === revBerkas ? target : { ...target, revision: revBerkas }
    revBerkas++
    return hasil
  }
  return {
    push(p: RabProject): void {
      if (!p || typeof p !== 'object') return
      if (jejak[posisi] === p) return
      jejak = jejak.slice(0, posisi + 1)
      jejak.push(p)
      if (jejak.length > batas) jejak = jejak.slice(jejak.length - batas)
      posisi = jejak.length - 1
      const rev = typeof (p as any).revision === 'number' && Number.isFinite((p as any).revision) ? (p as any).revision : null
      if (rev !== null) {
        if (!dasar) { revBerkas = rev; dasar = true }
        else revBerkas = rev + 1
      }
    },
    undo(): RabProject | null {
      if (posisi <= 0) return null
      posisi--
      return segarkan(jejak[posisi]) ?? null
    },
    redo(): RabProject | null {
      if (posisi >= jejak.length - 1) return null
      posisi++
      return segarkan(jejak[posisi]) ?? null
    },
    get canUndo(): boolean { return posisi > 0 },
    get canRedo(): boolean { return posisi < jejak.length - 1 },
    clear(): void { jejak = []; posisi = -1; revBerkas = null; dasar = false },
  }
}
