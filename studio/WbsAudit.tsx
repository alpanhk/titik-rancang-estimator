import React, { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { auditRingkasan, type FinansialProyek } from './WbsModel'

const rp = (n: number) =>
  Number.isFinite(n) ? `Rp${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}` : 'Rp—'

export default function WbsAudit({
  items, computed, fin, totalState, onSelectWilayah,
  paketAktif, onTogglePaket, sumberQ, onSumberQ, paketCount,
  cekAktif, onToggleCek,
}: any) {
  const a = useMemo(
    () => auditRingkasan(items || [], computed || [], fin as FinansialProyek),
    [items, computed, fin?.profit, fin?.overhead, fin?.smkk, fin?.tax, fin?.rounding, fin?.roundDown],
  )
  const selisih = typeof totalState === 'number' && Number.isFinite(totalState) ? a.grandTotal - totalState : null
  const [ciut, setCiut] = useState(false)
  if (!items?.length) return null
  return (
    <section className="waudit" aria-label="Ringkasan audit dan sumber">
      <div className="waudit-head">
        <strong>Audit impor per lokasi</strong>
        <span className="waudit-note">Pajak dihitung dari tarif proyek; item di luar dasar pajak tetap masuk subtotal.</span>
        <button type="button" className="sbtn" aria-expanded={!ciut} onClick={() => setCiut(!ciut)}>{ciut ? 'Tampilkan' : 'Ciutkan'}</button>
      </div>
      {!ciut && <>
      <div className="waudit-grid">
        <div><span>Subtotal langsung D (sebelum pajak)</span><b>{rp(a.direct)}</b></div>
        <div><span>Di luar dasar pajak</span><b>−{rp(a.nonppnDirect)} · {a.nonppnCount} item</b></div>
        <div><span>Dasar pajak</span><b>{rp(a.taxBase)}</b></div>
        <div><span>Pajak ({fin?.tax ?? 0}%)</span><b>{rp(a.taxAmount)}</b></div>
        <div className="waudit-total"><span>Jumlah + pajak</span><b>{rp(a.grandTotal)}</b></div>
        <div>
          <span>Selisih thd. total proyek</span>
          <b>{selisih === null ? 'tidak tersedia' : `${selisih > 0 ? '+' : ''}${rp(selisih)}`}</b>
        </div>
        <div>
          <span>Rincian impor</span>
          <b>{a.rincian} item</b>
        </div>
        <div>
          <span>Paket belum terurai</span>
          <b>{a.perluVerifikasi} item · {rp(a.paketRupiah)} ({a.paketPersen.toLocaleString('id-ID', { maximumFractionDigits: 2 })}% dari langsung)</b>
        </div>
      </div>
      <div className="waudit-wilayah">
        {a.perWilayah.map((w: any) => (
          <button
            key={w.wilayah}
            type="button"
            className="wbs-seg waudit-row"
            onClick={() => onSelectWilayah?.(w.wilayah === '(Tanpa wilayah)' ? '' : w.wilayah)}
            title="Saring baris ke wilayah ini"
          >
            <span className="wbs-name">{w.wilayah}</span>
            <span className="wbs-count">
              {w.measured} rincian impor · {w.agregat} paket belum terurai · harga langsung {w.directPriceCount} · di luar dasar pajak {w.nonppnCount}
            </span>
            <span className="wbs-sub" title="Subtotal wilayah sebelum pajak → sesudah pajak">
              {w.afterTax !== null && w.afterTax !== undefined ? `${rp(w.beforeTax)} → ${rp(w.afterTax)}` : rp(w.direct)}
            </span>
          </button>
        ))}
      </div>
      <div className="waudit-sumber">
        <label className="wbs-search">
          <Search size={13} />
          <input
            type="search"
            aria-label="Cari referensi sumber sel"
            placeholder="Cari sumber sel, mis. D40…"
            value={sumberQ || ''}
            onChange={(e) => onSumberQ?.(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="sbtn"
          aria-pressed={!!paketAktif}
          onClick={() => onTogglePaket?.()}
        >
          {paketAktif ? 'Tampilkan semua paket' : `Saring paket yang perlu dipecah (${paketCount ?? 0})`}
        </button>
        <button
          type="button"
          className="sbtn"
          aria-pressed={!!cekAktif}
          onClick={() => onToggleCek?.()}
        >
          {cekAktif ? 'Tampilkan semua cek uraian/satuan' : `Saring cek uraian/satuan (${a.cekUraianSatuan})`}
        </button>
        <span className="waudit-note">
          Harga per wilayah memakai nominal itemnya masing-masing dan tidak disamakan antarwilayah;
          kode AHSP dari sumber tampil pada rincian baris bila tersedia.
        </span>
      </div>
      </>}
    </section>
  )
}
