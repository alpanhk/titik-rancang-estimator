// QA A4-05 (bagian Node): kasus parser uang dari brief A4 terhadap modul
// produksi studio/money.ts. Bukan salinan algoritme produk.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRupiah, formatRupiah, parseAngka } from '../../studio/money.ts'

test('A4-05 uang Indonesia terbaca sebagai nilai penuh', () => {
  assert.equal(parseRupiah('140.000'), 140000)
  assert.equal(parseRupiah('140000'), 140000)
  assert.equal(parseRupiah('140.000,50'), 140000.5)
  assert.equal(parseRupiah('150.000'), 150000)
  assert.equal(parseRupiah('Rp140.000'), 140000)
  assert.equal(parseRupiah('Rp 140.000'), 140000)
  assert.equal(formatRupiah(parseRupiah('140.000')), 'Rp140.000')
})

test('A4-05 ketikan 140 sengaja terbaca Rp140 tanpa koreksi tebakan', () => {
  assert.equal(parseRupiah('140'), 140)
  assert.equal(formatRupiah(140), 'Rp140')
})

test('A4-05 bentuk ambigu dan kosong ditolak', () => {
  for (const teks of ['', '   ', '12.34.567', '140.00', '140,000.50', '1,234', '-140.000', '1e6', 'NaN', 'Rp'])
    assert.equal(parseRupiah(teks), null, JSON.stringify(teks))
})

test('A4-05 angka pengukuran terpisah dari uang', () => {
  assert.equal(parseAngka('0,125'), 0.125)
  assert.equal(parseAngka('0.125'), 0.125)
  assert.equal(parseAngka('1,25'), 1.25)
  // 0,125 sebagai uang bukan format rupiah yang sah (sen maksimal 2 digit).
  assert.equal(parseRupiah('0,125'), null)
  assert.equal(parseAngka(''), null)
})
