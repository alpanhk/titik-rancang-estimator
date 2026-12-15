// Uji A1-05/A1-08 terhadap modul produksi studio/priceHealth.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priceHealth, pekerjaanTerdampakHarga, cariIndeksById, cariIndeksByCode } from '../../studio/priceHealth.ts'

const resources = [
  { code: 'BH-01', name: 'Cat', price: 140000, source: 'Simulasi' },
  { code: 'TK-01', name: 'Pekerja', price: 150000, source: 'Simulasi' },
  { code: 'BH-NOL', name: 'Belum ada harga', price: 0, source: 'Simulasi' },
  { code: 'BH-TANPA-SUMBER', name: 'Tanpa sumber', price: 1000, source: '' },
  { code: 'BH-NEG', name: 'Negatif', price: -5, source: 'Simulasi' },
]
const satu = (components, overhead = 10) =>
  priceHealth(resources, [{ code: 'CAT-01', name: 'Cat', overhead, components }]).kesehatanAnalisis[0]

test('parsial: komponen positif berharga positif bercampur komponen positif berharga nol', () => {
  const h = satu([
    { code: 'BH-01', coef: 0.25, divisor: 1 },
    { code: 'BH-NOL', coef: 2, divisor: 1 },
    { code: 'TK-01', coef: 0, divisor: 1 }, // koefisien nol diabaikan
    { code: 'BH-TANPA-SUMBER', coef: 0, divisor: 1 }, // nol x harga apa pun bukan temuan nol
  ])
  assert.equal(h.status, 'parsial')
  assert.deepEqual(h.kodeHargaNol, ['BH-NOL'])
  assert.equal(h.komponenHargaNol, 1)
})

test('nol: semua komponen aktif berharga nol', () => {
  const h = satu([{ code: 'BH-NOL', coef: 1, divisor: 1 }])
  assert.equal(h.status, 'nol')
})

test('bermasalah: kode hilang, koefisien salah, tarif 200%, harga negatif, kode ganda', () => {
  assert.equal(satu([{ code: 'TIDAK-ADA', coef: 1, divisor: 1 }]).status, 'bermasalah')
  assert.deepEqual(satu([{ code: 'TIDAK-ADA', coef: 1, divisor: 1 }]).kodeHilang, ['TIDAK-ADA'])
  assert.equal(satu([{ code: 'BH-01', coef: -1, divisor: 1 }]).status, 'bermasalah')
  assert.equal(satu([{ code: 'BH-01', coef: 'abc', divisor: 1 }]).status, 'bermasalah')
  const tarif = satu([{ code: 'BH-01', coef: 1, divisor: 1 }], 200)
  assert.equal(tarif.status, 'bermasalah')
  assert.equal(tarif.tarifBermasalah, true)
  assert.equal(satu([{ code: 'BH-NEG', coef: 1, divisor: 1 }]).status, 'bermasalah')
  const ganda = priceHealth([...resources, resources[0]], [{ code: 'X', overhead: 0, components: [{ code: 'BH-01', coef: 1, divisor: 1 }] }])
  assert.deepEqual(ganda.kodeSumberDayaGanda, ['BH-01'])
  assert.equal(ganda.kesehatanAnalisis[0].status, 'bermasalah')
})

test('sumber kosong ditandai tanpa mengubah status parsial/lengkap', () => {
  const h = satu([{ code: 'BH-TANPA-SUMBER', coef: 1, divisor: 1 }])
  assert.equal(h.status, 'lengkap')
  assert.deepEqual(h.kodeSumberKosong, ['BH-TANPA-SUMBER'])
})

test('koefisien teks 0,125 dibaca sebagai pengukuran 0.125, bukan 125', () => {
  const h = satu([{ code: 'BH-NOL', coef: '0,125', divisor: 1 }])
  assert.equal(h.komponenHargaNol, 1)
  assert.equal(h.status, 'nol')
})

test('total menghitung satu AHSP sekali per status', () => {
  const h = priceHealth(resources, [
    { code: 'A', overhead: 0, components: [{ code: 'BH-01', coef: 1, divisor: 1 }] },
    { code: 'B', overhead: 0, components: [{ code: 'BH-01', coef: 1, divisor: 1 }, { code: 'BH-NOL', coef: 1, divisor: 1 }] },
    { code: 'C', overhead: 0, components: [{ code: 'BH-NOL', coef: 1, divisor: 1 }] },
    { code: 'D', overhead: 101, components: [{ code: 'BH-01', coef: 1, divisor: 1 }] },
  ])
  assert.deepEqual(
    [h.total.analisisLengkap, h.total.analisisParsial, h.total.analisisNol, h.total.analisisBermasalah, h.total.analisisTerdampakHargaNol],
    [1, 1, 1, 1, 2],
  )
  assert.equal(h.total.sumberDayaNol, 1)
  assert.ok(h.masalahSumberDayaTerpakai.some((m) => m.code === 'BH-NOL'))
})

test('pekerjaanTerdampakHarga menghitung pekerjaan lewat AHSP, bukan indeks baris', () => {
  const analyses = [{ code: 'CAT-01', components: [{ code: 'BH-01', coef: 0.25, divisor: 1 }, { code: 'TK-01', coef: '0,1', divisor: 1 }] }]
  const items = [
    { id: 'i1', code: '2.1', analysis: 'CAT-01' },
    { id: 'i2', code: '2.2', analysis: 'CAT-01' },
    { id: 'i3', code: '1.1', analysis: '' },
  ]
  assert.deepEqual(pekerjaanTerdampakHarga(analyses, items, 'BH-01'), { kodeAnalisis: ['CAT-01'], jumlahPekerjaan: 2, kodePekerjaan: ['2.1', '2.2'] })
  assert.equal(pekerjaanTerdampakHarga(analyses, items, 'TK-99').jumlahPekerjaan, 0)
})

test('route: memilih baris kedua hasil filter memakai id stabil, hanya baris itu yang berubah', () => {
  const items = [
    { id: 'id-1', code: '1.1', name: 'Persiapan' },
    { id: 'id-2', code: '2.1', name: 'Pengecatan' },
    { id: 'id-3', code: '2.2', name: 'Pelamir' },
  ]
  const terfilter = items.filter((i) => i.code.startsWith('2.')) // id-2, id-3
  const idx = cariIndeksById(items, terfilter[0].id) // pilihan pengguna: baris pertama hasil filter = id-2
  assert.equal(idx, 1) // indeks daftar penuh, bukan indeks terfilter 0
  const berubah = items.map((v, i) => (i === idx ? { ...v, name: 'Pengecatan ulang' } : v))
  assert.deepEqual(berubah.map((x) => x.name), ['Persiapan', 'Pengecatan ulang', 'Pelamir'])
  assert.equal(cariIndeksById(items, 'tidak-ada'), -1)
  assert.equal(cariIndeksByCode([{ code: 'CAT-01' }, { code: 'CAT-02' }], 'CAT-02'), 1)
})
