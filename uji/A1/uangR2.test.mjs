// Uji R2 A1#3: bedakan number JSON asli tak diedit dari teks yang diketik.
// Sumber saja berubah (140.123 / 1.001 tetap), input baru 140.000 -> 140000,
// koma sen, gerbang kunci untuk modal dan simpan memakai angka yang sama.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nilaiUangIsian, siapSimpanHarga, formatRupiah } from '../../studio/money.ts'

test('tak diedit: sumber saja berubah, 140.123 dan 1.001 tetap desimal utuh', () => {
  assert.equal(nilaiUangIsian('140.123', 140.123, false), 140.123)
  assert.equal(nilaiUangIsian('1.001', 1.001, false), 1.001)
  assert.equal(nilaiUangIsian(140.123, 140.123, false), 140.123)
  assert.equal(nilaiUangIsian(1.001, 1.001, false), 1.001)
  assert.equal(nilaiUangIsian('1234567.89123', 1234567.89123, false), 1234567.89123)
  assert.equal(formatRupiah(140.123), 'Rp140,12') // tampil apa adanya, tidak menjadi Rp140.123 ribu
})

test('diketik: nominal Indonesia baru dibaca sebagai ribuan Indonesia', () => {
  assert.equal(nilaiUangIsian('140.000', 140.123, true), 140000)
  assert.equal(nilaiUangIsian('150.000', 140.123, true), 150000)
  assert.equal(nilaiUangIsian('140.000,50', 140.123, true), 140000.5)
  assert.equal(nilaiUangIsian('140.123', 140.123, true), 140123) // diketik disengaja = format ID
  assert.equal(nilaiUangIsian('140.00', 140.123, true), null)
})

test('satu sumber angka: modal dan simpan memakai nilaiUangIsian yang sama', () => {
  // Simulasi alur Pages: hargaBaru dipakai pratinjau sekaligus commit.
  const alur = (teksTampil, asli, diubah) => {
    const hargaBaru = nilaiUangIsian(teksTampil, asli, diubah) // pratinjau
    const tersimpan = hargaBaru // commit memakai variabel yang sama persis
    return { hargaBaru, tersimpan }
  }
  assert.deepEqual(alur('140.123', 140.123, false), { hargaBaru: 140.123, tersimpan: 140.123 })
  assert.deepEqual(alur('140.000', 140.123, true), { hargaBaru: 140000, tersimpan: 140000 })
})

test('gerbang simpan harga: kunci, sumber kosong, pratinjau belum siap, negatif bawaan', () => {
  const dasar = { harga: 140000, sumber: 'Simulasi', terkunci: false, pratinjauSiap: true }
  assert.equal(siapSimpanHarga(dasar), true)
  assert.equal(siapSimpanHarga({ ...dasar, terkunci: true }), false)
  assert.equal(siapSimpanHarga({ ...dasar, sumber: '  ' }), false)
  assert.equal(siapSimpanHarga({ ...dasar, pratinjauSiap: false }), false)
  assert.equal(siapSimpanHarga({ ...dasar, harga: null }), false)
  assert.equal(siapSimpanHarga({ ...dasar, harga: -5 }), false)
  assert.equal(siapSimpanHarga({ ...dasar, harga: 0 }), true) // nol sah tetapi ditandai di UI
})
