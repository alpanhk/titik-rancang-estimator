// Panel tinjauan biaya untuk Ringkasan proyek (R7). Komponen presentasional
// tanpa hook dan tanpa hitung uang: semua nominal berasal dari review
// (costReview.ts) yang mencontoh state mesin Rust.
import { formatRupiah } from './money.ts'
import type { TinjauanBiaya } from './costReview.ts'

const persen = (v: number) => Number(v).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%'
const uang = (v: number | null) => (v === null ? '—' : formatRupiah(v))

export default function CostReviewPanel({ review, onGo }: {
  review: TinjauanBiaya
  onGo: (halaman: number, route?: Record<string, unknown>) => void
}) {
  const r = review
  const temuan = r.jumlahMasalahMesin + r.jumlahPeringatan
  return (
    <section className="panel ws-pad cost-review-panel" aria-label="Tinjauan biaya">
      <div className="panel-kicker"><span className="orange-rule" />TINJAUAN BIAYA · SEBELUM EKSPOR</div>
      <h2>Pratinjau biaya menurut mesin</h2>
      <p role="status"><strong>{r.labelStatus}</strong>
        {r.jumlahPekerjaanWajib > 0 && <> · {r.jumlahPekerjaanWajib} pekerjaan wajib dilengkapi</>}
        {temuan > 0 && <> · {temuan} temuan mesin/peringatan</>}
      </p>
      <dl className="data-lines">
        <div><dt>Biaya langsung (mesin Rust)</dt><dd>{uang(r.direct)}</dd></div>
        <div><dt>Total estimasi (mesin Rust)</dt><dd>{uang(r.total)}</dd></div>
        <div><dt>Markup rekap, SMKK, pajak &amp; pembulatan</dt><dd>{uang(r.selisihTotalDirect)}</dd></div>
        <div><dt>Harga langsung</dt><dd>{r.jumlahLangsung} pekerjaan · {uang(r.subtotalLangsung)}</dd></div>
        <div><dt>AHSP terhubung</dt><dd>{r.jumlahAhsp} pekerjaan · {uang(r.subtotalAhsp)}</dd></div>
        {r.jumlahAhspTidakDitemukan > 0 && <div><dt>AHSP tidak ditemukan</dt><dd>{r.jumlahAhspTidakDitemukan} pekerjaan · {uang(r.subtotalAhspTidakDitemukan)}</dd></div>}
        <div><dt>Di luar dasar pajak ([NONPPN])</dt><dd>{r.jumlahDiLuarDasarPajak} pekerjaan · {uang(r.nilaiDiLuarDasarPajak)}</dd></div>
        <div><dt>Profil tarif proyek</dt><dd>{`Pajak ${persen(r.profil.tax)} · Biaya umum rekap ${persen(r.profil.overhead)} + keuntungan ${persen(r.profil.profit)} · SMKK ${uang(r.profil.smkk)} · Pembulatan ${uang(r.profil.rounding)}${r.profil.rounding > 0 ? (r.profil.roundDown ? ' (turun)' : ' (terdekat)') : ' (nonaktif)'}`}</dd></div>
        <div><dt>TKDN manual</dt><dd>{`${r.tkdn.status} — ${r.tkdn.pesan}`}</dd></div>
      </dl>
      <p className="recent-note">Nominal adalah tampilan ulang dari mesin Rust dan tidak dihitung ulang di layar ini. Selisih total terhadap biaya langsung memuat markup rekap, SMKK, pajak, dan pembulatan sekaligus; pengecualian [NONPPN] hanya mengurangi dasar pajak menurut mesin.</p>
      {r.jumlahPekerjaanWajib > 0 && (
        <>
          <h3>Wajib dilengkapi{r.contohWajib.length < r.jumlahPekerjaanWajib ? ` — menampilkan ${r.contohWajib.length} pertama dari ${r.jumlahPekerjaanWajib}` : ''}</h3>
          <ul className="cost-review-wajib">
            {r.contohWajib.map((w) => (
              <li key={w.id || w.code}>
                <span><strong>{w.code}</strong>{w.name ? ` · ${w.name}` : ''}<small>{w.alasan.join(' ')}</small></span>
                <button type="button" className="sbtn" onClick={() => onGo(w.tujuan.halaman, w.tujuan.route)}>{w.tujuan.label} →</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {r.jumlahPekerjaanWajib === 0 && temuan > 0 && (
        <div className="ws-actions"><span>{temuan} temuan mesin/peringatan masih aktif.</span><button type="button" className="sbtn" onClick={() => onGo(5, { tab: 1 })}>Buka pemeriksaan</button></div>
      )}
      {!r.dataMesinTersedia && <p className="ws-issue" role="alert">Data mesin biaya belum tersedia. Muat ulang proyek sebelum menafsirkan total apa pun di halaman ini.</p>}
    </section>
  )
}
