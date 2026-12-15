// Uji R5-Audit terhadap modul produksi studio/WbsModel.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  auditRingkasan, hasNonppn, parseAhspSource, isPaketPerluDipecah, parseItemBadges,
} from '../../studio/WbsModel.ts'

const items = [
  { group: 'Lampung Selatan > Serbaguna > Paket', unit: 'LS', analysis: '', price: 600, source: 'RKP SELATAN!D14 → REKAP!E12 → STR!E5 [PERLU VERIFIKASI]', details: [{ qty: 1 }] },
  { group: 'Lampung Selatan > Serbaguna > Arsitektur', unit: 'LS', analysis: '', price: 400, source: 'RKP SELATAN!D40 [NONPPN]', details: [{ qty: 1 }] },
  { group: 'Lampung Tengah > Asrama > Paket', unit: 'LS', analysis: '', price: 300, source: 'RKP TENGAH!D20', details: [{ qty: 1 }] },
  { group: 'Lampung Tengah > Asrama > Arsitektur', unit: 'm²', analysis: '3.7.1', price: 0, source: 'AHSP 3.7.1 · RAB!B9', details: [{ qty: 10 }] },
]
const computed = [
  { qty: 1, amount: 600 },
  { qty: 1, amount: 400 },
  { qty: 0, amount: 0 },
  { qty: 10, amount: 500 },
]
const fin = { profit: 0, overhead: 0, smkk: 0, tax: 11, rounding: 0, roundDown: false }

test('ringkasan audit: D, NONPPN PLN, dasar pajak, pajak, jumlah+pajak', () => {
  const a = auditRingkasan(items, computed, fin)
  assert.equal(a.direct, 1500)
  assert.equal(a.subtotal, 1500)
  assert.equal(a.nonppnDirect, 400)
  assert.equal(a.nonppnCount, 1)
  assert.equal(a.taxBase, 1100)
  assert.equal(a.taxAmount, 121)
  assert.equal(a.grandTotal, 1621)
  assert.equal(a.rincian, 1)
  assert.equal(a.perluVerifikasi, 3)
  assert.equal(a.cekUraianSatuan, 1)
  assert.equal(a.paketRupiah, 1000)
  assert.ok(Math.abs(a.paketPersen - (1000 / 1500) * 100) < 1e-9, String(a.paketPersen))
})

test('markup dan SMKK mengikuti kontrak Rust (pengecualian sesudah markup)', () => {
  const a = auditRingkasan(items, computed, { profit: 10, overhead: 0, smkk: 100, tax: 10, rounding: 0, roundDown: false })
  const dekat = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} != ${y}`)
  dekat(a.subtotal, 1750) // 1500*1.1+100
  dekat(a.taxBase, 1350) // 1750-400
  dekat(a.taxAmount, 135)
  dekat(a.grandTotal, 1885)
  const r = auditRingkasan(items, computed, { profit: 10, overhead: 0, smkk: 100, tax: 10, rounding: 1000, roundDown: false })
  assert.equal(r.grandTotal, 2000)
  // Dengan markup/SMKK, sesudah pajak per wilayah tidak dialokasikan mengarang.
  assert.equal(r.perWilayah[0].afterTax, null)
})

test('per wilayah: terukur vs total, LS, harga langsung tidak disamakan', () => {
  const a = auditRingkasan(items, computed, fin)
  const ls = a.perWilayah.find((w) => w.wilayah === 'Lampung Selatan')
  const lt = a.perWilayah.find((w) => w.wilayah === 'Lampung Tengah')
  // Proyek memuat penanda AHSP (item D), jadi measured = rincian berpenanda,
  // bukan semua qty>0: agregat LS tidak boleh disebut terukur.
  assert.deepEqual(
    { t: ls.totalItems, m: ls.measured, ag: ls.agregat, d: ls.direct, n: ls.nonppnCount, hp: ls.directPriceCount, lsc: ls.lsCount, lsm: ls.lsMeasured },
    { t: 2, m: 0, ag: 2, d: 1000, n: 1, hp: 2, lsc: 2, lsm: 2 },
  )
  assert.deepEqual(
    { t: lt.totalItems, m: lt.measured, ag: lt.agregat, d: lt.direct, hp: lt.directPriceCount, lsc: lt.lsCount, lsm: lt.lsMeasured },
    { t: 2, m: 1, ag: 1, d: 500, hp: 1, lsc: 1, lsm: 0 },
  )
  // Sebelum/sesudah pajak per wilayah persis tanpa markup/SMKK (fin utama).
  assert.equal(ls.beforeTax, 1000)
  assert.equal(ls.afterTax, 1066)
  assert.equal(lt.beforeTax, 500)
  assert.equal(lt.afterTax, 555)
  assert.deepEqual(a.ls, { measured: 2, total: 2 }) // headline prefer Lampung Selatan
})

test('paket perlu dipecah: flag LS qty=1 termasuk disiplin teragregasi; label saja ditolak', () => {
  assert.equal(isPaketPerluDipecah(items[0]), true)
  // Disiplin teragregasi (Arsitektur LS qty=1) juga paket perlu dipecah.
  assert.equal(isPaketPerluDipecah(items[1]), true)
  assert.equal(isPaketPerluDipecah(items[2]), true)
  assert.equal(isPaketPerluDipecah(items[3]), false)
  // Label Paket tanpa flag LS qty=1 tidak diterima.
  assert.equal(isPaketPerluDipecah({ group: 'Lampung Selatan > X > Paket', unit: 'm²', details: [{ qty: 1 }] }), false)
  assert.equal(isPaketPerluDipecah({ group: 'Lampung Selatan > X > Paket', unit: 'LS', details: [{ qty: 5 }] }), false)
  assert.equal(isPaketPerluDipecah({ group: 'Lampung Selatan > X > Struktur', unit: 'LS', qty: 1 }), true)
  // Rincian asli berpenanda AHSP tidak disebut paket walau LS qty=1.
  assert.equal(isPaketPerluDipecah({ group: 'Lampung Selatan > X > Arsitektur', unit: 'LS', details: [{ qty: 1 }], source: 'RKP SELATAN!D14 → REKAP!E12 → STR!G20/H20 · AHSP 3.7.1 · Lampung Selatan' }), false)
  assert.equal(hasNonppn('RKP SELATAN!D40 [NONPPN]'), true)
  assert.equal(hasNonppn('x[NONPPN]y'), false)
  assert.equal(hasNonppn('[NONPPN]ABC'), false)
  assert.equal(hasNonppn('[nonppn]'), false)
})

test('kode AHSP di sumber ditemukan, referensi sel bukan kode', () => {
  assert.equal(parseAhspSource(items[3].source), '3.7.1')
  assert.equal(parseAhspSource(items[0].source), '')
  assert.equal(parseAhspSource('AHSP CK-2210 · RAB!B9'), 'CK-2210')
  // Format sumber impor Lampung terbaru: penanda AHSP pada baris terukur.
  assert.equal(parseAhspSource('RKP SELATAN!D14 → REKAP!E12 → STR!G20/H20 · AHSP 3.7.1 · Lampung Selatan'), '3.7.1')
  // Desimal formula dan referensi sel bukan kode AHSP.
  assert.equal(parseAhspSource('RKP SELATAN!D14 (D14*1.11)'), '')
  assert.equal(parseAhspSource("RKP SELATAN!D14 ('(S) VIII. REKAP SG'!$F$18*1.11)"), '')
  const b = parseItemBadges(items[3])
  assert.equal(b.ahspSumber, '3.7.1')
  assert.equal(b.hargaLangsung, false)
})
