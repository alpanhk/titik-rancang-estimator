// R11 Rules: panel "Aturan ukur" bertahap di atas fungsi asli QuickTakeoff.
// Panel ini HANYA mencentang pilihan (peta) setelah pratinjau + persetujuan
// baru; penyimpanan ke RAB tetap lewat Tinjau RAB → Simpan ke RAB yang ada.
import React, { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { formatRupiah, parseRupiah } from './money.ts'
import { labelMetode } from './quickState.ts'
import {
  KRITERIA_KOSONG, bacaPreset, hapusPreset, nilaiAturan, opsiKriteria, ringkasanKriteria,
  simpanPreset, storagePreset, type JenisHargaAturan, type KriteriaAturan, type PresetAturan, type PilihanAturan,
} from './RuleDesk.ts'
import './RuleDesk.css'

const fmtQty = (n: any) => Number.isFinite(n) ? Number(n).toLocaleString('id-ID', { maximumFractionDigits: 4 }) : '—'
const BATAS_TAMPIL = 40

export default function RuleDesk({ groups, peta, sumberAHSP, kodeProyek, daftarWbs, sibuk, onTerapkan, onTutup }: any) {
  const list: any[] = groups ?? [], sumber: any[] = sumberAHSP ?? []
  const [kriteria, setKriteria] = useState<KriteriaAturan>(KRITERIA_KOSONG)
  const [jenis, setJenis] = useState<JenisHargaAturan>('draf')
  const [kodeAhsp, setKodeAhsp] = useState('')
  const [hargaLangsung, setHargaLangsung] = useState('')
  const [wbsTujuan, setWbsTujuan] = useState('')
  const [namaPreset, setNamaPreset] = useState('')
  const [setuju, setSetuju] = useState(false)
  const [pesan, setPesan] = useState('')
  const [presets, setPresets] = useState<PresetAturan[]>(() => bacaPreset(storagePreset(), kodeProyek || ''))

  // Persetujuan tidak pernah bertahan lintas muatan data baru.
  useEffect(() => { setSetuju(false) }, [groups])
  useEffect(() => { setPresets(bacaPreset(storagePreset(), kodeProyek || '')); setSetuju(false) }, [kodeProyek])

  const opsi = useMemo(() => opsiKriteria(list), [list])
  const penilaian = useMemo(
    () => nilaiAturan(list, peta || {}, kriteria, { jenis, kodeAhsp, hargaLangsung, sumberAHSP: sumber, wbsTujuan }),
    [list, peta, kriteria, jenis, kodeAhsp, hargaLangsung, sumber, wbsTujuan],
  )
  const opsiAhsp = useMemo(
    () => kriteria.satuan ? sumber.filter((a: any) => a.unit && String(a.unit).toLowerCase().replace('²', '2').replace('³', '3') === kriteria.satuan.toLowerCase().replace('²', '2').replace('³', '3')).sort((a: any, b: any) => String(a.code).localeCompare(String(b.code))) : [],
    [sumber, kriteria.satuan],
  )
  const wbsOpsi = useMemo(() => {
    const dasar = [...new Set<string>(daftarWbs ?? [])]
    return wbsTujuan && !dasar.includes(wbsTujuan) ? [...dasar, wbsTujuan] : dasar
  }, [daftarWbs, wbsTujuan])
  const elemen = penilaian.cocok.reduce((s, c) => s + c.count, 0)
  const hargaLangsungAngka = jenis === 'langsung' ? parseRupiah(hargaLangsung.trim()) : null
  const selisihWbs = [...new Set(penilaian.cocok.filter((c) => c.selisihWbs).map((c) => c.kategori))]

  const ubahKriteria = (patch: Partial<KriteriaAturan>) => { setKriteria((s) => ({ ...s, ...patch })); setSetuju(false); setPesan('') }
  const pilihMetode = (nilaiKod: string) => {
    if (!nilaiKod) { ubahKriteria({ metode: '', satuan: '' }); return }
    const pisah = nilaiKod.lastIndexOf('|')
    ubahKriteria({ metode: nilaiKod.slice(0, pisah), satuan: nilaiKod.slice(pisah + 1) })
  }
  const terapkan = () => {
    if (!setuju || sibuk || penilaian.kesalahan.length || !penilaian.cocok.length) return
    const pilihan: PilihanAturan[] = penilaian.cocok.map((c) => ({
      id: c.id,
      analysis: jenis === 'ahsp' ? kodeAhsp.trim() : '',
      price: jenis === 'langsung' ? hargaLangsung.trim() : '',
    }))
    onTerapkan(pilihan)
    setSetuju(false)
    setPesan(`${pilihan.length} kelompok dicentang ke pilihan. Lanjutkan dengan Tinjau RAB, periksa pratinjau hasilnya, lalu Simpan ke RAB — panel ini tidak menyimpan ke RAB.`)
  }

  const simpanPresetKlik = () => {
    const nama = namaPreset.trim()
    if (!kodeProyek) { setPesan('Proyek tanpa kode: preset tidak disimpan agar tidak tercampur antarproyek.'); return }
    if (!nama) { setPesan('Isi nama preset terlebih dahulu.'); return }
    if (!Object.values(kriteria).some(Boolean)) { setPesan('Pilih minimal satu kriteria kelompok sebelum menyimpan preset.'); return }
    const ok = simpanPreset(storagePreset(), {
      nama, proyek: String(kodeProyek), kriteria,
      kodeAhsp: jenis === 'ahsp' ? kodeAhsp.trim() : '', // harga langsung & kuantitas sengaja TIDAK disimpan
      wbsTujuan,
    })
    setPesan(ok ? `Preset "${nama}" tersimpan untuk proyek ini (hanya kriteria; tanpa kuantitas/harga).` : 'Preset gagal disimpan — penyimpanan lokal tidak tersedia atau batas 50 preset tercapai.')
    if (ok) { setPresets(bacaPreset(storagePreset(), kodeProyek)); setNamaPreset('') }
  }

  const pakaiPreset = (p: PresetAturan) => {
    setKriteria({ ...p.kriteria }); setWbsTujuan(p.wbsTujuan); setHargaLangsung(''); setSetuju(false)
    if (p.kodeAhsp) {
      const ada = sumber.some((a: any) => a.code === p.kodeAhsp)
      setJenis(ada ? 'ahsp' : 'draf'); setKodeAhsp(ada ? p.kodeAhsp : '')
      setPesan(ada
        ? `Preset "${p.nama}" dimuat. Periksa pratinjau terhadap data sekarang dan setujui ulang sebelum menerapkan.`
        : `Preset "${p.nama}" dimuat, tetapi AHSP ${p.kodeAhsp} tidak ada pada sumber aktif — dipasang sebagai Draf. Periksa sebelum menerapkan.`)
    } else {
      setJenis('draf'); setKodeAhsp('')
      setPesan(`Preset "${p.nama}" dimuat sebagai Draf. Harga langsung tidak disimpan di preset — isi ulang bila diperlukan. Periksa pratinjau dan setujui ulang.`)
    }
  }
  const hapusPresetKlik = (p: PresetAturan) => {
    if (hapusPreset(storagePreset(), kodeProyek, p.nama)) { setPresets(bacaPreset(storagePreset(), kodeProyek)); setPesan(`Preset "${p.nama}" dihapus dari proyek ini.`) }
    else setPesan('Preset gagal dihapus — penyimpanan lokal tidak tersedia.')
  }

  const pilih = (label: string, nilai: string, set: (v: string) => void, opsiList: string[]) => (
    <label key={label}>{label}<select aria-label={label} value={nilai} onChange={(e) => set(e.target.value)}>
      <option value="">Semua</option>{opsiList.map((o) => <option key={o} value={o}>{o}</option>)}
    </select></label>
  )

  return <section className="rule-desk" aria-label="Aturan ukur">
    <div className="rd-head">
      <div><h3>Aturan ukur</h3><small>Pilih kelompok nyata dari data Revit, periksa pratinjau, lalu centang ke pilihan. Panel ini tidak menyimpan ke RAB.</small></div>
      <button type="button" className="sbtn" onClick={onTutup}><X size={14} /> Tutup</button>
    </div>

    <div className="rd-step">
      <h4>Preset proyek ini</h4>
      <p>Hanya kriteria kelompok, kode AHSP, dan tujuan WBS yang disimpan — bukan kuantitas atau harga lama. Setiap pemakaian wajib pratinjau dan persetujuan baru.</p>
      <div className="rd-grid">
        <label>Nama preset<input aria-label="Nama preset" placeholder="Mis. Lantai keramik m2" value={namaPreset} onChange={(e) => setNamaPreset(e.target.value)} /></label>
        <button type="button" className="sbtn" disabled={sibuk} onClick={simpanPresetKlik}>Simpan preset</button>
      </div>
      {presets.length > 0 && <div className="rd-list">{presets.map((p) => <div className="rd-row" key={p.nama}>
        <span><b>{p.nama}</b><small>{ringkasanKriteria(p.kriteria)}{p.kodeAhsp ? ` · AHSP ${p.kodeAhsp}` : ' · Draf'}{p.wbsTujuan ? ` · WBS ${p.wbsTujuan}` : ''}</small></span>
        <span><button type="button" className="sbtn" disabled={sibuk} onClick={() => pakaiPreset(p)}>Pakai</button>{' '}<button type="button" className="sbtn" disabled={sibuk} onClick={() => hapusPresetKlik(p)}>Hapus</button></span>
      </div>)}</div>}
      {!kodeProyek && <p className="rd-warn">Proyek tanpa kode — preset dinonaktifkan agar tidak tercampur antarproyek.</p>}
    </div>

    {!list.length
      ? <p className="rd-warn" role="alert">Belum ada kelompok dari Revit. Ambil data dahulu (Sesi terbaru / Buka data Revit), baru aturan dapat dipilih dari data nyata.</p>
      : <>
        <div className="rd-step">
          <h4>1 · Kelompok sumber</h4>
          <div className="rd-grid">
            {pilih('Kategori', kriteria.kategori, (v) => ubahKriteria({ kategori: v }), opsi.kategori)}
            {pilih('Tipe', kriteria.tipe, (v) => ubahKriteria({ tipe: v }), opsi.tipe)}
            {pilih('Level', kriteria.level, (v) => ubahKriteria({ level: v }), opsi.level)}
          </div>
        </div>

        <div className="rd-step">
          <h4>2 · Metode ukur dan satuan</h4>
          <div className="rd-grid">
            <label>Metode dan satuan (dari data)<select aria-label="Metode dan satuan" value={kriteria.metode ? `${kriteria.metode}|${kriteria.satuan}` : ''} onChange={(e) => pilihMetode(e.target.value)}>
              <option value="">Semua metode/satuan</option>
              {opsi.metode.map((m) => <option key={`${m.method}|${m.unit}`} value={`${m.method}|${m.unit}`}>{labelMetode(m.method)}{m.unit ? ` · ${m.unit}` : ''}</option>)}
            </select></label>
          </div>
          <small>Pasangan di atas adalah metode/satuan yang benar-benar ada pada kelompok sekarang — tidak ada metode karangan atau konversi satuan diam-diam.</small>
        </div>

        <div className="rd-step">
          <h4>3 · Harga</h4>
          <div className="rd-grid">
            <label>Jenis harga<select aria-label="Jenis harga" value={jenis} onChange={(e) => { setJenis(e.target.value as JenisHargaAturan); setSetuju(false); }}>
              <option value="ahsp">Kode AHSP yang ada</option><option value="langsung">Harga langsung (isi baru)</option><option value="draf">Draf tanpa harga</option>
            </select></label>
            {jenis === 'ahsp' && <label>Kode AHSP<select aria-label="Kode AHSP" value={kodeAhsp} onChange={(e) => { setKodeAhsp(e.target.value); setSetuju(false) }}>
              <option value="">{kriteria.satuan ? 'Pilih AHSP bersatuan cocok' : 'Pilih metode/satuan dahulu'}</option>
              {opsiAhsp.map((a: any) => <option key={a.code} value={a.code}>{a.code} · {a.name || ''} · {a.unit}</option>)}
            </select></label>}
            {jenis === 'langsung' && <label>Harga langsung (Rp/satuan, baru)<input aria-label="Harga langsung" inputMode="decimal" placeholder="Isi ulang tiap pemakaian" value={hargaLangsung} onChange={(e) => { setHargaLangsung(e.target.value); setSetuju(false) }} /></label>}
          </div>
          {jenis === 'ahsp' && <small>Hanya AHSP dari sumber aktif yang bersatuan sama dengan kelompok yang akan dicentang; sisanya ditolak di pratinjau dengan alasan satuan.</small>}
          {jenis === 'langsung' && <small>Harga ini tidak disimpan di preset dan tidak diambil dari pilihan lama.</small>}
        </div>

        <div className="rd-step">
          <h4>4 · Tujuan kelompok WBS</h4>
          <div className="rd-grid">
            <label>Tujuan WBS<select aria-label="Tujuan kelompok WBS" value={wbsTujuan} onChange={(e) => { setWbsTujuan(e.target.value); setSetuju(false) }}>
              <option value="">Ikuti kategori kelompok (hasil backend)</option>
              {wbsOpsi.map((w) => <option key={w} value={w}>{w}{!(daftarWbs ?? []).includes(w) ? ' (tidak ada di RAB saat ini)' : ''}</option>)}
            </select></label>
          </div>
          <small>Backend menempatkan item hasil ambil pada kelompok = kategori. Tujuan WBS di sini adalah sasaran preset; bila berbeda, pindahkan di WBS setelah simpan — panel tidak memindahkannya diam-diam.</small>
        </div>

        <div className="rd-step">
          <h4>5 · Pratinjau penerapan</h4>
          <p aria-live="polite"><b>{penilaian.cocok.length} kelompok</b> cocok · {elemen} elemen{penilaian.tidakCocokKriteria > 0 ? ` · ${penilaian.tidakCocokKriteria} di luar kriteria` : ''}{penilaian.ditolak.length > 0 ? ` · ${penilaian.ditolak.length} ditolak guard` : ''}</p>
          {penilaian.perUnit.length > 0 && <p>{penilaian.perUnit.map((u) => `${fmtQty(u.qty)} ${u.unit || '—'} (${u.grup} kelompok)`).join('   ·   ')}</p>}
          {penilaian.kesalahan.map((k) => <p className="rd-warn" role="alert" key={k}>{k}</p>)}
          {selisihWbs.length > 0 && <p className="rd-warn">Tujuan WBS berbeda dari kategori hasil backend untuk: {selisihWbs.join(', ')}. Item akan tersimpan di kategori tersebut; sesuaikan di WBS setelah simpan bila perlu.</p>}
          <div className="rd-list">
            {penilaian.cocok.slice(0, BATAS_TAMPIL).map((c) => <div className="rd-row" key={c.id}>
              <span><b>{c.nama}</b><small>{[c.kategori, c.tipe, c.level].filter(Boolean).join(' · ')}{c.alternatif ? ' · Alternatif (bukan utama)' : ''}{c.subset ? ' · Subset per elemen dipertahankan' : ''}</small>
                {c.issues.length > 0 && <small className="rd-warn-inline">{c.issues.join(' ')}</small>}</span>
              <strong>{fmtQty(c.qty)} {c.satuan || '—'}<small>{c.count} elemen{hargaLangsungAngka ? ` · ${formatRupiah(hargaLangsungAngka * c.qty)}` : ''}</small></strong>
            </div>)}
            {penilaian.cocok.length > BATAS_TAMPIL && <p>Menampilkan {BATAS_TAMPIL} dari {penilaian.cocok.length} kelompok cocok — yang dicentang tetap seluruhnya sesuai pratinjau ini. Persempit kriteria bila perlu memeriksa satu per satu.</p>}
            {!penilaian.cocok.length && <p>Tidak ada kelompok yang lolos. Periksa kriteria, satuan, dan alasan penolakan di bawah.</p>}
          </div>
          {penilaian.ditolak.length > 0 && <details><summary>{penilaian.ditolak.length} kelompok ditolak guard (tidak dicentang)</summary>
            <div className="rd-list">{penilaian.ditolak.slice(0, BATAS_TAMPIL).map((d, i) => <div className="rd-row" key={i}><span><b>{d.nama}</b></span><small>{d.alasan}</small></div>)}</div></details>}
        </div>

        <div className="rd-foot">
          <label className="rd-agree"><input type="checkbox" checked={setuju} disabled={!penilaian.cocok.length || !!penilaian.kesalahan.length} onChange={(e) => setSetuju(e.target.checked)} /> Saya sudah memeriksa pratinjau aturan ini.</label>
          <button type="button" className="sbtn orange" disabled={sibuk || !setuju || !penilaian.cocok.length || !!penilaian.kesalahan.length} onClick={terapkan}>Terapkan ke pilihan</button>
        </div>
      </>}
    {pesan && <p className="rd-msg" role="status">{pesan}</p>}
    <small className="rd-note">Menerapkan hanya mencentang kelompok pada daftar. Kuantitas, satuan, dan harga divalidasi ulang oleh Tinjau RAB backend sebelum Simpan ke RAB.</small>
  </section>
}
