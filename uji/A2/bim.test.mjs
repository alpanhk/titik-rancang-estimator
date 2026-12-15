// Uji A2-05/A2-07 terhadap modul produksi studio/bimHelpers.ts (bukan salinan algoritme).
// Nama bimHelpers menghindari tabrakan case-insensitive dengan Bim.tsx di Windows.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  canonUnit, sameUnit, filterRows, selectedOverlaps, summarizeSelection,
  disabledReason, uniqueElementCount, effectiveValue, resolveTarget, newOverlapPairs,
} from '../../studio/bimHelpers.ts'

const rows891537 = [
  { key: 'k-area', id: '891537', uid: 'uid-891537', link: '', method: 'area', unit: 'm²', qty: 16.7064, category: 'Lantai', level: 'F.F.L.2' },
  { key: 'k-pasir', id: '891537', uid: 'uid-891537', link: '', method: 'material_area', unit: 'm2', qty: 16.7064, category: 'Lantai', level: 'F.F.L.2' },
  { key: 'k-exterior', id: '374294', uid: 'uid-374294', link: '', method: 'exterior', unit: 'm²', qty: 9, category: 'Dinding', level: 'F.F.L.1' },
  { key: 'k-form', id: '374294', uid: 'uid-374294', link: '', method: 'form2', unit: 'm²', qty: 18, category: 'Dinding', level: 'F.F.L.1' },
  { key: 'k-null', id: '1', uid: 'u-null', link: '', method: 'area', unit: 'm²', qty: null, category: 'Lantai', level: 'F.F.L.2' },
]

test('canonUnit/sameUnit: ejaan m2/m² dan m3/m³ cocok, dimensi berbeda tidak', () => {
  assert.equal(canonUnit('m2'), 'm²')
  assert.equal(canonUnit(' M3 '), 'm³')
  assert.ok(sameUnit('m2', 'm²'))
  assert.ok(sameUnit('m3', 'm³'))
  assert.ok(!sameUnit('m', 'm²'))
  assert.ok(!sameUnit('m²', 'm³'))
  assert.ok(!sameUnit('kg', 'bh'))
  assert.ok(sameUnit('buah', 'bh'))
})

test('selectedOverlaps mendeteksi area+material_area elemen sama, tidak untuk sisi/formwork', () => {
  const hit = selectedOverlaps(rows891537, ['k-area', 'k-pasir'])
  assert.equal(hit.length, 1)
  assert.equal(hit[0].id, '891537')
  assert.deepEqual([hit[0].methodA, hit[0].methodB].sort(), ['area', 'material_area'])
  assert.equal(selectedOverlaps(rows891537, ['k-exterior', 'k-form']).length, 0)
  assert.equal(selectedOverlaps(rows891537, ['k-area']).length, 0)
  // UID kosong tidak dipasangkan.
  const noUid = rows891537.map((r) => ({ ...r, uid: '' }))
  assert.equal(selectedOverlaps(noUid, ['k-area', 'k-pasir']).length, 0)
})

test('filterRows kategori/level/metode/satuan kompatibel; tanpa filter semua tampil', () => {
  assert.equal(filterRows(rows891537, {}).length, 5)
  assert.equal(filterRows(rows891537, { category: 'Lantai' }).length, 3)
  assert.equal(filterRows(rows891537, { level: 'f.f.l.1' }).length, 2)
  assert.equal(filterRows(rows891537, { method: 'form2' }).length, 1)
  // Satuan m² mencakup ejaan m2.
  assert.equal(filterRows(rows891537, { unit: 'm²' }).length, 5)
  assert.equal(filterRows(rows891537, { unit: 'm3' }).length, 0)
  // Pencarian ID dengan filter mati tetap menemukan barisnya lewat pemanggil;
  // filter kosong tidak menyembunyikan apa pun.
})

test('summarizeSelection menghitung unik, subtotal per satuan kanonik, dan pilihan tersembunyi', () => {
  const visible = filterRows(rows891537, { category: 'Dinding' })
  const s = summarizeSelection(rows891537, visible, ['k-area', 'k-pasir', 'k-exterior'])
  assert.equal(s.selected, 3)
  assert.equal(s.hiddenSelected, 2)
  assert.ok(Math.abs(s.byUnit['m²'] - (16.7064 * 2 + 9)) < 1e-9)
  assert.equal(uniqueElementCount(rows891537), 3)
})

test('R2 resolveTarget: eksplisit mengalahkan route lama 2.1 -> hanya 1.1', () => {
  const items = [{ id: 'id-11' }, { id: 'id-21' }]
  const ex = resolveTarget(items, { explicitId: 'id-11', routeId: 'id-21', initialIndex: 1 })
  assert.equal(ex.index, 0)
  assert.equal(ex.id, 'id-11')
  assert.equal(ex.missing, false)
  const tgt = resolveTarget(items, { targetId: 'id-11', routeId: 'id-21', initialIndex: 1 })
  assert.equal(tgt.index, 0)
  const route = resolveTarget(items, { routeId: 'id-21', initialIndex: 0 })
  assert.equal(route.index, 1)
  const fb = resolveTarget(items, { initialIndex: 1 })
  assert.equal(fb.index, 1)
  const miss = resolveTarget(items, { explicitId: 'id-99', routeId: 'id-21', initialIndex: 1 })
  assert.equal(miss.index, -1)
  assert.equal(miss.missing, true)
  const c = resolveTarget([{ id: 'id-21' }, { id: 'id-c' }], { targetId: 'id-c', routeId: 'id-21' })
  assert.equal(c.index, 1)
})

test('R2 effectiveValue memakai dimensi bila choice=2, bukan qty mentah', () => {
  assert.equal(effectiveValue({ qty: 0, choice: 2, dimensions: [2, 3, 0] }), 6)
  assert.equal(effectiveValue({ qty: 5, choice: 1, dimensions: [2, 3, 0] }), 5)
  assert.equal(effectiveValue({ qty: 5, choice: 0, dimensions: [2, 3, 0] }), 5)
  assert.equal(effectiveValue({ qty: 16.7064 }), 16.7064)
  const a = { key: 'a', uid: 'u1', method: 'area', qty: 0, choice: 2, dimensions: [2, 3, 0] }
  const b = { key: 'b', uid: 'u1', method: 'material_area', qty: 6 }
  assert.equal(selectedOverlaps([a, b], ['a', 'b']).length, 1)
  const pending = { ...a, choice: 0 }
  assert.equal(selectedOverlaps([pending, b], ['a', 'b']).length, 0)
})

test('R2 newOverlapPairs: nol->positif adalah baru, pasangan lama bukan', () => {
  const before = [{ id: 'id-11', readings: [
    { key: 'k-area', uid: 'uid-891537', method: 'area', qty: 0 },
    { key: 'k-pasir', uid: 'uid-891537', method: 'material_area', qty: 16.7064 },
  ]}]
  const after = [{ id: 'id-11', readings: [
    { key: 'k-area', uid: 'uid-891537', method: 'area', qty: 16.7064 },
    { key: 'k-pasir', uid: 'uid-891537', method: 'material_area', qty: 16.7064 },
  ]}]
  const fresh = newOverlapPairs(before, after)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].itemId, 'id-11')
  assert.equal(newOverlapPairs(after, after).length, 0)
})

test('disabledReason membedakan tertaut, lama, tanpa nilai, satuan', () => {
  assert.equal(disabledReason(rows891537[0], 'm²', true), 'Sudah tertaut')
  assert.equal(disabledReason({ ...rows891537[0], stale: true }, 'm²', false), 'Data lama')
  assert.equal(disabledReason(rows891537[4], 'm²', false), 'Tanpa nilai')
  assert.equal(disabledReason(rows891537[0], 'm³', false), 'Satuan berbeda')
  assert.equal(disabledReason(rows891537[1], 'm²', false), '')
})
