import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import ModelTree from './ModelTree'
import RabViewer, { type RabPan } from './RabViewer'
import { jumlahElemenUnik, teks, type ModelRowLike } from './ModelRows'
import {
  rabItemKeyOf,
  rabResolveTokenForProject,
  rabTokenOfItem,
  type RabResolution,
} from './RabSync'
import {
  rabExternalStampChanged,
  rabHighlightExternal,
  rabLoadExternalModel,
  rabLoadRevitSelection,
  rabResolveExternalToken,
  type RabRvtResult,
} from './RabRvt'
import { formatSelisihRupiah, parseAngka } from './money'
import type { RabComputedRow, RabProject, RabSelection } from './RabTypes'
import './RabModel.css'

// RabModel (MODEL, Kontrak13 §4.5 + koreksi RVT 14 Des 2026) — pohon + viewer
// kanan 39% pada mode utama. SUMBER VIEWER SATU-SATUNYA: payload snapshot
// eksternal Revit yang dimuat & divalidasi RabRvt (model/path/stamp/stale
// fail-closed). Readings pada .tre3 TIDAK PERNAH dipakai untuk pohon/viewer
// (termasuk edges lama) — hanya untuk tautan token→item RabSync dan angka
// numerik pratinjau revisi. Tanpa snapshot cocok: pohon/viewer kosong +
// status jujur + langkah mengambil model Revit; RAB tetap berfungsi.
// Komponen ini tidak memanggil save/invoke tulis selain sorot Revit lewat
// adapter (rabHighlightExternal) dan tidak pernah mengklaim "live".

export interface RabModelProps {
  project: RabProject
  rows: RabComputedRow[]
  selection: RabSelection
  modelId: string
  focusRef: { token: string; seq: number } | null
  session: string | null
  onSelect: (sel: RabSelection) => void
  onNavigateItem: (itemKey: string) => void
  onPreviewRevision: (req: { elementId: string; field: string; value: number }) => void
}

const fmtQty = (n: unknown): string =>
  typeof n === 'number' && Number.isFinite(n)
    ? n.toLocaleString('id-ID', { maximumFractionDigits: 4 })
    : '—'

const dimsOf = (r: any): number[] | null => {
  const d = r?.dimensions
  if (!Array.isArray(d) || !d.length) return null
  const angka = d.map((v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN))
  return angka.every((v: number) => Number.isFinite(v)) ? angka : null
}

/** Hasil kali dimensi positif — replika baca-saja Reading::calculated engine. */
const hasilDimensi = (dims: readonly number[]): number =>
  dims.filter((v) => v > 0).reduce((a, v) => a * v, 1)

/** Nilai ukur efektif satu reading — replika baca-saja Reading::value engine. */
const nilaiReading = (r: any): number => {
  const dims = dimsOf(r)
  if (Number(r?.choice) === 2 && dims) return hasilDimensi(dims)
  return typeof r?.qty === 'number' && Number.isFinite(r.qty) ? r.qty : 0
}

interface Sorot {
  canonical: string
  plain: string
}

export interface RabPreviewBaris {
  itemIndex: number
  itemKey: string
  code: string
  name: string
  readingIndex: number
  method: string
  unit: string
  dimensiLama: number[] | null
  nilaiLama: number
  nilaiBaru: number
}

export interface RabPreviewItem {
  itemIndex: number
  itemKey: string
  code: string
  name: string
  qtyLama: number | null
  qtyBaru: number | null
  deltaQty: number | null
  deltaBiaya: number | null
  koreksiMenimpa: boolean
}

export interface RabPreviewRevisi {
  layak: boolean
  alasan: string
  baris: RabPreviewBaris[]
  perItem: RabPreviewItem[]
  totalDeltaBiaya: number | null
}

/**
 * Pratinjau revisi dimensi ANGKA ESTIMASI (murni, tanpa mutasi, tanpa grafis):
 * dimensi reading elemen diganti pada indeks terpilih dan hasil kali dimensi
 * positif menjadi nilai ukur reading tersebut (engine: choice "Dimensi").
 * Item dengan override_qty (koreksi) tidak berubah — delta nol beralasan. Porsi
 * manual/details tidak pernah masuk hitungan. Biaya memakai hsp dari rows hitung
 * apa adanya; keputusan resmi tetap previewRabTransaction SHELL/EDIT.
 */
export function hitungPratinjauRevisi(args: {
  project: RabProject
  rows: RabComputedRow[]
  matches: { itemIndex: number; readingIndex: number }[]
  fieldIndex: number
  value: number
}): RabPreviewRevisi {
  const { project, rows, matches, fieldIndex, value } = args
  const items: any[] = Array.isArray(project?.items) ? project.items : []
  const baris: RabPreviewBaris[] = []
  const perItemMap = new Map<number, RabPreviewItem & { lamaUkuran: number; baruUkuran: number }>()
  let totalDeltaBiaya: number | null = 0

  for (const m of matches) {
    const item = items[m.itemIndex]
    const reading = item?.readings?.[m.readingIndex]
    if (!item || !reading) continue
    const dims = dimsOf(reading)
    const sumber: any = rows?.[m.itemIndex]?.sources?.[m.readingIndex]
    const nilaiLama =
      sumber && typeof sumber.value === 'number' && Number.isFinite(sumber.value)
        ? sumber.value
        : nilaiReading(reading)
    let nilaiBaru = nilaiLama
    if (dims && fieldIndex >= 0 && fieldIndex < dims.length) {
      const dimsBaru = dims.slice()
      dimsBaru[fieldIndex] = value
      nilaiBaru = hasilDimensi(dimsBaru)
    }
    baris.push({
      itemIndex: m.itemIndex,
      itemKey: rabItemKeyOf(item, m.itemIndex),
      code: String(item.code || '—'),
      name: String(item.name || ''),
      readingIndex: m.readingIndex,
      method: teks(reading.method),
      unit: teks(reading.unit),
      dimensiLama: dims,
      nilaiLama,
      nilaiBaru,
    })
    let agg = perItemMap.get(m.itemIndex)
    if (!agg) {
      const rowQty = rows?.[m.itemIndex]?.qty
      agg = {
        itemIndex: m.itemIndex,
        itemKey: rabItemKeyOf(item, m.itemIndex),
        code: String(item.code || '—'),
        name: String(item.name || ''),
        qtyLama: typeof rowQty === 'number' && Number.isFinite(rowQty) ? rowQty : null,
        qtyBaru: null,
        deltaQty: null,
        deltaBiaya: null,
        koreksiMenimpa: item?.override_qty != null,
        lamaUkuran: 0,
        baruUkuran: 0,
      }
      perItemMap.set(m.itemIndex, agg)
    }
    agg.lamaUkuran += nilaiLama
    agg.baruUkuran += nilaiBaru
  }

  const perItem: RabPreviewItem[] = [...perItemMap.values()].map((agg) => {
    const qtyBaru =
      agg.qtyLama === null
        ? null
        : agg.koreksiMenimpa
          ? agg.qtyLama
          : agg.qtyLama - agg.lamaUkuran + agg.baruUkuran
    const deltaQty = qtyBaru === null || agg.qtyLama === null ? null : qtyBaru - agg.qtyLama
    const hsp = rows?.[agg.itemIndex]?.hsp
    const deltaBiaya =
      deltaQty !== null && typeof hsp === 'number' && Number.isFinite(hsp)
        ? deltaQty * hsp
        : null
    if (deltaBiaya === null) totalDeltaBiaya = null
    else if (totalDeltaBiaya !== null) totalDeltaBiaya += deltaBiaya
    return {
      itemIndex: agg.itemIndex,
      itemKey: agg.itemKey,
      code: agg.code,
      name: agg.name,
      qtyLama: agg.qtyLama,
      qtyBaru,
      deltaQty,
      deltaBiaya,
      koreksiMenimpa: agg.koreksiMenimpa,
    }
  })

  const layak = baris.some((b) => b.dimensiLama && fieldIndex >= 0 && fieldIndex < b.dimensiLama.length)
  return {
    layak,
    alasan: layak
      ? ''
      : 'Bacaan tertaut elemen ini tidak menyimpan dimensi yang dapat direvisi pada indeks terpilih.',
    baris,
    perItem,
    totalDeltaBiaya,
  }
}

type FilterSimpul = { dim: string; value: string } | null

const labelDim = (dim: string): string =>
  dim === 'level' ? 'Level' : dim === 'category' ? 'Kategori' : dim === 'type' ? 'Tipe' : dim

const cocokFilter = (r: any, filter: NonNullable<FilterSimpul>): boolean => {
  const mentah =
    filter.dim === 'level'
      ? teks(r?.level)
      : filter.dim === 'category'
        ? teks(r?.category)
        : teks(r?.type ?? r?.type_name)
  const ternormalisasi = mentah.startsWith('Tanpa ') ? '' : mentah
  return ternormalisasi === filter.value
}

export default function RabModel(props: RabModelProps) {
  const { project, rows, selection, modelId, focusRef, session, onSelect, onPreviewRevision } = props
  const items: any[] = Array.isArray(project?.items) ? project.items : []

  const [isolasi, setIsolasi] = useState(false)
  const [filterSimpul, setFilterSimpul] = useState<FilterSimpul>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<RabPan>({ x: 0, y: 0 })
  const [resetKey, setResetKey] = useState(0)
  const [rvt, setRvt] = useState<RabRvtResult | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [tickMuat, setTickMuat] = useState(0)
  const [sorotLokal, setSorotLokal] = useState<(Sorot & { signature: string }) | null>(null)
  const signatureRef = useRef('')
  const [pesanState, setPesanState] = useState<{ text: string; signature: string }>({ text: '', signature: '' })
  const setPesan = (text: string) => setPesanState({ text, signature: signatureRef.current })
  const [sorotRevitSibuk, setSorotRevitSibuk] = useState(false)
  const [pilihanRevitSibuk, setPilihanRevitSibuk] = useState(false)
  const [revTerbuka, setRevTerbuka] = useState(false)
  const [revIndeks, setRevIndeks] = useState(2)
  const [revTeks, setRevTeks] = useState('')

  const projectRef = useRef(project)
  projectRef.current = project
  const seqMuatRef = useRef(0)
  const hasilSebelumnyaRef = useRef<RabRvtResult | null>(null)
  const seqFokusDipakai = useRef(-1)
  const tombolRevisiRef = useRef<HTMLButtonElement | null>(null)
  const inputRevisiRef = useRef<HTMLInputElement | null>(null)

  const modelProyek = teks(project?.model)
  const pathProyek = teks(project?.model_path)
  const lastSyncProyek = teks(project?.last_sync)

  // --- Muat snapshot RVT eksternal lewat adapter (fail-closed). Kunci muat hanya
  // dari sesi/model/path/last_sync proyek — bukan setiap ganti objek proyek.
  const muatEksternal = useCallback(async () => {
    const seq = ++seqMuatRef.current
    setMemuat(true)
    setRvt(null) // kosongkan viewer selama (ulang)muat: tidak ada tampilan model basi/lintas file
    let hasil: RabRvtResult
    try {
      hasil = await rabLoadExternalModel({
        project: projectRef.current,
        modelId,
        session,
        invoke,
      })
    } catch (e) {
      hasil = {
        ok: false,
        status: 'load-failed',
        label: 'Snapshot eksternal tidak dapat dimuat',
        detail: 'Loader model eksternal gagal: ' + String(e) + ' RAB tetap tersedia tanpa viewer.',
        sourceLabel: '',
        rows: [],
        stats: null,
        via: 'snapshot',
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
        reloadHint: 'Klik Muat ulang model untuk mencoba lagi.',
        revitSteps: [],
      } as RabRvtResult
    }
    if (seq !== seqMuatRef.current) return // hasil async usang: buang, jangan tampilkan model lain
    const sebelumnya = hasilSebelumnyaRef.current
    hasilSebelumnyaRef.current = hasil
    setRvt(hasil)
    setMemuat(false)
    if (!hasil.ok) {
      setSorotLokal(null)
      setIsolasi(false)
      return
    }
    if (sebelumnya?.ok && rabExternalStampChanged(sebelumnya, hasil)) {
      setSorotLokal(null)
      setIsolasi(false)
      setFilterSimpul(null)
      setPesan(
        `Stamp snapshot berubah (${sebelumnya.stamp || '—'} → ${hasil.stamp || '—'}) — sorot dan isolasi lama dibatalkan agar tidak menunjuk ukur usang. Pilih objeknya kembali pada pohon/viewer kini.`,
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, modelId, modelProyek, pathProyek, lastSyncProyek, tickMuat])

  useEffect(() => {
    void muatEksternal()
  }, [muatEksternal])

  const eksternalSiap = !!rvt?.ok && rvt.rows.length > 0
  const baseRows: readonly ModelRowLike[] = eksternalSiap ? (rvt.rows as unknown as ModelRowLike[]) : []
  const sumberLabel = rvt?.sourceLabel || ''
  const statusRvt = rvt ? rvt.status : memuat ? 'memuat' : 'belum-dimuat'

  const signatureSeleksi = `${selection?.itemKey || ''}|${selection?.itemIndex ?? -1}|${selection?.elementId || ''}`
  signatureRef.current = signatureSeleksi

  // Sorot HANYA diturunkan dari baris eksternal yang termuat.
  const turunanSorot = useMemo<Sorot | null>(() => {
    if (!eksternalSiap) return null
    const dariToken = (token: string): Sorot | null => {
      const res = rabResolveExternalToken(rvt.rows, token)
      if (res.status !== 'found' || !res.canonical) return null
      return { canonical: res.canonical, plain: res.plain || token.split(/[|\0]/).pop() || token }
    }
    const token = teks(selection?.elementId)
    if (token) {
      const hasil = dariToken(token)
      if (hasil) return hasil
    }
    const idx = selection?.itemIndex
    if (typeof idx === 'number' && idx >= 0 && items[idx]) {
      const tok = rabTokenOfItem(project, rabItemKeyOf(items[idx], idx))
      if (tok) return dariToken(tok)
    }
    return null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eksternalSiap, rvt?.stamp, project, selection?.elementId, selection?.itemIndex, selection?.itemKey])

  const sorot: Sorot | null =
    sorotLokal && sorotLokal.signature === signatureSeleksi && eksternalSiap
      ? { canonical: sorotLokal.canonical, plain: sorotLokal.plain }
      : turunanSorot

  // --- Sorot dari rute (focusRef): konsumsi sekali per seq setelah snapshot cocok siap.
  useEffect(() => {
    const token = teks(focusRef?.token)
    const seq = typeof focusRef?.seq === 'number' ? focusRef.seq : 0
    if (!token || !eksternalSiap) return
    if (seqFokusDipakai.current === seq) return
    seqFokusDipakai.current = seq
    const res = rabResolveExternalToken(rvt.rows, token)
    if (res.status === 'found' && res.canonical) {
      setSorotLokal({
        canonical: res.canonical,
        plain: res.plain || token.split(/[|\0]/).pop() || token,
        signature: signatureRef.current,
      })
      setPesan(`Sorot dari rute: elemen ${token} disorot pada pohon dan viewer (snapshot eksternal cocok).`)
    } else {
      setPesan(res.message + ' Sorot tidak diubah dan tidak ada objek lain yang dipilih diam-diam.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRef?.token, focusRef?.seq, eksternalSiap, rvt?.stamp, project])

  const resolusiSorot: RabResolution | null = useMemo(() => {
    if (!sorot) return null
    try {
      return rabResolveTokenForProject(project, sorot.canonical, {
        modelId: modelId || undefined,
        allowPlainFallback: true,
      })
    } catch {
      return null
    }
  }, [project, sorot?.canonical, modelId])

  const kodeLabel = (idx: number): string => {
    const it = items[idx]
    return it ? `${it.code || '—'} — ${it.name || ''}` : ''
  }

  const teksStatusBawaan = (): string => {
    if (memuat || !rvt) return 'Memuat model eksternal dari Revit…'
    if (!rvt.ok) return `${rvt.label}. Pohon dan viewer kosong — RAB dan angka ukur tetap tersedia tanpa viewer.`
    if (!baseRows.length) return 'Snapshot eksternal cocok terverifikasi, tetapi tidak ada baris objek untuk ditampilkan.'
    if (!sorot) {
      const idx = selection?.itemIndex
      const tokItem =
        typeof idx === 'number' && idx >= 0 && items[idx]
          ? rabTokenOfItem(project, rabItemKeyOf(items[idx], idx))
          : ''
      if (tokItem) {
        return `Baris terpilih tertaut ke elemen pada readings proyek, tetapi elemen itu tidak ditemukan unik pada snapshot eksternal yang cocok — sorot ditolak. Geometri dari .tre3 tidak dipakai.`
      }
      return 'Pilih objek pada pohon/viewer, atau baris tertaut pada grid dengan elemen yang sama di snapshot eksternal, untuk menyorot di sini.'
    }
    if (resolusiSorot?.status === 'found' && resolusiSorot.itemIndexes.length) {
      const daftar = resolusiSorot.itemIndexes.map(kodeLabel).filter(Boolean).join('; ')
      return `Elemen ${sorot.plain || sorot.canonical} tertaut ke ${resolusiSorot.itemIndexes.length} pekerjaan${daftar ? ` (${daftar})` : ''} — sorot mengikuti baris terpilih.`
    }
    if (resolusiSorot?.status === 'ambiguous') {
      return `Token ${sorot.canonical} ambigu (${resolusiSorot.canonicalTokens.length} identitas objek) — tidak ada item yang diaktifkan otomatis; periksa UID/link pada objek.`
    }
    const aktif = selection?.itemIndex != null && selection.itemIndex >= 0 ? items[selection.itemIndex] : undefined
    return `Objek ${sorot.plain || sorot.canonical} tidak memiliki baris RAB khusus — baris aktif tetap${aktif ? ` ${aktif.code || '—'}` : ''}, tidak diganti diam-diam.`
  }

  const pilihObjek = useCallback(
    (idRaw: string) => {
      const raw = teks(idRaw)
      if (!raw || !eksternalSiap) return
      const res = rabResolveExternalToken(rvt.rows, raw)
      if (res.status !== 'found' || !res.canonical) {
        setPesan(res.message + ' Tidak ada objek lain yang dipilih diam-diam.')
        return
      }
      const sorotBaru: Sorot = {
        canonical: res.canonical,
        plain: res.plain || raw.split(/[|\0]/).pop() || raw,
      }
      setSorotLokal({ ...sorotBaru, signature: signatureRef.current })
      onSelect({ ...selection, elementId: sorotBaru.canonical, origin: 'model' })
      let resItem: RabResolution | null = null
      try {
        resItem = rabResolveTokenForProject(project, sorotBaru.canonical, {
          modelId: modelId || undefined,
          allowPlainFallback: true,
        })
      } catch {
        resItem = null
      }
      if (resItem?.status === 'found' && resItem.itemIndexes.length) {
        const daftar = resItem.itemIndexes
          .map((idx: number) => items[idx]?.code || rabItemKeyOf(items[idx], idx))
          .filter(Boolean)
          .join(', ')
        setPesan(
          resItem.itemIndexes.length > 1
            ? `Elemen ${sorotBaru.plain} tertaut ke ${resItem.itemIndexes.length} pekerjaan (${daftar}) — yang pertama dipilih di grid.`
            : `Elemen ${sorotBaru.plain} memilih baris ${daftar} di grid.`,
        )
      } else if (resItem?.status === 'ambiguous') {
        setPesan(`Token ${sorotBaru.canonical} ambigu — klik objek spesifik pada pohon/viewer untuk memilih identitasnya.`)
      } else {
        const aktif = selection.itemIndex >= 0 ? items[selection.itemIndex] : undefined
        setPesan(
          `Objek ${sorotBaru.plain || sorotBaru.canonical} tidak memiliki baris RAB khusus — baris aktif tetap${aktif ? ` ${aktif.code || '—'}` : ''}.`,
        )
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eksternalSiap, rvt?.stamp, project, selection, onSelect, modelId],
  )

  const viewerRows = useMemo<readonly ModelRowLike[]>(() => {
    let hasil: readonly ModelRowLike[] = baseRows
    if (filterSimpul) hasil = hasil.filter((r) => cocokFilter(r, filterSimpul))
    if (isolasi && sorot && eksternalSiap) {
      const res = rabResolveExternalToken(
        hasil as unknown as Parameters<typeof rabResolveExternalToken>[0],
        sorot.canonical,
      )
      hasil = res.status === 'found' ? (res.rows as unknown as ModelRowLike[]) : []
    }
    return hasil
  }, [baseRows, filterSimpul, isolasi, eksternalSiap, rvt?.stamp, sorot?.canonical, sorot?.plain])

  const tampilkanSemua = () => {
    setIsolasi(false)
    setFilterSimpul(null)
    setPesan('Semua objek ditampilkan kembali pada viewer.')
  }

  const aturUlangPandangan = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setResetKey((k) => k + 1)
    setPesan('Sudut, zoom, dan geser viewer dikembalikan ke awal.')
  }

  const ubahZoom = (z: number) => {
    const terbatas = Math.min(3, Math.max(0.4, z))
    setZoom(Number.isFinite(terbatas) ? terbatas : 1)
  }

  const muatUlangModel = () => {
    setTickMuat((t) => t + 1)
  }

  const sorotRevit = async () => {
    if (!eksternalSiap || !rvt) {
      setPesan('Sorot di Revit tidak tersedia: tidak ada snapshot RVT eksternal yang cocok termuat. Sorot lokal pada pohon/viewer hanya berlaku bila snapshot cocok dimuat.')
      return
    }
    if (!sorot) {
      setPesan('Pilih objek model lebih dulu, lalu sorot di Revit.')
      return
    }
    const res = rabResolveExternalToken(rvt.rows, sorot.canonical)
    const kunci = res.status === 'found' ? teks(res.rows[0]?.key) : ''
    if (!kunci) {
      setPesan(res.message || 'Objek terpilih tidak memiliki kunci baris snapshot untuk sorot Revit.')
      return
    }
    setSorotRevitSibuk(true)
    try {
      const hasilSorot = await rabHighlightExternal({
        invoke,
        project,
        meta: { file: rvt.file, modelId: rvt.modelId, stamp: rvt.stamp },
        key: kunci,
      })
      setPesan(hasilSorot.message)
    } finally {
      setSorotRevitSibuk(false)
    }
  }

  // Pilihan Revit -> Studio: baca selection.json sesi konektor (backend
  // memvalidasi sesi/model/stamp/path). Hanya diterapkan bila menunjuk tepat
  // satu identitas pada snapshot tampil — jalur pilihObjek yang sama dengan
  // klik pohon (termasuk tautan ke item di grid); selain itu pesan jujur.
  const ambilPilihanRevit = async () => {
    if (!eksternalSiap || !rvt) {
      setPesan('Pilihan Revit tidak tersedia: tidak ada snapshot RVT eksternal yang cocok termuat. Muat ulang model lebih dulu.')
      return
    }
    setPilihanRevitSibuk(true)
    try {
      const hasil = await rabLoadRevitSelection({
        invoke,
        project,
        meta: { file: rvt.file, modelId: rvt.modelId, stamp: rvt.stamp },
        rows: rvt.rows,
      })
      if (hasil.status === 'unique' && hasil.canonicals[0]) {
        pilihObjek(hasil.canonicals[0])
        setPesan(`Pilihan Revit diterapkan: ${hasil.message}`)
      } else {
        setPesan(hasil.message)
      }
    } finally {
      setPilihanRevitSibuk(false)
    }
  }

  // --- Dialog pratinjau revisi dimensi ANGKA (estimasi proyek; tanpa grafis).
  const resolusiRevisi: RabResolution | null =
    sorot && resolusiSorot && resolusiSorot.status === 'found' ? resolusiSorot : null
  const nilaiRevisi = parseAngka(revTeks)
  const pratinjauRevisi = useMemo(() => {
    if (!revTerbuka || !resolusiRevisi || nilaiRevisi === null || nilaiRevisi <= 0) return null
    return hitungPratinjauRevisi({
      project,
      rows,
      matches: resolusiRevisi.matches.map((m) => ({ itemIndex: m.itemIndex, readingIndex: m.readingIndex })),
      fieldIndex: revIndeks,
      value: nilaiRevisi,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revTerbuka, resolusiRevisi?.canonicalTokens.join('|'), revIndeks, revTeks, project, rows])

  const revisiNoop = !!(
    pratinjauRevisi &&
    pratinjauRevisi.baris.length &&
    pratinjauRevisi.baris.every((b) => b.dimensiLama && b.dimensiLama[revIndeks] === nilaiRevisi)
  )
  const ratesLocked = project?.rates_locked === true
  const revisiBolehKirim = !!(
    pratinjauRevisi &&
    pratinjauRevisi.layak &&
    !revisiNoop &&
    nilaiRevisi !== null &&
    nilaiRevisi > 0 &&
    !ratesLocked
  )

  const bukaRevisi = () => {
    if (!resolusiRevisi) return
    const cocok = resolusiRevisi.matches
      .map((m) => items[m.itemIndex]?.readings?.[m.readingIndex])
      .find((r: any) => dimsOf(r))
    const dims = cocok ? dimsOf(cocok) : null
    const idx = dims && dims.length >= 3 ? 2 : dims ? dims.length - 1 : 2
    setRevIndeks(idx)
    setRevTeks(dims ? fmtQty(dims[idx]) : '')
    setRevTerbuka(true)
  }

  useEffect(() => {
    if (revTerbuka) {
      const t = setTimeout(() => {
        inputRevisiRef.current?.focus()
        inputRevisiRef.current?.select()
      }, 30)
      return () => clearTimeout(t)
    }
  }, [revTerbuka])

  const tutupRevisi = (pesanTutup?: string) => {
    setRevTerbuka(false)
    if (pesanTutup) setPesan(pesanTutup)
    tombolRevisiRef.current?.focus()
  }

  const kirimRevisi = () => {
    if (!revisiBolehKirim || !sorot || nilaiRevisi === null) return
    onPreviewRevision({ elementId: sorot.canonical, field: `dimensi ke-${revIndeks + 1}`, value: nilaiRevisi })
    tutupRevisi(
      `Revisi dimensi ke-${revIndeks + 1} elemen ${sorot.plain} (${fmtQty(nilaiRevisi)} m) dikirim ke pratinjau resmi SHELL. MODEL tidak mengubah data — perubahan dimensi diterapkan lewat Volume & pemetaan setelah ditinjau; item manual tidak ikut berubah.`,
    )
  }

  const selectedLabel = (() => {
    const it = selection?.itemIndex != null && selection.itemIndex >= 0 ? items[selection.itemIndex] : undefined
    const bagianItem = it ? `${it.code || '—'} · ${it.name || ''}` : ''
    const bagianElemen = sorot ? `objek ${sorot.plain || sorot.canonical}` : ''
    return [bagianItem, bagianElemen].filter(Boolean).join('  ·  ') || '—'
  })()

  const sorotRevitAktif = !!eksternalSiap && !!sorot && !sorotRevitSibuk
  const alasanSorotRevit = !eksternalSiap
    ? 'Sorot di Revit butuh snapshot RVT eksternal yang cocok termuat lebih dulu (tombol Muat ulang model).'
    : !sorot
      ? 'Pilih objek model lebih dulu.'
      : sorotRevitSibuk
        ? 'Permintaan sorot sedang dikirim ke sesi konektor…'
        : 'Kirim sorot ke Revit lewat sesi konektor (snapshot eksternal, bukan bukti Revit sedang terbuka)'

  const tombolRevisiAktif = !!resolusiRevisi
  const alasanRevisi = !eksternalSiap
    ? 'Revisi dimensi butuh elemen dari snapshot RVT eksternal yang cocok termuat lebih dulu.'
    : !sorot
      ? 'Revisi dimensi butuh elemen terpilih yang tertaut bacaan berdimensi.'
      : !resolusiRevisi
        ? 'Elemen terpilih tidak tertaut ke bacaan RAB — tidak ada dimensi angka yang dapat direvisi.'
        : 'Pratinjau revisi dimensi angka elemen terpilih (tanpa mengubah data)'

  const jumlahElemen = eksternalSiap
    ? rvt.stats && rvt.stats.uniqueElements > 0
      ? rvt.stats.uniqueElements
      : jumlahElemenUnik(baseRows)
    : 0

  const kontenViewer = (() => {
    if (memuat || !rvt) {
      return (
        <div className="rabm-kosong" role="status">
          <strong>Memuat model eksternal…</strong>
          <p>Viewer hanya menampilkan snapshot RVT eksternal yang cocok (model, jalur, dan stamp terverifikasi). Geometri dari berkas proyek tidak dipakai.</p>
        </div>
      )
    }
    if (!rvt.ok) {
      return (
        <div className="rabm-kosong" role="status">
          <strong>{rvt.label}</strong>
          <p>{rvt.detail}</p>
          {rvt.sourceLabel ? <p className="rabm-sumber">{rvt.sourceLabel}</p> : null}
          {rvt.revitSteps?.length ? (
            <>
              <p className="rabm-langkahjudul">Cara mengambil model Revit yang benar:</p>
              <ol className="rabm-langkah">
                {rvt.revitSteps.map((langkah, i) => (
                  <li key={i}>{langkah}</li>
                ))}
              </ol>
            </>
          ) : null}
          <button type="button" className="rabm-btn rabm-btn-utama" data-action="reload-model" onClick={muatUlangModel} disabled={memuat}>
            Muat ulang model
          </button>
          <p className="rabm-note">RAB, angka ukur, dan perhitungan tetap berfungsi tanpa viewer. Readings pada berkas proyek dipakai hanya untuk tautan item dan angka — bukan untuk gambar.</p>
        </div>
      )
    }
    if (!viewerRows.length) {
      return (
        <div className="rabm-kosong" role="status">
          <p>
            Tidak ada baris model untuk {isolasi ? 'elemen terisolasi' : 'saringan pohon'} ini
            {sorot ? ` (${sorot.plain || sorot.canonical})` : ''}. Pohon dan seleksi baris tidak berubah.
          </p>
          <button type="button" className="rabm-btn" onClick={tampilkanSemua}>
            Tampil semua
          </button>
        </div>
      )
    }
    return (
      <RabViewer
        rows={viewerRows}
        selectedId={
          sorot && !sorot.canonical.startsWith('key:') ? sorot.canonical : sorot?.plain || ''
        }
        onSelect={pilihObjek}
        zoom={zoom}
        pan={pan}
        resetKey={resetKey}
        onPanChange={setPan}
        onZoomChange={ubahZoom}
      />
    )
  })()

  return (
    <section
      className="rabm-zone"
      id="model-zone"
      data-model-zone
      data-rvt-status={statusRvt}
      aria-label="Panel model"
    >
      <div className="rabm-head">
        <div className="rabm-title">
          <strong>Model</strong>
          <span className="rabm-modelid" title={modelId ? `Model proyek: ${modelId}` : 'Proyek belum menetapkan model'}>
            {modelId ? `model ${modelId}` : 'belum ada model proyek'}
          </span>
          {sumberLabel ? (
            <span className="rabm-sumber" title={'Sumber baris eksternal: ' + sumberLabel}>
              {sumberLabel}
            </span>
          ) : memuat ? (
            <span className="rabm-sumber">memuat snapshot eksternal…</span>
          ) : rvt && !rvt.ok ? (
            <span className="rabm-sumber">{rvt.label}</span>
          ) : null}
        </div>
        <div className="rabm-tools" role="toolbar" aria-label="Perintah tampilan model">
          <button
            type="button"
            className="rabm-btn rabm-btn-kecil"
            data-action="zoom-out"
            aria-label="Perkecil tampilan model"
            title={zoom <= 0.4 ? 'Zoom sudah minimum (40%)' : 'Perkecil tampilan model'}
            disabled={zoom <= 0.4 || !eksternalSiap}
            onClick={() => ubahZoom(zoom / 1.25)}
          >
            −
          </button>
          <button
            type="button"
            className="rabm-btn rabm-btn-kecil"
            data-action="zoom-in"
            aria-label="Perbesar tampilan model"
            title={zoom >= 3 ? 'Zoom sudah maksimum (300%)' : 'Perbesar tampilan model'}
            disabled={zoom >= 3 || !eksternalSiap}
            onClick={() => ubahZoom(zoom * 1.25)}
          >
            +
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="reset-view"
            title={eksternalSiap ? 'Kembalikan sudut, zoom, dan geser ke awal' : 'Reset pandangan aktif setelah snapshot eksternal cocok termuat'}
            disabled={!eksternalSiap}
            onClick={aturUlangPandangan}
          >
            Atur sudut
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="isolate"
            aria-pressed={isolasi}
            title={sorot ? 'Tampilkan hanya elemen terpilih pada viewer (pohon tetap penuh)' : 'Isolasi butuh elemen terpilih dari snapshot eksternal'}
            disabled={!sorot}
            onClick={() => {
              setIsolasi(true)
              setPesan(`Isolasi aktif: hanya objek ${sorot?.plain || sorot?.canonical} pada viewer.`)
            }}
          >
            Isolasi
          </button>
          <button type="button" className="rabm-btn" data-action="show-all" title="Tampilkan semua objek dan hapus saringan pohon" onClick={tampilkanSemua}>
            Tampil semua
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="reload-model"
            title="Muat ulang snapshot RVT eksternal sekarang termuat dan validasi lagi model/jalur/stamp-nya"
            disabled={memuat}
            onClick={muatUlangModel}
          >
            {memuat ? 'Memuat…' : 'Muat ulang model'}
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="highlight-revit"
            title={alasanSorotRevit}
            disabled={!sorotRevitAktif}
            onClick={sorotRevit}
          >
            {sorotRevitSibuk ? 'Menyorot…' : 'Sorot di Revit'}
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="selection-revit"
            title={
              eksternalSiap
                ? 'Baca elemen terpilih saat ini di Revit lewat sesi konektor; hanya diterapkan bila satu identitas unik pada snapshot tampil (model/stamp harus sama)'
                : 'Butuh snapshot RVT eksternal yang cocok termuat lebih dulu (tombol Muat ulang model)'
            }
            disabled={!eksternalSiap || pilihanRevitSibuk}
            onClick={ambilPilihanRevit}
          >
            {pilihanRevitSibuk ? 'Membaca pilihan…' : 'Pilihan Revit'}
          </button>
          <button
            type="button"
            className="rabm-btn"
            data-action="revision"
            title={alasanRevisi}
            disabled={!tombolRevisiAktif}
            ref={tombolRevisiRef}
            onClick={bukaRevisi}
          >
            Revisi dimensi
          </button>
        </div>
      </div>

      <p className="rabm-terpilih" title={selectedLabel}>
        <span className="rabm-terpilih-label">{selectedLabel}</span>
        <span className="rabm-jumlah">
          {eksternalSiap
            ? `${fmtQty(jumlahElemen)} elemen unik · ${fmtQty(rvt.stats?.rows ?? baseRows.length)} baris eksternal`
            : ''}
        </span>
      </p>
      <p className="rabm-status" role="status" aria-live="polite">
        {pesanState.signature === signatureSeleksi && pesanState.text ? pesanState.text : teksStatusBawaan()}
      </p>

      {eksternalSiap && rvt.stampVsProject === 'different' && (
        <p className="rabm-peringatan" role="status">
          Stamp snapshot ({rvt.stamp}) berbeda dari sinkron terakhir proyek ({lastSyncProyek || 'tidak diketahui'}) —
          angka RAB belum tentu memakai pengukuran ini sampai disinkronkan lewat Volume &amp; pemetaan.
        </p>
      )}
      {eksternalSiap && rvt.warnings.length > 0 && (
        <p className="rabm-peringatan" role="status">
          Peringatan backend: {rvt.warnings.join(' ')}
        </p>
      )}

      {(filterSimpul || isolasi) && (
        <div className="rabm-chips" aria-label="Saringan viewer aktif">
          {filterSimpul && (
            <span className="rabm-chip">
              Saringan pohon: {labelDim(filterSimpul.dim)} = {filterSimpul.value || '(tanpa nilai)'}{' '}
              <button
                type="button"
                className="rabm-chip-x"
                aria-label="Hapus saringan pohon"
                onClick={() => {
                  setFilterSimpul(null)
                  setPesan('Saringan pohon dihapus — viewer menampilkan semua objek sesuai isolasi.')
                }}
              >
                ×
              </button>
            </span>
          )}
          {isolasi && <span className="rabm-chip">Isolasi elemen terpilih — bukan kelompok penuh</span>}
        </div>
      )}

      <div className="rabm-body">
        <div className="rabm-treepane" data-model-tree>
          <div className="rabm-panehead">
            <strong>Pohon model</strong>
            <span>klik objek → baris RAB · klik level/kategori → saring viewer</span>
          </div>
          {eksternalSiap ? (
            <ModelTree
              rows={baseRows}
              selectedId={sorot?.plain || ''}
              onSelect={pilihObjek}
              onFilterNode={(dim, value) => {
                setFilterSimpul({ dim, value })
                setPesan(`Viewer disaring ke ${labelDim(dim)} = ${value || '(tanpa nilai)'} dari pohon — bukan isolasi elemen. Tampil semua untuk mengembalikan.`)
              }}
            />
          ) : (
            <p className="rabm-kosong-kecil" role="status">
              {memuat
                ? 'Pohon model kosong selagi snapshot eksternal dimuat dan divalidasi.'
                : 'Pohon model kosong: tidak ada snapshot RVT eksternal yang cocok termuat. Readings berkas proyek tidak dipakai untuk pohon/viewer — muat model dari Revit lewat tombol pada viewer.'}
            </p>
          )}
        </div>

        <div className="rabm-viewpane" data-model-viewer>
          <div className="rabm-panehead">
            <strong>Viewer 3D</strong>
            <span>{sorot ? sorot.plain || sorot.canonical : 'belum ada objek terpilih'}</span>
          </div>
          {kontenViewer}
        </div>
      </div>

      {revTerbuka && sorot && (
        <div
          className="rabm-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) tutupRevisi('Revisi dimensi dibatalkan — tidak ada yang berubah.')
          }}
        >
          <form
            className="rabm-dialog panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rabm-rev-title"
            onSubmit={(e) => {
              e.preventDefault()
              kirimRevisi()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                tutupRevisi('Revisi dimensi dibatalkan — tidak ada yang berubah.')
              }
            }}
          >
            <div className="rabm-dhead">
              <strong id="rabm-rev-title">Pratinjau revisi dimensi elemen</strong>
              <button
                type="button"
                className="rabm-btn rabm-btn-kecil"
                aria-label="Tutup pratinjau revisi"
                onClick={() => tutupRevisi('Revisi dimensi dibatalkan — tidak ada yang berubah.')}
              >
                ×
              </button>
            </div>
            <p className="rabm-note">
              Elemen <strong>{sorot.plain || sorot.canonical}</strong> dari snapshot eksternal. Pratinjau ini hanya
              menghitung ANGKA estimasi dari dimensi tersimpan proyek (nilai ukur = hasil kali dimensi positif);
              tidak memakai grafis berkas proyek. Hanya bacaan tertaut elemen ini yang berubah. Item manual dan
              porsi rincian manual tidak ikut berubah. Pengiriman meminta pratinjau resmi SHELL/EDIT — perubahan
              dimensi diterapkan lewat Volume &amp; pemetaan, tidak otomatis dari panel ini.
            </p>
            <div className="rabm-revfields">
              <label>
                Dimensi yang direvisi
                <select
                  aria-label="Dimensi yang direvisi"
                  value={revIndeks}
                  onChange={(e) => setRevIndeks(Number(e.target.value))}
                >
                  <option value={0}>Dimensi ke-1</option>
                  <option value={1}>Dimensi ke-2</option>
                  <option value={2}>Dimensi ke-3</option>
                </select>
              </label>
              <label>
                Nilai baru (m)
                <input
                  ref={inputRevisiRef}
                  type="text"
                  inputMode="decimal"
                  value={revTeks}
                  onChange={(e) => setRevTeks(e.target.value)}
                  aria-describedby="rabm-rev-hint"
                  placeholder="0,60"
                />
              </label>
            </div>
            <p className="rabm-note" id="rabm-rev-hint">
              Gunakan koma desimal, contoh <b>0,60</b>. Nilai harus lebih dari nol.
            </p>

            {nilaiRevisi === null || nilaiRevisi <= 0 ? (
              <p className="rabm-error" role="alert">
                Nilai tidak valid — contoh: 0,60. Pratinjau dan pengiriman nonaktif.
              </p>
            ) : !pratinjauRevisi || !pratinjauRevisi.layak ? (
              <p className="rabm-error" role="alert">
                {pratinjauRevisi?.alasan || 'Tidak ada bacaan berdimensi pada elemen ini.'}
              </p>
            ) : (
              <>
                <div className="rabm-revscroll">
                  <table className="rabm-revtable" aria-label="Pratinjau dampak revisi dimensi">
                    <thead>
                      <tr>
                        <th>Item tertaut</th>
                        <th>Lama</th>
                        <th>Baru</th>
                        <th>Selisih volume</th>
                        <th>Selisih biaya</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pratinjauRevisi.perItem.map((x) => (
                        <tr key={x.itemKey}>
                          <td>
                            <strong>{x.code}</strong> {x.name}
                            {x.koreksiMenimpa ? <small> · koreksi manual menimpa — volume tidak berubah</small> : null}
                          </td>
                          <td>{fmtQty(x.qtyLama)}</td>
                          <td>{fmtQty(x.qtyBaru)}</td>
                          <td>
                            {x.deltaQty === null
                              ? '—'
                              : `${x.deltaQty > 0 ? '+' : ''}${fmtQty(x.deltaQty)}`}
                          </td>
                          <td>{x.deltaBiaya === null ? '—' : formatSelisihRupiah(x.deltaBiaya)}</td>
                        </tr>
                      ))}
                      <tr className="rabm-revtotal">
                        <td>Dampak ke item tertaut</td>
                        <td colSpan={2} />
                        <td />
                        <td>
                          {pratinjauRevisi.totalDeltaBiaya === null
                            ? 'delta biaya belum dapat dihitung (harga/volume belum lengkap)'
                            : formatSelisihRupiah(pratinjauRevisi.totalDeltaBiaya)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="rabm-note">
                  Per bacaan:{' '}
                  {pratinjauRevisi.baris
                    .map(
                      (b) =>
                        `${b.code} ${b.method || 'bacaan'}: ${fmtQty(b.nilaiLama)} → ${fmtQty(b.nilaiBaru)} ${b.unit || ''}`.trim(),
                    )
                    .join(' · ')}
                </p>
              </>
            )}

            {revisiNoop ? (
              <p className="rabm-note" role="status">
                Nilai baru sama dengan dimensi tersimpan — tidak ada perubahan (no-op). Pengiriman nonaktif.
              </p>
            ) : null}
            {ratesLocked ? (
              <p className="rabm-error" role="alert">
                Harga terkunci (rates_locked): revisi tidak dapat dikirim. Buka kunci harga di Harga &amp; AHSP
                lebih dulu — pratinjau di atas tetap dapat dibaca.
              </p>
            ) : null}

            <div className="rabm-dactions">
              <button
                type="button"
                className="rabm-btn"
                onClick={() => tutupRevisi('Revisi dimensi dibatalkan — tidak ada yang berubah.')}
              >
                Batal — jangan ubah (Esc)
              </button>
              <button
                type="submit"
                className="rabm-btn rabm-btn-utama"
                disabled={!revisiBolehKirim}
                title={
                  revisiBolehKirim
                    ? 'Kirim ke pratinjau resmi SHELL/EDIT'
                    : revisiNoop
                      ? 'Tidak ada perubahan (no-op)'
                      : ratesLocked
                        ? 'Harga terkunci — revisi tidak dapat dikirim'
                        : 'Lengkapi nilai yang valid lebih dulu'
                }
              >
                Kirim ke pratinjau SHELL
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
