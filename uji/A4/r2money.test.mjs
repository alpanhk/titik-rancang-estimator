// QA A4 R2 — P0#3 review: harga JSON asli tak diedit tidak boleh berubah
// 1.000x; teks yang benar-benar diketik dibaca sebagai rupiah Indonesia.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nilaiUangIsian, siapSimpanHarga } from '../../studio/money.ts'

test('R2 tak-diedit: number JSON dan tampilan asli dipertahankan persis', () => {
  assert.equal(nilaiUangIsian(140.123, 140.123), 140.123)
  assert.equal(nilaiUangIsian('140.123', 140.123, false), 140.123)
  assert.equal(nilaiUangIsian('1.001', 1.001, false), 1.001)
  assert.equal(nilaiUangIsian('1234567.89123', 1234567.89123, false), 1234567.89123)
  assert.equal(nilaiUangIsian(140000, 140000, false), 140000)
})

test('R2 diketik: teks baru selalu dibaca Indonesia penuh', () => {
  assert.equal(nilaiUangIsian('140.000', 140.123, true), 140000)
  assert.equal(nilaiUangIsian('140.000', 140000, true), 140000)
  assert.equal(nilaiUangIsian('150.000', 140000, true), 150000)
  assert.equal(nilaiUangIsian('140.000,50', 140000, true), 140000.5)
  assert.equal(nilaiUangIsian('1.001', 1.001, true), 1001)
  assert.equal(nilaiUangIsian('140', 140000, true), 140)
  // Default flag adalah perilaku diketik: parser ketat berlaku.
  assert.equal(nilaiUangIsian('140.000', 140000), 140000)
  assert.equal(nilaiUangIsian('12.34.567', 140000, true), null)
  assert.equal(nilaiUangIsian('', 140000, true), null)
})

test('R2 gerbang simpan harga tunggal modal+commit', () => {
  const base = { harga: 140.123, sumber: 'Uji', terkunci: false, pratinjauSiap: true }
  assert.equal(siapSimpanHarga(base), true)
  assert.equal(siapSimpanHarga({ ...base, terkunci: true }), false)
  assert.equal(siapSimpanHarga({ ...base, pratinjauSiap: false }), false)
  assert.equal(siapSimpanHarga({ ...base, harga: null }), false)
  assert.equal(siapSimpanHarga({ ...base, sumber: '  ' }), false)
  assert.equal(siapSimpanHarga({ ...base, harga: -1 }), false)
})
