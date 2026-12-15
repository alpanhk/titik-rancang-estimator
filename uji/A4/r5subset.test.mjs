// QA A4-Subset R5: bangunChoices membawa keys subset apa adanya, dan
// pilihanSubset memetakan baris terpilih ke kunci server per kelompok.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bangunChoices, ringkasPilihan, terapkanPilihanJadwalLama, terapkanSubsetJadwal } from '../../studio/quickState.ts'
import { pilihanSubset, rowKey } from '../../studio/revitQuantities.ts'

const grup = (id, extra = {}) => ({
  id, category: 'Lantai', name: `Penutup lantai ${id}`, typeName: 'Keramik Kamar', level: 'F.F.L.2',
  zone: '', material: '', method: 'area', unit: 'm²', qty: 100, count: 4,
  issues: [], suggestions: [], primary: true, linked: false, ...extra,
})

test('subset: bangunChoices menyertakan keys hanya bila pilihan subset', () => {
  const groups = [grup('g1'), grup('g2')]
  const peta = {
    g1: { dipilih: true, analysis: '', price: '100.000', keys: ['k-area-1'] },
    g2: { dipilih: true, analysis: '', price: '', keys: undefined },
  }
  const { choices, kesalahan } = bangunChoices(groups, peta)
  assert.deepEqual(kesalahan, [])
  assert.deepEqual(choices[0], { id: 'g1', analysis: '', price: 100000, keys: ['k-area-1'] })
  assert.equal('keys' in choices[1], false, 'pilihan penuh tidak membawa keys')
  // Duplikat kunci di peta dibersihkan, kunci kosong dibuang.
  const peta2 = { g1: { dipilih: true, analysis: '', price: '', keys: ['k1', 'k1', ' ', 'k2'] } }
  const r2 = bangunChoices(groups, peta2)
  assert.deepEqual(r2.choices[0].keys, ['k1', 'k2'])
})

test('subset: pilihanSubset memetakan baris terpilih ke kunci server per kelompok', () => {
  const baris = (over) => ({ link: '', uid: 'u1', id: '891537', method: 'area', material: '', type: 'Keramik Kamar', qty: 16.7064, unit: 'm²', group: 'g-lantai', key: 'srv-area-891537', ...over })
  const source = [
    baris({}),
    baris({ uid: 'u2', id: '891538', key: 'srv-area-891538' }),
    baris({ uid: 'u3', id: '891539', key: 'srv-area-891539' }),
  ]
  const satu = pilihanSubset(source, new Set([rowKey(source[0])]))
  assert.equal(satu.valid, true)
  assert.deepEqual(satu.choices, [{ id: 'g-lantai', keys: ['srv-area-891537'], qty: 16.7064 }])
  assert.equal(satu.selected, 1)
  const semua = pilihanSubset(source, new Set(source.map(rowKey)))
  assert.equal(semua.valid, true)
  assert.equal(semua.choices[0].keys.length, 3)
  assert.ok(Math.abs(semua.choices[0].qty - 3 * 16.7064) < 1e-9)
})

test('final: keys:[] eksplisit ditolak sebelum kirim; tanpa keys tetap kelompok penuh', () => {
  const groups = [grup('g1')]
  const kosong = bangunChoices(groups, { g1: { dipilih: true, analysis: '', price: '100.000', keys: [] } })
  assert.equal(kosong.choices.length, 0, 'keys kosong eksplisit tidak boleh melebar ke kelompok penuh')
  assert.equal(kosong.kesalahan.length, 1)
  const penuh = bangunChoices(groups, { g1: { dipilih: true, analysis: '', price: '100.000' } })
  assert.equal(penuh.kesalahan.length, 0)
  assert.equal(penuh.choices.length, 1)
  assert.equal('keys' in penuh.choices[0], false)
})

test('final: ringkasan memakai qty subset, bukan qty grup', () => {
  const g = grup('g1', { qty: 47.8424225, count: 4 })
  const r = ringkasPilihan([g], { g1: { dipilih: true, analysis: '', price: '100.000', keys: ['k1'], qtySubset: 16.7064, countSubset: 1 } })
  assert.equal(r.perUnit.length, 1)
  assert.ok(Math.abs(r.perUnit[0].qty - 16.7064) < 1e-9, `perUnit ${r.perUnit[0].qty}`)
  assert.equal(r.perUnit[0].count, 1)
  assert.equal(r.elemen, 1)
  assert.ok(Math.abs(r.estimasiLangsung - 1670640) < 1e-6, `estimasi ${r.estimasiLangsung}`)
})

test('final: gunakan dari jadwal hanya menyertakan pilihan jadwal; kunci lama dibersihkan saat kembali penuh', () => {
  const peta0 = {
    g1: { dipilih: true, analysis: '', price: '', keys: ['lama'], qtySubset: 5, countSubset: 1 },
    gAuto: { dipilih: true, analysis: 'SER-01', price: '' },
  }
  const sub = terapkanSubsetJadwal(peta0, [{ id: 'g1', keys: ['k-baru'], qty: 16.7064 }])
  assert.equal(sub.g1.dipilih, true)
  assert.deepEqual(sub.g1.keys, ['k-baru'])
  assert.equal(sub.g1.qtySubset, 16.7064)
  assert.equal(sub.gAuto.dipilih, false, 'grup auto-terpilih lain tidak ikut terkirim')
  assert.equal(sub.gAuto.keys, undefined)
  const penuh = terapkanPilihanJadwalLama(sub, ['g1'])
  assert.equal(penuh.g1.dipilih, true)
  assert.equal(penuh.g1.keys, undefined, 'kembali ke kelompok penuh membersihkan keys lama')
  assert.equal(penuh.g1.qtySubset, undefined)
})

test('subset: baris tanpa kunci server atau tanpa kelompok membuat subset tidak valid (tidak melebar)', () => {
  const tanpaKunci = [{ link: '', uid: 'u1', id: '891537', method: 'area', material: '', type: 'Keramik Kamar', group: 'g1' }]
  assert.equal(pilihanSubset(tanpaKunci, new Set([rowKey(tanpaKunci[0])])).valid, false)
  const tanpaGrup = [{ link: '', uid: 'u1', id: '891537', method: 'area', material: '', type: 'Keramik Kamar', key: 'srv-1' }]
  assert.equal(pilihanSubset(tanpaGrup, new Set([rowKey(tanpaGrup[0])])).valid, false)
  assert.equal(pilihanSubset(tanpaKunci, new Set()).valid, false)
  assert.equal(pilihanSubset(tanpaKunci, new Set()).selected, 0)
})
