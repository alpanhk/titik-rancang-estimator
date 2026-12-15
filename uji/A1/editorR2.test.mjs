// Uji R2 A1#2/#4: bars tidak pernah hilang dari editor umum, deep link BBS,
// dan cache filter RAB ber-kunci proyek (pulih sesudah edit kedua, tanpa bocor).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barsUntukSimpan, tujuanEditRab, buatCacheFilterRab, kunciProyekFilter } from '../../studio/priceHealth.ts'

const profil = { name: 'Teoretis · proyek', density: 7850, stock: 12, extra: 0 }
const b01Mentah = { mark: 'B01', shape: 'Lurus', diameter: 10, count: 1, segments: [1], segmentText: '1', profile: profil, kg_m: 0, key: '', element: '', stale: false }
const b01Simpan = { mark: 'B01', shape: 'Lurus', diameter: 10, count: 1, segments: [1], profile: profil, kg_m: 0, key: '', element: '', stale: false }

test('editor umum mempertahankan bars B01 persis (tanpa segmentText tampilan)', () => {
  const hasil = barsUntukSimpan('umum', [b01Mentah], [])
  assert.deepEqual(hasil, [b01Simpan])
})

test('item tersimpan dari editor umum membawa bars yang sama setelah simpan ulang', () => {
  // Pola item={...draft, bars} pada Editor umum: seluruh atribut batang utuh.
  const draft = { code: 'UJI-B', name: 'Uji BBS', bars: [b01Mentah], details: [{ qty: 0.61654, location: '', note: 'BBS B01' }] }
  const item = { ...draft, bars: barsUntukSimpan('umum', draft.bars, []) }
  assert.deepEqual(item.bars, [b01Simpan])
  assert.equal(item.bars[0].diameter, 10)
  assert.equal(item.bars[0].mark, 'B01')
})

test('mode pembesian memakai konversi editor BBS; mode AHSP tidak menyentuh items', () => {
  const terkonversi = [{ ...b01Simpan, diameter: 10 }]
  assert.deepEqual(barsUntukSimpan('pembesian', [b01Mentah], terkonversi), terkonversi)
  assert.equal(barsUntukSimpan('ahsp', [b01Mentah], terkonversi), undefined)
})

test('RAB: pekerjaan berbatang diarahkan ke Pembesian, lainnya ke Pekerjaan', () => {
  assert.equal(tujuanEditRab({ bars: [b01Simpan] }), 'pembesian')
  assert.equal(tujuanEditRab({ bars: [] }), 'pekerjaan')
  assert.equal(tujuanEditRab({}), 'pekerjaan')
  assert.equal(tujuanEditRab(null), 'pekerjaan')
})

test('cache filter RAB pulih untuk proyek yang sama dan tidak bocor ke proyek lain', () => {
  const cache = buatCacheFilterRab()
  const kunciA = kunciProyekFilter({ code: 'DEMO-01', name: 'Simulasi', address: 'Aula' })
  const kunciB = kunciProyekFilter({ code: 'PRJ-02', name: 'Lain', address: 'Tempat' })
  const entri = { search: 'cat', group: 'Finishing', tab: 0, used: false, masalah: '', hanyaMasalah: false, itemId: 'id-2', gulir: 120 }
  cache.simpan(kunciA, entri)
  assert.deepEqual(cache.pulihkan(kunciA), entri)
  assert.equal(cache.pulihkan(kunciB), null)
  // pulih sesudah edit kedua: entri terbaru yang dipulihkan
  cache.simpan(kunciA, { ...entri, search: 'pelamir', itemId: 'id-3', gulir: 240 })
  assert.equal(cache.pulihkan(kunciA).search, 'pelamir')
  assert.equal(cache.pulihkan(kunciA).gulir, 240)
  // kunci kosong (proyek belum teridentifikasi) tidak menyimpan apa pun
  cache.simpan('', entri)
  assert.equal(cache.pulihkan(''), null)
})
