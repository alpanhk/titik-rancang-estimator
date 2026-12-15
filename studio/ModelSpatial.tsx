import React, { useEffect, useMemo, useRef, useState } from 'react'
import './ModelSpatial.css'

export interface ModelSpatialProps {
  rows: readonly unknown[]
  selectedId: string
  onSelect: (id: string) => void
}

type Seg = [number, number, number, number, number, number]
interface Elemen {
  id: string
  /** Identitas yang dikirim ke onSelect: element_id bila ada (identitas panel Model), else kanonis. */
  kirim: string
  label: string
  level: string
  category: string
  detail: string
  baris: number
  seg: Seg[]
  segAsli: number
  kotak: Seg[] | null
}

const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
const teks = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const angka = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null

function ruasDari(v: unknown, tambah: (s: Seg) => void) {
  if (!Array.isArray(v)) return
  for (const item of v) {
    if (Array.isArray(item) && item.length >= 6) {
      const n = item.slice(0, 6).map(angka)
      if (n.every((x) => x !== null)) tambah(n as unknown as Seg)
      continue
    }
    const o = obj(item)
    if (!o) continue
    const kunci = ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']
    if (kunci.every((k) => angka(o[k]) !== null)) {
      tambah(kunci.map((k) => angka(o[k])) as unknown as Seg)
      continue
    }
    const p = (t: unknown) => {
      const q = obj(t)
      if (q) {
        const c = [angka(q.x), angka(q.y), angka(q.z)]
        return c.every((x) => x !== null) ? (c as number[]) : null
      }
      if (Array.isArray(t) && t.length >= 3) {
        const c = [angka(t[0]), angka(t[1]), angka(t[2])]
        return c.every((x) => x !== null) ? (c as number[]) : null
      }
      return null
    }
    const a = p(o.a ?? o.from ?? o.start), b = p(o.b ?? o.to ?? o.end)
    if (a && b) tambah([a[0], a[1], a[2], b[0], b[1], b[2]])
  }
}

function titikDari(v: unknown): [number, number, number] | null {
  const o = obj(v)
  if (o) {
    const c = [angka(o.x), angka(o.y), angka(o.z)]
    return c.every((x) => x !== null) ? (c as unknown as [number, number, number]) : null
  }
  if (Array.isArray(v) && v.length >= 3) {
    const c = [angka(v[0]), angka(v[1]), angka(v[2])]
    return c.every((x) => x !== null) ? (c as unknown as [number, number, number]) : null
  }
  return null
}

/** Kunci kanonis satu elemen: (link, uid), cadangan (link, id). */
export function idKanonis(r: Record<string, unknown>, indeks: number): string {
  const link = teks(r.link), uid = teks(r.uid ?? r.Uid ?? r.uniqueId)
  const id = teks(r.id ?? r.element_id ?? r.elementId)
  if (uid) return `${link}|${uid}`
  if (id) return `${link}|${id}`
  return `baris-${indeks}`
}

/** Kunci baris ala RevitSchedule (revitQuantities.rowKey) untuk pencocokan masuk. */
function kunciBaris(r: Record<string, unknown>): string {
  return [teks(r.link), teks(r.uid) || teks(r.id) || teks(r.element_id), teks(r.id) || teks(r.element_id),
    teks(r.method), teks(r.material), teks(r.type ?? r.type_name)].join('|')
}

export interface HasilUrai {
  elemen: Elemen[]
  alias: Map<string, string>
  /** Semua elemen yang cocok untuk satu token pilihan (bisa >1 bila element_id sama lintas link). */
  semua: Map<string, string[]>
  totalBaris: number
  terpotong: boolean
}

const MAKS_RUAS = 6000

export function parseElemen(rows: readonly unknown[]): HasilUrai {
  const peta = new Map<string, Elemen>()
  const alias = new Map<string, string>()
  const semuaSet = new Map<string, Set<string>>()
  const cocokkan = (token: string, id: string) => {
    if (!token) return
    if (!semuaSet.has(token)) semuaSet.set(token, new Set())
    semuaSet.get(token)!.add(id)
  }
  const seen = new Set<string>()
  let total = 0, terpotong = false
  const daftar = Array.isArray(rows) ? rows : []
  const idElPerElemen = new Map<string, string>()
  daftar.forEach((raw, i) => {
    const r = obj(raw)
    if (!r) return
    total++
    const id = idKanonis(r, i)
    let e = peta.get(id)
    if (!e) {
      const label = teks(r.type ?? r.type_name) || teks(r.family) || teks(r.category) || `Elemen ${teks(r.id ?? r.element_id) || i + 1}`
      e = {
        id, kirim: id, label, level: teks(r.level) || 'Tanpa level', category: teks(r.category) || 'Tanpa kategori',
        detail: [teks(r.family), teks(r.zone)].filter(Boolean).join(' · '), baris: 0, seg: [], segAsli: 0, kotak: null,
      }
      peta.set(id, e)
    }
    e.baris++
    const tambah = (s: Seg, asli: boolean) => {
      if (asli) e!.segAsli++
      const k = `${id}|${s.map((v) => v.toFixed(4)).join(',')}`
      if (seen.has(k)) return
      seen.add(k)
      if (e!.seg.length + (e!.kotak?.length ?? 0) >= MAKS_RUAS) { terpotong = true; return }
      e!.seg.push(s)
    }
    for (const f of ['edges', 'Edges', 'lines', 'segments']) ruasDari(r[f], (s) => tambah(s, true))
    if (!e.kotak) {
      const pusat = titikDari(r.centre ?? r.center ?? r.centroid) 
      const sudut = pusat ? null : titikDari(r.location ?? r.position ?? r.origin)
      const dimRaw = Array.isArray(r.dimensions) ? r.dimensions : Array.isArray(r.size) ? r.size : null
      const dim = dimRaw && dimRaw.length >= 3 ? [angka(dimRaw[0]), angka(dimRaw[1]), angka(dimRaw[2])] : null
      const asal = pusat ?? sudut
      if (asal && dim && dim.every((v) => v !== null)) {
        const d = dim as number[]
        const lo = pusat ? asal.map((v, j) => v - d[j] / 2) : asal
        const hi = lo.map((v, j) => v + d[j])
        const C: [number, number, number][] = [
          [lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]],
          [lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]],
        ]
        e.kotak = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
          .map(([a, b]) => [...C[a], ...C[b]] as Seg)
      }
    }
    const daftarkan = (a: string) => { if (a && !alias.has(a)) alias.set(a, id) }
    daftarkan(teks(r.key)); daftarkan(teks(r.uid)); daftarkan(kunciBaris(r))
    daftarkan(id)
    const link = teks(r.link), idEl = teks(r.id ?? r.element_id)
    if (teks(r.uid) && link) daftarkan(`${link}|${teks(r.uid)}`)
    if (idEl && link) daftarkan(`${link}|${idEl}`)
    for (const t of [id, teks(r.key), teks(r.uid), kunciBaris(r), idEl,
      teks(r.uid) && link ? `${link}|${teks(r.uid)}` : '', idEl && link ? `${link}|${idEl}` : '']) cocokkan(t, id)
    if (idEl) { if (!idElPerElemen.has(id)) { idElPerElemen.set(id, idEl); e.kirim = idEl } }
  })
  // `id` elemen polos hanya didaftarkan bila menunjuk tepat satu elemen.
  const pemakai = new Map<string, Set<string>>()
  daftar.forEach((raw, i) => {
    const r = obj(raw); if (!r) return
    const idEl = teks(r.id ?? r.element_id)
    if (!idEl) return
    if (!pemakai.has(idEl)) pemakai.set(idEl, new Set())
    pemakai.get(idEl)!.add(idKanonis(r, i))
  })
  for (const e of peta.values()) {
    const idEl = idElPerElemen.get(e.id)
    if (idEl && pemakai.get(idEl)?.size === 1 && !alias.has(idEl)) alias.set(idEl, e.id)
  }
  return {
    elemen: [...peta.values()], alias, totalBaris: total, terpotong,
    semua: new Map([...semuaSet.entries()].map(([k, v]) => [k, [...v]])),
  }
}

/** Proyeksi ortografik bebas: putar Z (azimuth) lalu X (elevasi). */
export function proyeksikan(
  p: [number, number, number], pusat: [number, number, number], az: number, el: number,
): [number, number] {
  const a = (az * Math.PI) / 180, f = (el * Math.PI) / 180
  const x = p[0] - pusat[0], y = p[1] - pusat[1], z = p[2] - pusat[2]
  const x2 = x * Math.cos(a) - y * Math.sin(a)
  const y2 = x * Math.sin(a) + y * Math.cos(a)
  const y3 = y2 * Math.cos(f) - z * Math.sin(f)
  return [x2, -y3]
}

const Ikon = {
  putarKiri: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.3" /><path d="M3 4v5h5" /></svg>,
  putarKanan: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.3" /><path d="M21 4v5h-5" /></svg>,
  atas: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>,
  bawah: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m19 12-7 7-7-7" /></svg>,
  zumMasuk: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M11 8v6M8 11h6" /></svg>,
  zumKeluar: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M8 11h6" /></svg>,
  pas: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M16 3h3a2 2 0 0 1 2 2v3" /><path d="M8 21H5a2 2 0 0 1-2-2v-3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></svg>,
  isolasi: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>,
  kubus: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5" /><path d="M12 13v8" /></svg>,
  tanpaKubus: <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 4 16 16" /><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5" /></svg>,
}

const VW = 900, VH = 560

export default function ModelSpatial({ rows, selectedId, onSelect }: ModelSpatialProps) {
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
  const terpilih = himpunanTerpilih.size ? [...himpunanTerpilih][0] : null
  const elemenTerpilih = urai.elemen.find((e) => himpunanTerpilih.has(e.id)) ?? null
  const modeGaris = urai.elemen.some((e) => e.segAsli > 0)
  const modeKotak = !modeGaris && urai.elemen.some((e) => e.kotak !== null)

  const [az, setAz] = useState(-35)
  const [el, setEl] = useState(30)
  const [zum, setZum] = useState(1)
  const [geser, setGeser] = useState<[number, number]>([0, 0])
  const [isolasi, setIsolasi] = useState(false)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const seret = useRef<{ x: number; y: number; pindah: boolean } | null>(null)

  useEffect(() => { if (!terpilih) setIsolasi(false) }, [terpilih])

  const tampil = useMemo(() => {
    const daftar = modeGaris || modeKotak ? urai.elemen : []
    const sumber = isolasi && himpunanTerpilih.size ? daftar.filter((e) => himpunanTerpilih.has(e.id)) : daftar
    const ruas: { e: Elemen; s: Seg }[] = []
    for (const e of sumber) {
      for (const s of e.seg) ruas.push({ e, s })
      if (e.kotak && (modeKotak || !modeGaris)) for (const s of e.kotak) ruas.push({ e, s })
    }
    return ruas
  }, [urai, isolasi, himpunanTerpilih, modeGaris, modeKotak])

  const pusatDanSkala = useMemo(() => {
    const titik: [number, number, number][] = []
    for (const { s } of tampil) { titik.push([s[0], s[1], s[2]], [s[3], s[4], s[5]]) }
    if (!titik.length) return { pusat: [0, 0, 0] as [number, number, number], skala: 1 }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
    for (const p of titik) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]) }
    const pusat = lo.map((v, j) => (v + hi[j]) / 2) as [number, number, number]
    let bw = 0, bh = 0
    for (const p of titik) {
      const [x, y] = proyeksikan(p, pusat, az, el)
      bw = Math.max(bw, Math.abs(x)); bh = Math.max(bh, Math.abs(y))
    }
    const skala = Math.min(VW / Math.max(2 * bw, 1e-9), VH / Math.max(2 * bh, 1e-9)) * 0.9 * zum
    return { pusat, skala: Number.isFinite(skala) && skala > 0 ? skala : 1 }
  }, [tampil, az, el, zum])

  const layar = (p: [number, number, number]): [number, number] => {
    const [x, y] = proyeksikan(p, pusatDanSkala.pusat, az, el)
    return [VW / 2 + x * pusatDanSkala.skala + geser[0], VH / 2 + y * pusatDanSkala.skala + geser[1]]
  }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      setZum((z) => Math.min(8, Math.max(0.2, z * (ev.deltaY < 0 ? 1.12 : 0.89))))
    }
    svg.addEventListener('wheel', roda, { passive: false })
    return () => svg.removeEventListener('wheel', roda)
  }, [modeGaris, modeKotak])

  const pas = () => { setZum(1); setGeser([0, 0]) }
  const putarAwal = () => { setAz(-35); setEl(30); pas() }

  const mulaiSeret = (ev: React.PointerEvent) => {
    seret.current = { x: ev.clientX, y: ev.clientY, pindah: false }
  }
  const gerakSeret = (ev: React.PointerEvent) => {
    const s = seret.current
    if (!s) return
    const dx = ev.clientX - s.x, dy = ev.clientY - s.y
    if (Math.abs(dx) + Math.abs(dy) > 4) s.pindah = true
    if (!s.pindah) return
    setAz((a) => a + dx * 0.35)
    setEl((f) => Math.min(85, Math.max(-85, f + dy * 0.3)))
    s.x = ev.clientX; s.y = ev.clientY
  }
  const akhirSeret = () => { seret.current = null }

  const jumlahLevel = new Set(urai.elemen.map((e) => e.level)).size
  const jumlahKategori = new Set(urai.elemen.map((e) => e.category)).size

  if (!urai.elemen.length) {
    return <section className="ms-panel" aria-label="Penampil model">
      <div className="ms-kepala"><span className="ms-ikon">{Ikon.tanpaKubus}</span><strong>Penampil model</strong></div>
      <p className="ms-kosong">Tidak ada data model. Ambil ulang pengukuran di Revit, lalu buka kembali tampilan ini.</p>
    </section>
  }

  const modeGeometri = modeGaris || modeKotak
  const labelMode = modeGaris
    ? 'Garis model'
    : modeKotak
      ? 'Proyeksi'
      : 'Ringkasan hubungan'
  const jumlahRuas = urai.elemen.reduce((a, e) => a + e.seg.length + (e.kotak && modeKotak ? e.kotak.length : 0), 0)

  const tombol = (
    ikon: React.ReactNode, label: string, aksi: () => void, aktif = false, mati = false,
  ) => (
    <button type="button" key={label} className={'ms-tombol' + (aktif ? ' ms-aktif' : '')}
      title={label} aria-label={label} aria-pressed={aktif || undefined} disabled={mati} onClick={aksi}>{ikon}</button>
  )

  const kelompokLevel = useMemo(() => {
    const m = new Map<string, Map<string, Elemen[]>>()
    for (const e of urai.elemen) {
      if (!m.has(e.level)) m.set(e.level, new Map())
      const perK = m.get(e.level)!
      if (!perK.has(e.category)) perK.set(e.category, [])
      perK.get(e.category)!.push(e)
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id', { numeric: true }))
      .map(([level, perK]) => ({
        level, total: [...perK.values()].reduce((a, x) => a + x.length, 0),
        kategori: [...perK.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'id'))
          .map(([kategori, daftar]) => ({ kategori, daftar })),
      }))
  }, [urai])

  return <section className="ms-panel" aria-label="Penampil model">
    <div className="ms-kepala">
      <span className="ms-ikon">{modeGeometri ? Ikon.kubus : Ikon.tanpaKubus}</span>
      <div className="ms-judul">
        <strong>Penampil model</strong>
        <span className="ms-labelmode">{labelMode}</span>
      </div>
      <span className="ms-ringkas">
        {urai.elemen.length} elemen unik · {urai.totalBaris} baris ukur · {jumlahLevel} level · {jumlahKategori} kategori
        {modeGeometri ? ` · ${jumlahRuas} ruas${urai.terpotong ? ' (dibatasi demi memori)' : ''}` : ''}
      </span>
      {modeGeometri && <div className="ms-kontrol" role="toolbar" aria-label="Kontrol tampilan">
        {tombol(Ikon.putarKiri, 'Putar kiri', () => setAz((a) => a - 15))}
        {tombol(Ikon.putarKanan, 'Putar kanan', () => setAz((a) => a + 15))}
        {tombol(Ikon.atas, 'Miringkan ke atas', () => setEl((f) => Math.min(85, f + 10)))}
        {tombol(Ikon.bawah, 'Miringkan ke bawah', () => setEl((f) => Math.max(-85, f - 10)))}
        {tombol(Ikon.zumMasuk, 'Perbesar', () => setZum((z) => Math.min(8, z * 1.25)))}
        {tombol(Ikon.zumKeluar, 'Perkecil', () => setZum((z) => Math.max(0.2, z * 0.8)))}
        {tombol(Ikon.pas, 'Pas seluruh model', pas)}
        {tombol(Ikon.isolasi, 'Isolasi elemen terpilih', () => setIsolasi((v) => !v), isolasi, !himpunanTerpilih.size)}
      </div>}
    </div>

    {elemenTerpilih && <div className="ms-terpilih" role="status">
      Terpilih: <b>{elemenTerpilih.label}</b>
      <span> · {elemenTerpilih.level} · {elemenTerpilih.category}{elemenTerpilih.detail ? ` · ${elemenTerpilih.detail}` : ''} · {elemenTerpilih.baris} baris ukur</span>
      {himpunanTerpilih.size > 1 && <span className="ms-waspada"> · ID ini cocok pada {himpunanTerpilih.size} elemen (mis. lintas tautan) — semuanya disorot</span>}
      {modeGeometri && elemenTerpilih.seg.length === 0 && !elemenTerpilih.kotak && <span className="ms-waspada"> · elemen ini tidak memiliki garis/posisi dalam data</span>}
      {modeGeometri && <button type="button" className="ms-teks" onClick={putarAwal}>Atur ulang putaran</button>}
    </div>}

    {modeGeometri ? <>
      <svg ref={svgRef} className="ms-kanvas" viewBox={`0 0 ${VW} ${VH}`} role="img"
        aria-label={`${labelMode}: ${urai.elemen.length} elemen. Seret untuk memutar, roda untuk memperbesar, klik garis untuk memilih.`}
        onPointerDown={mulaiSeret} onPointerMove={gerakSeret} onPointerUp={akhirSeret} onPointerLeave={akhirSeret}>
        {tampil.map(({ e, s }, i) => {
          const [x1, y1] = layar([s[0], s[1], s[2]]), [x2, y2] = layar([s[3], s[4], s[5]])
          const aktif = himpunanTerpilih.has(e.id)
          return <g key={`${e.id}-${i}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="ms-hit"
              onClick={(ev) => { ev.stopPropagation(); onSelect(e.kirim) }}>
              <title>{`${e.label} · ${e.level}`}</title>
            </line>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className={aktif ? 'ms-garis aktif' : 'ms-garis'} pointerEvents="none" />
          </g>
        })}
        {!tampil.length && <text x={VW / 2} y={VH / 2} textAnchor="middle" className="ms-teks-svg">
          {isolasi ? 'Elemen terpilih tidak memiliki garis/posisi.' : 'Tidak ada garis untuk ditampilkan.'}
        </text>}
      </svg>
      <p className="ms-petunjuk">
        {modeGaris
          ? 'Garis model: ruas asli dari data (tessellasi solid), diputar sebagai proyeksi — bukan permukaan 3D.'
          : 'Proyeksi: kotak dari titik posisi dan dimensi asli — bukan bentuk permukaan elemen.'}
        {' '}Seret untuk memutar, roda untuk zoom, klik garis untuk memilih. Pilihan dari tabel/jadwal menyorot di sini, dan sebaliknya.
        {urai.terpotong && ' Sebagian ruas dibatasi demi hemat memori.'}
      </p>
      <div className="ms-daftar" aria-label="Elemen model">
        {urai.elemen.map((e) => (
          <button type="button" key={e.id} className={'ms-chip' + (himpunanTerpilih.has(e.id) ? ' ms-chip-aktif' : '')}
            aria-pressed={himpunanTerpilih.has(e.id)} onClick={() => onSelect(e.kirim)}
            title={`${e.label} · ${e.level} · ${e.category}`}>
            <span>{e.label}</span><small>{e.level}</small>
          </button>
        ))}
      </div>
    </> : <>
      <p className="ms-waspada ms-catatan" role="note">
        Geometri tidak tersedia pada data yang diterima — tidak ada bidang garis/koordinat asli.
        Ringkasan di bawah hanya menampilkan hubungan level → kategori → elemen persis dari data, tanpa bentuk 3D karangan.
      </p>
      <div className="ms-pohon">
        {kelompokLevel.map(({ level, total, kategori }) => (
          <div className="ms-level" key={level}>
            <div className="ms-level-kepala"><b>{level}</b><span>{total} elemen</span></div>
            {kategori.map(({ kategori: kat, daftar }) => {
              const maks = Math.max(...kategori.map((k) => k.daftar.length), 1)
              return <div className="ms-kategori" key={kat}>
                <div className="ms-batang-baris">
                  <span className="ms-batang-label">{kat}</span>
                  <span className="ms-batang" aria-hidden="true"><i style={{ width: `${Math.max(4, (daftar.length / maks) * 100)}%` }} /></span>
                  <span className="ms-batang-jumlah">{daftar.length}</span>
                </div>
                <div className="ms-chip-baris">
                  {daftar.slice(0, 300).map((e) => (
                    <button type="button" key={e.id} className={'ms-chip' + (himpunanTerpilih.has(e.id) ? ' ms-chip-aktif' : '')}
                      aria-pressed={himpunanTerpilih.has(e.id)} onClick={() => onSelect(e.kirim)}
                      title={`${e.label} · ${e.level} · ${e.category} · ${e.baris} baris ukur`}>
                      <span>{e.label}</span><small>{e.baris} ukur</small>
                    </button>
                  ))}
                  {daftar.length > 300 && <span className="ms-lebih">+{daftar.length - 300} elemen lagi — gunakan daftar tabel untuk rincian</span>}
                </div>
              </div>
            })}
          </div>
        ))}
      </div>
    </>}
  </section>
}
