// Uji R4 A1: padanan AHSP — sumber efektif (proyek vs katalog CK), maks 2 saran
// terverifikasi + alasan, dan Cari padanan manual multikata terbatas satuan/render.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sumberPadanan, saranTeratas, alasanPadanan, cariPadanan } from '../../studio/quickState.ts'

const katalog = [
  { code: 'LNT-01', name: 'Lantai keramik 40x40', unit: 'm2' },
  { code: 'LNT-02', name: 'Lantai granit', unit: 'm2' },
  { code: 'DSN-01', name: 'Dinding bata merah', unit: 'm2' },
  { code: 'BET-01', name: 'Beton lantai', unit: 'm3' },
]
const grupLantai = {
  id: 'g1', category: 'Lantai', name: 'Lantai Keramik Kamar', typeName: 'Keramik 40x40',
  level: 'L2', zone: '', material: 'Keramik', method: 'area', unit: 'm²', qty: 16.7, count: 10,
  issues: [], suggestions: ['LNT-02', 'LNT-01', 'BET-01', 'HILANG-99'], primary: true, linked: false,
}

test('sumberPadanan memakai AHSP proyek bila ada, selain itu katalog', () => {
  const proyek = [{ code: 'PRJ-01', name: 'Pekerjaan proyek', unit: 'm2' }]
  assert.deepEqual(sumberPadanan(proyek, katalog), [{ code: 'PRJ-01', name: 'Pekerjaan proyek', unit: 'm2' }])
  assert.deepEqual(sumberPadanan([], katalog), katalog)
  assert.deepEqual(sumberPadanan(undefined, katalog), katalog)
  assert.deepEqual(sumberPadanan(null, null), [])
  assert.deepEqual(sumberPadanan([], undefined), [])
  // entri tanpa kode dibuang
  assert.deepEqual(sumberPadanan([{ code: '', name: 'X', unit: 'm2' }], katalog), katalog)
})

test('saranTeratas: maks 2, hanya yang valid dan sesatuan, urutan server dipertahankan', () => {
  const saran = saranTeratas(grupLantai, sumberPadanan([], katalog))
  assert.equal(saran.length, 2)
  assert.deepEqual(saran.map((s) => s.code), ['LNT-02', 'LNT-01'])
  assert.equal(saran[0].unit, 'm2')
  assert.ok(saran[0].name.length > 0)
  assert.match(saran[0].alasan, /Satuan sama/)
  // BET-01 tersisih karena satuan m3; HILANG-99 tidak ada di sumber
  assert.equal(saranTeratas({ ...grupLantai, suggestions: ['BET-01'] }, katalog).length, 0)
  assert.equal(saranTeratas({ ...grupLantai, suggestions: [] }, katalog).length, 0)
})

test('alasanPadanan menyebut kata yang sama tanpa klaim pasti', () => {
  const alasan = alasanPadanan(grupLantai, { code: 'LNT-01', name: 'Lantai keramik 40x40', unit: 'm2' })
  assert.match(alasan, /Satuan sama/)
  assert.match(alasan, /keramik/)
  assert.match(alasan, /lantai/)
  const beda = alasanPadanan(grupLantai, { code: 'XYZ-9', name: 'Pekerjaan lain sekali', unit: 'm2' })
  assert.equal(beda, 'Satuan sama (m²)')
})

test('cariPadanan: multikata kode/uraian, hanya satuan cocok, dibatasi 8', () => {
  const besar = Array.from({ length: 12 }, (_, i) => ({ code: `LNT-${String(i + 1).padStart(2, '0')}`, name: `Lantai keramik ruang ${i + 1}`, unit: 'm2' }))
  const multi = cariPadanan(besar, 'm²', 'lantai keramik')
  assert.equal(multi.total, 12)
  assert.equal(multi.items.length, 8)
  assert.equal(cariPadanan(besar, 'm²', 'keramik ruang 3').total, 1)
  assert.equal(cariPadanan(besar, 'm2', 'LNT-03').total, 1) // kode ikut dicari
  assert.equal(cariPadanan(besar, 'm3', 'lantai').total, 0) // satuan beda tersisih
  assert.equal(cariPadanan(katalog, 'm²', 'beton lantai').total, 0) // BET-01 m3 bukan m²
  assert.deepEqual(cariPadanan(besar, 'm2', 'tidakada').items, [])
})
