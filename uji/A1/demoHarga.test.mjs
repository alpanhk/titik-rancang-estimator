// Uji dampak demo A1-01/A1-04 memakai parseRupiah produksi.
// Konstanta demo dari src/engine.rs demo(): TK-01 0,1 x Rp150.000, BH-01 0,25 x harga cat,
// volume pengecatan 30 m2, mobilisasi Rp750.000. Total resmi tetap dihitung Rust
// (cost_preview); uji ini membuktikan jalur teks->angka->dampak yang sama.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRupiah, formatRupiah, formatSelisihRupiah } from '../../studio/money.ts'

const dampakDemo = (hargaCat) => {
  const hsp = 0.1 * 150000 + 0.25 * hargaCat
  return { hsp, total: 750000 + 30 * hsp }
}

test('140.000 terbaca Rp140.000: HSP Rp50.000/m2 dan total demo Rp2.250.000', () => {
  const harga = parseRupiah('140.000')
  assert.equal(harga, 140000)
  assert.equal(formatRupiah(harga), 'Rp140.000')
  const d = dampakDemo(harga)
  assert.equal(d.hsp, 50000)
  assert.equal(d.total, 2250000)
  assert.equal(formatRupiah(d.total), 'Rp2.250.000')
})

test('150.000 menaikkan total ke Rp2.325.000 (selisih +Rp75.000)', () => {
  const sebelum = dampakDemo(parseRupiah('140.000')).total
  const sesudah = dampakDemo(parseRupiah('150.000')).total
  assert.equal(sesudah, 2325000)
  assert.equal(formatSelisihRupiah(sesudah - sebelum), '+Rp75.000')
})

test('ketikan sengaja 140 terbaca Rp140 dengan penurunan Rp1.048.950, tanpa koreksi tebakan', () => {
  const sebelum = dampakDemo(parseRupiah('140.000')).total
  const sesudah = dampakDemo(parseRupiah('140')).total
  assert.equal(sesudah, 1201050)
  assert.equal(formatRupiah(parseRupiah('140')), 'Rp140')
  assert.equal(formatSelisihRupiah(sesudah - sebelum), '-Rp1.048.950')
})
