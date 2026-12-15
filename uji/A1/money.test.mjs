// Uji A1-02/A1-03 terhadap modul produksi studio/money.ts (bukan salinan algoritme).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRupiah, formatRupiah, formatSelisihRupiah, parseAngka, nilaiUangIsian } from '../../studio/money.ts'

test('parseRupiah menerima format Indonesia yang ditentukan', () => {
  const terima = new Map([
    ['140000', 140000],
    ['140.000', 140000],
    ['Rp140.000', 140000],
    ['Rp 140.000', 140000],
    ['Rp 140.000', 140000], // spasi tak terputus di sekitar prefiks
    ['1.234.567,89', 1234567.89],
    ['140000,50', 140000.5],
    ['140', 140], // ketikan sengaja: harus terbaca Rp140, tanpa koreksi tebakan
    ['0', 0],
    ['Rp0', 0],
    ['1.234', 1234],
    [' 140.000 ', 140000],
  ])
  for (const [teks, harap] of terima) assert.equal(parseRupiah(teks), harap, teks)
})

test('parseRupiah menolak bentuk ambigu dan sampah tanpa menebak', () => {
  const tolak = ['', '   ', 'Rp', '-', '-140000', 'Rp-140.000', '1e6', 'Infinity', 'NaN',
    '12.34.567', '140,000.50', '1,234', '140.00', '140rb', 'Rp140rb', '14a0000', '140 000',
    '140.000,500', '1,234,567', '+140000', '9007199254740993']
  for (const teks of tolak) assert.equal(parseRupiah(teks), null, JSON.stringify(teks))
  assert.equal(parseRupiah(140000), null) // tipe salah: number ditangani nilaiUangIsian/parseAngka
})

test('formatRupiah menulis Rp140.000 dan menormalkan nol', () => {
  assert.equal(formatRupiah(140000), 'Rp140.000')
  assert.equal(formatRupiah(2250000), 'Rp2.250.000')
  assert.equal(formatRupiah(1234567.89), 'Rp1.234.567,89')
  assert.equal(formatRupiah(0), 'Rp0')
  assert.equal(formatRupiah(-0), 'Rp0')
  assert.equal(formatRupiah(-75000), '-Rp75.000')
  assert.equal(formatRupiah(NaN), '—')
  assert.equal(formatRupiah(Infinity), '—')
  assert.equal(formatSelisihRupiah(75000), '+Rp75.000')
  assert.equal(formatSelisihRupiah(-1048950), '-Rp1.048.950')
  assert.equal(formatSelisihRupiah(0), 'Rp0')
})

test('parseAngka untuk pengukuran: koma/titik desimal, bukan ribuan', () => {
  assert.equal(parseAngka('0,125'), 0.125)
  assert.equal(parseAngka('0.125'), 0.125)
  assert.equal(parseAngka('1,25'), 1.25)
  assert.equal(parseAngka('1.25'), 1.25)
  assert.equal(parseAngka('-1,5'), -1.5)
  assert.equal(parseAngka(' 2,5 '), 2.5)
  for (const teks of ['', '1.234.567', '1,234,567', '1e3', 'abc', '1 000', '--1'])
    assert.equal(parseAngka(teks), null, JSON.stringify(teks))
})

test('parseAngka tidak mengonversi dua kali nilai JSON number', () => {
  assert.equal(parseAngka(0.125), 0.125)
  assert.equal(parseAngka(1234567.89123), 1234567.89123)
  assert.equal(parseAngka(NaN), null)
  assert.equal(parseAngka(Infinity), null)
})

test('nilaiUangIsian menjaga presisi lama saat field dibuka tanpa diedit', () => {
  assert.equal(nilaiUangIsian(140000, 140000), 140000)
  assert.equal(nilaiUangIsian('140.000', 140000), 140000)
  assert.equal(nilaiUangIsian('140000', 999), 140000)
  assert.equal(nilaiUangIsian('1234567.89', 1234567.89, false), 1234567.89) // R2: belum diubah -> nilai asli persis
  assert.equal(nilaiUangIsian('1234567.89', 1234567.89), null) // R2: diketik -> dibaca ketat sbg rupiah, ditolak
  assert.equal(nilaiUangIsian('140.00', 140000), null) // berubah menjadi ambigu: wajib ditolak, bukan ditebak
  assert.equal(nilaiUangIsian('bukan angka', 1), null)
})
