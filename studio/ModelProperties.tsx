import React from 'react'
import { fields, rowKey } from './revitQuantities'
import { qtyOf, ringkasanPerMetode, teks, boolStale, typeOf, type ModelRowLike } from './ModelRows'

// Inspeksi parameter & status hubungan (OBQ-08, OBQ-09) + pratinjau pemetaan
// hasil per elemen (OBQ-20/26) sebelum perbarui BoQ. Hanya menampilkan field
// yang benar-benar ada pada baris; field absen ditulis "—"/belum tersedia.

interface GroupLike {
  id: string
  linked?: boolean
  typeName?: string
  level?: string
  method?: string
  qty?: number
  unit?: string
  count?: number
  category?: string
}

interface Props {
  rows: readonly ModelRowLike[]
  elementId: string
  groupsById: Map<string, GroupLike>
  pickedRowKeys: ReadonlySet<string>
  perGroup: { id: string; total: number; selected: number; full: boolean }[]
  onTraceBoq: () => void
}

const fmt = (x: number | null) => (typeof x === 'number' && Number.isFinite(x) ? x.toLocaleString('id-ID', { maximumFractionDigits: 4 }) : '—')
const unik = (vals: (string)[] ) => [...new Set(vals.filter(Boolean))]

function statusHubungan(rows: readonly ModelRowLike[], groupsById: Map<string, GroupLike>, picked: ReadonlySet<string>, perGroup: Props['perGroup']): string {
  const groupIds = unik(rows.map((r) => teks(r.group)))
  const stale = rows.some(boolStale)
  const ada = groupIds.length > 0
  const tanpaGrup = rows.some((r) => !teks(r.group))
  const semuaLinked = ada && groupIds.every((id) => groupsById.get(id)?.linked)
  const terpilih = rows.filter((r) => picked.has(rowKey(r as any))).length
  const per = groupIds.map((id) => perGroup.find((g) => g.id === id)).filter(Boolean) as Props['perGroup']
  const semuaPenuh = ada && per.length === groupIds.length && per.every((g) => g.full)
  const head = semuaLinked
    ? 'Terhubung ke RAB'
    : !ada
      ? 'Belum terkait ke kelompok RAB'
      : tanpaGrup
        ? 'Campuran — sebagian baris belum terkait'
        : semuaPenuh
          ? 'Terpilih penuh ke RAB'
          : terpilih > 0
            ? `Sebagian terpilih (${terpilih} baris) — campuran`
            : 'Kelompok tersedia, belum dipilih ke RAB'
  return stale ? head + ' · Peringatan: data kedaluwarsa' : head
}

export default function ModelProperties({ rows, elementId, groupsById, pickedRowKeys, perGroup, onTraceBoq }: Props) {
  if (!elementId) {
    return <p className="qnote" role="status">Pilih elemen pada pohon struktur, tabel pengukuran, atau pratinjau spasial untuk melihat properti dan kuantitasnya.</p>
  }
  if (!rows.length) {
    return <p className="qnote" role="alert">Elemen {elementId} tidak ditemukan pada sumber panel ini. Proyek/model tidak diganti otomatis.</p>
  }

  const head = rows[0]
  const groupIds = unik(rows.map((r) => teks(r.group)))
  const materials = unik(rows.map((r) => teks(r.material)))
  const statuses = statusHubungan(rows, groupsById, pickedRowKeys, perGroup)
  const ringkas = ringkasanPerMetode(rows)
  const nilai = (r: ModelRowLike) => qtyOf(r)

  const barisDl: [string, string][] = [
    ['ID elemen', elementId],
    ['UID', teks(head.uid) || '—'],
    ['Tautan (link)', teks(head.link) || 'Model host (tanpa tautan)'],
    ['Level', teks(head.level) || '—'],
    ['Zona', teks(head.zone) || '—'],
    ['Kategori', teks(head.category) || '—'],
    ['Famili', teks(head.family) || '—'],
    ['Tipe', typeOf(head) || '—'],
    ['Workset', teks(head.workset) || '—'],
    ['Opsi desain', teks(head.design_option) || '—'],
  ]

  return (
    <div className="rv-props">
      <div className="rv-props-head">
        <strong>ID {elementId}</strong>
        <span className="rv-status" role="status">Status hubungan: {statuses}</span>
      </div>
      <dl className="rv-dl">
        {barisDl.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt>{k}</dt>
            <dd title={v}>{v}</dd>
          </React.Fragment>
        ))}
        <dt>Material (per baris ukur)</dt>
        <dd>{materials.length ? materials.join(' · ') : '—'}</dd>
        <dt>Kelompok RAB</dt>
        <dd>
          {groupIds.length
            ? groupIds.map((id) => {
                const g = groupsById.get(id)
                return g
                  ? `${g.typeName || id}${g.level ? ' · ' + g.level : ''} · ${fields[g.method || ''] || g.method || ''} · ${fmt(typeof g.qty === 'number' ? g.qty : null)} ${g.unit || ''} (${g.count ?? '—'} elemen)${g.linked ? ' · sudah di RAB' : ''}`
                  : id
              }).join(' | ')
            : 'Belum terkait'}
        </dd>
      </dl>

      <h4>Kuantitas elemen ini</h4>
      <div className="rv-scroll rv-props-scroll">
        <table aria-label={'Kuantitas elemen ' + elementId}>
          <thead><tr><th>Metode</th><th className="rv-num">Nilai</th><th>Satuan</th><th>Dasar ukur</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const q = nilai(r)
              const picked = pickedRowKeys.has(rowKey(r as any))
              return (
                <tr key={i} className={picked ? 'rv-picked' : ''}>
                  <td>{fields[teks(r.method)] || teks(r.method) || '—'}{teks(r.material) ? <small>{teks(r.material)}</small> : null}</td>
                  <td className="rv-num">{q === null ? 'Periksa' : fmt(q)}</td>
                  <td>{teks(r.unit) || '—'}</td>
                  <td>{teks(r.basis) || 'Dasar ukur tidak tersedia'}</td>
                  <td>{boolStale(r) ? 'Kedaluwarsa' : q === null ? 'Periksa — nilai tidak tersedia' : picked ? 'Tercentang ke RAB' : 'Ada nilai'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h4>Pratinjau pemetaan hasil</h4>
      <p className="rv-props-note">Satu elemen dapat menghasilkan beberapa jenis pengukuran/pekerjaan. Ringkasan ini adalah pratinjau sebelum “Gunakan pilihan ke RAB”; nilai belum diperbarui ke BoQ.</p>
      <div className="rv-scroll rv-props-scroll">
        <table aria-label={'Pratinjau pemetaan hasil elemen ' + elementId}>
          <thead><tr><th>Metode + bahan</th><th className="rv-num">Jumlah elemen ini</th><th>Baris</th><th>Periksa</th></tr></thead>
          <tbody>
            {ringkas.map((g, i) => (
              <tr key={i}>
                <td>{fields[g.method] || g.method || '—'}{g.material ? <small>{g.material}</small> : null}</td>
                <td className="rv-num">{g.qty === null ? '—' : fmt(g.qty) + ' ' + (g.unit || '')}</td>
                <td>{g.count}</td>
                <td>{g.review ? g.review + ' baris tanpa nilai' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button type="button" className="sbtn orange" onClick={onTraceBoq}>Telusuri di RAB</button>
    </div>
  )
}
