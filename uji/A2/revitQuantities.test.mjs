// Uji R5-Olah terhadap modul produksi studio/revitQuantities.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schedule, rowKey, nilaiPilihan, csvBukti, metodeTersedia } from '../../studio/revitQuantities.ts'

const base = {
  category: 'Lantai', family: 'Floor', type: 'Keramik Kamar', level: 'F.F.L.2', zone: '',
  material: '', method: 'area', unit: 'm²', qty: 0, id: '891537', uid: 'u891537', link: '',
  group: 'g-lantai-area', basis: 'Luas elemen', stale: false,
}
const rows = [
  { ...base, qty: 16.7064 },
  { ...base, qty: 10.5, id: 'E2', uid: 'u2' },
  { ...base, qty: 10.3, id: 'E3', uid: 'u3' },
  { ...base, qty: 10.336, id: 'E4', uid: 'u4' },
  { ...base, method: 'volume', unit: 'm³', qty: 1.420044, group: 'g-lantai-vol', basis: 'Volume elemen' },
  { ...base, method: 'material_volume', unit: 'm³', qty: 0.83532, material: '01. Pasir', group: 'g-lantai-pasir', basis: 'Volume lapisan' },
]

test('kolom hitung area untuk ID 891537 tepat 16,7064', () => {
  const { items, total } = schedule(rows, false, { search: '891537' }, false, 'category', 1, '', 'area')
  assert.equal(items.length, 1)
  assert.ok(Math.abs(total.area - 16.7064) < 1e-9, String(total.area))
  assert.equal(items[0].details.length, 1)
  assert.equal(items[0].details[0].method, 'area')
})

test('empat lantai penuh: subtotal sumber 47,8424 tanpa peduli pilihan', () => {
  const { total } = schedule(rows, false, { type: 'Keramik Kamar' }, false, 'category', 1)
  assert.ok(Math.abs(total.area - 47.8424) < 1e-9, String(total.area))
  assert.equal(total.count, 4)
})

test('material pasir 891537 material_volume 0,83532 m3 pada kolom hitungnya', () => {
  const { total } = schedule(rows, true, { search: '891537' }, false, 'category', 1, '', 'material_volume')
  assert.ok(Math.abs(total.material_volume - 0.83532) < 1e-9, String(total.material_volume))
})

test('metodeTersedia hanya metode nyata per mode', () => {
  assert.deepEqual(metodeTersedia(rows, false).map((m) => m.method), ['area', 'volume'])
  assert.deepEqual(metodeTersedia(rows, true).map((m) => m.method), ['material_volume'])
  assert.equal(metodeTersedia(rows, false).find((m) => m.method === 'area').unit, 'm²')
})

test('nilaiPilihan: penuh hanya bila seluruh baris kelompok terpilih', () => {
  const areaKeys = rows.filter((r) => r.group === 'g-lantai-area').map(rowKey)
  const penuh = nilaiPilihan(rows, new Set(areaKeys))
  assert.equal(penuh.mode, 'penuh')
  assert.deepEqual(penuh.groupIds, ['g-lantai-area'])
  const sebagian = nilaiPilihan(rows, new Set([areaKeys[0]]))
  assert.equal(sebagian.mode, 'sebagian')
  assert.deepEqual(sebagian.groupIds, [])
  assert.equal(sebagian.perGroup.find((g) => g.id === 'g-lantai-area').selected, 1)
  assert.equal(nilaiPilihan(rows, new Set()).mode, 'kosong')
  const asing = nilaiPilihan(rows, new Set([...areaKeys, 'tidak|ada|di|sumber|mana|pun']))
  assert.equal(asing.mode, 'sebagian')
})

test('CSV hanya pilihan, kolom metode ada, formula injection dinetralkan', () => {
  const evil = { ...base, id: 'E1', uid: 'ue1', type: '=2+5+cmd', qty: 1 }
  const ok = { ...base, id: 'E2', uid: 'ue2', type: 'Keramik', qty: 2 }
  const csv = csvBukti([{ key: 'g', details: [evil, ok] }], new Set([rowKey(evil)]))
  assert.ok(csv.includes('metode'))
  assert.ok(csv.includes('E1'))
  assert.ok(!csv.includes('E2'))
  assert.ok(csv.includes("'=2+5+cmd"), csv)
})
