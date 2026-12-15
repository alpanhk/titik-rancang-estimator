import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ModelSpatial, { parseElemen, proyeksikan } from './ModelSpatial'
import './RabModel.css'

// RabViewer — helper rendering milik MODEL (Kontrak13 §4.5, dioptimasi Lite13):
// kanvas ringan lokal untuk baris RVT EKSTERNAL (dari RabRvt lewat RabModel).
// Bukti baseline sebelum jalur ringan ini (snapshot asli Fixture13, Edge
// headless): ModelSpatial lama menggambar 2 <line> per ruas = 73.978 simpul
// line / 147.956 simpul SVG, orbit median ~2,9 dtk. Jalur ringan di bawah
// memakai parser/proyeksi yang sama dari ModelSpatial (parseElemen/proyeksikan,
// tanpa kernel baru) tetapi menggambar SATU <path> untuk ruas tak-terpilih,
// satu <path> per elemen terpilih, dan satu hit-path transparan per elemen —
// DOM menyusut dari puluhan ribu simpul menjadi ratusan. Bukan solid/mesh:
// garis edges eksternal apa adanya, hanya digabung sebagai path.
export interface RabPan {
  x: number
  y: number
}

export interface RabViewerProps {
  rows: readonly unknown[]
  selectedId: string
  onSelect: (id: string) => void
  zoom: number
  pan: RabPan
  resetKey: number
  onPanChange: (pan: RabPan) => void
  onZoomChange?: (zoom: number) => void
}

const VW = 900
const VH = 560
const AZ_AWAL = -35
const EL_AWAL = 30

type BarisElemen = ReturnType<typeof parseElemen>['elemen'][number]

interface JalurHit {
  kirim: string
  d: string
  judul: string
}

interface JalurViewerProps {
  rows: readonly unknown[]
  selectedId: string
  onSelectStabil: (id: string) => void
  resetKey: number
}

/** Kanvas ringan: path per elemen. Mode ringkasan/kosong (tanpa geometri) didelegasikan ke ModelSpatial lama. */
const JalurViewer = React.memo(function JalurViewer({ rows, selectedId, onSelectStabil, resetKey }: JalurViewerProps) {
  const urai = useMemo(() => parseElemen(rows), [rows])
  const himpunanTerpilih = useMemo(() => {
    const s = new Set<string>()
    if (!selectedId) return s
    if (urai.elemen.some((e) => e.id === selectedId)) s.add(selectedId)
    for (const id of urai.semua.get(selectedId) ?? []) s.add(id)
    const a = urai.alias.get(selectedId)
    if (a) s.add(a)
    return s
  }, [selectedId, urai])

  const modeGaris = urai.elemen.some((e) => e.segAsli > 0)
  const modeKotak = !modeGaris && urai.elemen.some((e) => e.kotak !== null)
  const modeGeometri = modeGaris || modeKotak

  const [az, setAz] = useState(AZ_AWAL)
  const [el, setEl] = useState(EL_AWAL)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const seret = useRef<{ x: number; y: number; pindah: boolean } | null>(null)
  const pending = useRef({ dAz: 0, dEl: 0 })
  const rafId = useRef<number | null>(null)

  // Reset sudut (tombol "Atur sudut" RabModel menaikkan resetKey).
  const resetPertama = useRef(true)
  useEffect(() => {
    if (resetPertama.current) {
      resetPertama.current = false
      return
    }
    pending.current = { dAz: 0, dEl: 0 }
    setAz(AZ_AWAL)
    setEl(EL_AWAL)
  }, [resetKey])

  const terapkanPending = useCallback(() => {
    rafId.current = null
    const p = pending.current
    if (p.dAz === 0 && p.dEl === 0) return
    pending.current = { dAz: 0, dEl: 0 }
    setAz((a) => a + p.dAz)
    setEl((f) => Math.min(85, Math.max(-85, f + p.dEl)))
  }, [])

  const jadwalkan = useCallback(() => {
    if (rafId.current === null) rafId.current = requestAnimationFrame(terapkanPending)
  }, [terapkanPending])

  useEffect(
    () => () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current)
    },
    [],
  )

  const mulaiSeret = (ev: React.PointerEvent) => {
    seret.current = { x: ev.clientX, y: ev.clientY, pindah: false }
  }

  const gerakSeret = (ev: React.PointerEvent) => {
    const s = seret.current
    if (!s) return
    const dx = ev.clientX - s.x
    const dy = ev.clientY - s.y
    if (Math.abs(dx) + Math.abs(dy) > 4) s.pindah = true
    if (!s.pindah) return
    pending.current.dAz += dx * 0.35
    pending.current.dEl += dy * 0.3
    s.x = ev.clientX
    s.y = ev.clientY
    jadwalkan()
  }

  const akhiriSeret = () => {
    seret.current = null
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }
    terapkanPending()
  }

  const { jalurLain, jalurPilih, jalurHit, jumlahRuas, elemenTerpilih } = useMemo(() => {
    const lain: string[] = []
    const pilih: { kirim: string; d: string }[] = []
    const hit: JalurHit[] = []
    let ruas = 0
    const segElemen = (e: BarisElemen) => {
      const daftar = [...e.seg]
      if (e.kotak && (modeKotak || !modeGaris)) daftar.push(...e.kotak)
      return daftar
    }
    const sumber: BarisElemen[] = modeGeometri ? urai.elemen : []
    // Pusat & skala mengikuti ModelSpatial: dari seluruh titik tampil pada sudut kini.
    const titik: [number, number, number][] = []
    for (const e of sumber) for (const s of segElemen(e)) titik.push([s[0], s[1], s[2]], [s[3], s[4], s[5]])
    let pusat: [number, number, number] = [0, 0, 0]
    let skala = 1
    if (titik.length) {
      const lo = [Infinity, Infinity, Infinity]
      const hi = [-Infinity, -Infinity, -Infinity]
      for (const p of titik)
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], p[j])
          hi[j] = Math.max(hi[j], p[j])
        }
      pusat = lo.map((v, j) => (v + hi[j]) / 2) as [number, number, number]
      let bw = 0
      let bh = 0
      for (const p of titik) {
        const [x, y] = proyeksikan(p, pusat, az, el)
        bw = Math.max(bw, Math.abs(x))
        bh = Math.max(bh, Math.abs(y))
      }
      const sk = Math.min(VW / Math.max(2 * bw, 1e-9), VH / Math.max(2 * bh, 1e-9)) * 0.9
      skala = Number.isFinite(sk) && sk > 0 ? sk : 1
    }
    const layar = (p: [number, number, number]): [number, number] => {
      const [x, y] = proyeksikan(p, pusat, az, el)
      return [VW / 2 + x * skala, VH / 2 + y * skala]
    }
    for (const e of sumber) {
      const daftar = segElemen(e)
      if (!daftar.length) continue
      ruas += daftar.length
      let d = ''
      for (const s of daftar) {
        const [x1, y1] = layar([s[0], s[1], s[2]])
        const [x2, y2] = layar([s[3], s[4], s[5]])
        d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`
      }
      hit.push({ kirim: e.kirim, d, judul: `${e.label} · ${e.level}` })
      if (himpunanTerpilih.has(e.id)) pilih.push({ kirim: e.kirim, d })
      else lain.push(d)
    }
    const terpilih = urai.elemen.find((e) => himpunanTerpilih.has(e.id)) ?? null
    return { jalurLain: lain.join(''), jalurPilih: pilih, jalurHit: hit, jumlahRuas: ruas, elemenTerpilih: terpilih }
  }, [urai, modeGeometri, modeGaris, modeKotak, az, el, himpunanTerpilih])

  if (!urai.elemen.length || !modeGeometri) {
    // Kosong / ringkasan hubungan tanpa geometri: perilaku lama persis.
    return <ModelSpatial rows={rows} selectedId={selectedId} onSelect={onSelectStabil} />
  }

  const labelMode = modeGaris ? 'Garis model' : 'Proyeksi'

  return (
    <section className="ms-panel" aria-label="Penampil model">
      <div className="ms-kepala">
        <div className="ms-judul">
          <strong>Penampil model</strong>
          <span className="ms-labelmode">{labelMode}</span>
        </div>
        <span className="ms-ringkas">
          {urai.elemen.length} elemen unik · {urai.totalBaris} baris ukur · {jumlahRuas} ruas
          {urai.terpotong ? ' (dibatasi demi memori)' : ''}
        </span>
      </div>
      {elemenTerpilih && (
        <div className="ms-terpilih" role="status">
          Terpilih: <b>{elemenTerpilih.label}</b>
          <span>
            {' '}
            · {elemenTerpilih.level} · {elemenTerpilih.category}
            {elemenTerpilih.detail ? ` · ${elemenTerpilih.detail}` : ''} · {elemenTerpilih.baris} baris ukur
          </span>
          {himpunanTerpilih.size > 1 && (
            <span className="ms-waspada"> · ID ini cocok pada {himpunanTerpilih.size} elemen (mis. lintas tautan) — semuanya disorot</span>
          )}
          {elemenTerpilih.seg.length === 0 && !elemenTerpilih.kotak && (
            <span className="ms-waspada"> · elemen ini tidak memiliki garis/posisi dalam data</span>
          )}
        </div>
      )}
      <svg
        ref={svgRef}
        className="ms-kanvas"
        viewBox={`0 0 ${VW} ${VH}`}
        role="img"
        data-rabviewer="ringan"
        aria-label={`${labelMode}: ${urai.elemen.length} elemen. Seret untuk memutar, roda untuk memperbesar, klik garis untuk memilih.`}
        onPointerDown={mulaiSeret}
        onPointerMove={gerakSeret}
        onPointerUp={akhiriSeret}
        onPointerLeave={akhiriSeret}
      >
        {jalurLain ? <path d={jalurLain} className="rabviewer-garis" fill="none" pointerEvents="none" /> : null}
        {jalurPilih.map((j) => (
          <path key={'p-' + j.kirim} d={j.d} className="rabviewer-garis-aktif" fill="none" pointerEvents="none" />
        ))}
        {jalurHit.map((j) => (
          <path
            key={'h-' + j.kirim}
            d={j.d}
            className="rabviewer-hit"
            fill="none"
            data-elemen={j.kirim}
            onClick={(ev) => {
              ev.stopPropagation()
              onSelectStabil(j.kirim)
            }}
          >
            <title>{j.judul}</title>
          </path>
        ))}
        {!jumlahRuas && (
          <text x={VW / 2} y={VH / 2} textAnchor="middle" className="ms-teks-svg">
            Tidak ada garis untuk ditampilkan.
          </text>
        )}
      </svg>
      <p className="ms-petunjuk">
        {modeGaris
          ? 'Garis model: ruas asli dari snapshot eksternal (tessellasi solid), diputar sebagai proyeksi — bukan permukaan 3D.'
          : 'Proyeksi: kotak dari titik posisi dan dimensi asli snapshot — bukan bentuk permukaan elemen.'}{' '}
        Seret untuk memutar, roda untuk zoom, klik garis untuk memilih.
        {urai.terpotong && ' Sebagian ruas dibatasi demi hemat memori.'}
      </p>
    </section>
  )
}, (prev, next) => prev.rows === next.rows && prev.selectedId === next.selectedId && prev.resetKey === next.resetKey && prev.onSelectStabil === next.onSelectStabil)

export default function RabViewer(props: RabViewerProps) {
  const { rows, selectedId, onSelect, zoom, pan, resetKey, onPanChange, onZoomChange } = props
  const wadahRef = useRef<HTMLDivElement | null>(null)
  const seretPan = useRef<{ x: number; y: number; pan: RabPan } | null>(null)
  const pendingPan = useRef<RabPan | null>(null)
  const rafPan = useRef<number | null>(null)

  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onZoomRef = useRef(onZoomChange)
  onZoomRef.current = onZoomChange
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const panRef = useRef(pan)
  panRef.current = pan

  const pilihStabil = useCallback((id: string) => {
    onSelectRef.current(id)
  }, [])

  // Zoom roda ditangani di wadah (native, preventDefault) supaya tidak memicu
  // render ulang kanvas: hanya state zoom samar di RabModel berubah, kanvas
  // ter-memo menerima transform CSS pada pembungkus.
  useEffect(() => {
    const el = wadahRef.current
    if (!el) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      onZoomRef.current?.(zoomRef.current * (ev.deltaY < 0 ? 1.12 : 0.89))
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [])

  const terapkanPan = useCallback(() => {
    rafPan.current = null
    if (pendingPan.current) onPanChange(pendingPan.current)
  }, [onPanChange])

  useEffect(
    () => () => {
      if (rafPan.current !== null) cancelAnimationFrame(rafPan.current)
    },
    [],
  )

  const mulaiGeser = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!ev.altKey && ev.button !== 1) return
    ev.preventDefault()
    ev.stopPropagation()
    seretPan.current = { x: ev.clientX, y: ev.clientY, pan: panRef.current }
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId)
    } catch {
      // Penangkapan gagal tidak menggagalkan geser mouse biasa.
    }
  }

  const gerakGeser = (ev: React.PointerEvent<HTMLDivElement>) => {
    const s = seretPan.current
    if (!s) return
    pendingPan.current = { x: s.pan.x + (ev.clientX - s.x), y: s.pan.y + (ev.clientY - s.y) }
    if (rafPan.current === null) rafPan.current = requestAnimationFrame(terapkanPan)
  }

  const akhiriGeser = () => {
    seretPan.current = null
    if (rafPan.current !== null) {
      cancelAnimationFrame(rafPan.current)
      rafPan.current = null
    }
    terapkanPan()
  }

  // Geser/zoom keyboard saat wadah terfokus: panah = geser, + / - = zoom.
  const tombolPapan = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    const langkah = ev.shiftKey ? 48 : 16
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); onPanChange({ x: pan.x - langkah, y: pan.y }) }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); onPanChange({ x: pan.x + langkah, y: pan.y }) }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); onPanChange({ x: pan.x, y: pan.y - langkah }) }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); onPanChange({ x: pan.x, y: pan.y + langkah }) }
    else if ((ev.key === '+' || ev.key === '=') && onZoomChange) { ev.preventDefault(); onZoomChange(zoom * 1.25) }
    else if ((ev.key === '-' || ev.key === '_') && onZoomChange) { ev.preventDefault(); onZoomChange(zoom / 1.25) }
  }

  const berubah = zoom !== 1 || pan.x !== 0 || pan.y !== 0

  return (
    <div
      ref={wadahRef}
      className="rabviewer"
      tabIndex={0}
      role="group"
      aria-label="Viewer model. Seret untuk memutar, roda mouse untuk zoom, Alt+seret atau tombol panah untuk menggeser, klik garis objek untuk memilih."
      title="Alt+seret = geser · Panah = geser (saat fokus) · +/− = zoom"
      onPointerDownCapture={mulaiGeser}
      onPointerMoveCapture={gerakGeser}
      onPointerUpCapture={akhiriGeser}
      onPointerCancelCapture={akhiriGeser}
      onKeyDown={tombolPapan}
    >
      <div
        className="rabviewer-zoom"
        style={
          berubah
            ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center center' }
            : undefined
        }
      >
        <JalurViewer rows={rows} selectedId={selectedId} onSelectStabil={pilihStabil} resetKey={resetKey} />
      </div>
      <p className="rabviewer-hint">
        Seret = orbit · Roda/+− = zoom · Alt+seret/panah = geser · Klik objek = pilih
        {zoom !== 1 ? ` · zoom ${Math.round(zoom * 100)}%` : ''}
      </p>
    </div>
  )
}
