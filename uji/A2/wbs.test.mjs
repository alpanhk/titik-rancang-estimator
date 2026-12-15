// Uji R5 terhadap modul produksi studio/WbsModel.ts (bukan salinan algoritme).
// Nama WbsModel menghindari tabrakan case-insensitive dengan Wbs.tsx di Windows.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildWbsTree, findNode, branchIndices, isInBranch, parseItemBadges,
  duplicateBranchItems, NO_GROUP,
} from '../../studio/WbsModel.ts'

const AH = 'Lampung Selatan > Serbaguna > Arsitektur > Dinding'
const items = [
  { id: '1', code: 'LS.1', group: AH, name: 'Pasangan dinding', unit: 'm²', analysis: '3.7.1', price: 0, source: 'RAB!B12 · AHSP 3.7.1', details: [], readings: [{ key: 'r1' }], bars: [], weekly: [1] },
  { id: '2', code: 'LS.2', group: AH, name: 'Plesteran', unit: 'm²', analysis: '', price: 85000, source: 'RAB!B13 · [NONPPN]', details: [{ qty: 10 }], readings: [], bars: [], weekly: [10] },
  { id: '3', code: 'LS.3', group: 'Lampung Selatan > Serbaguna > Struktur > Kolom', name: 'Beton kolom', unit: 'm³', analysis: '2.2.1.4.1', price: 0, source: '', details: [], readings: [{ key: 'r3' }], bars: [{ key: 'b1' }], weekly: [2] },
  { id: '4', code: 'SP.1', group: 'Semarang > Gudang > Lantai', name: 'Keramik lantai', unit: 'm²', analysis: '', price: 120000, source: 'Backup!C4', details: [{ qty: 30 }], readings: [], bars: [], weekly: [] },
  { id: '5', code: 'X.1', group: '', name: 'Tanpa kelompok', unit: 'LS', analysis: '', price: 500000, source: '', details: [{ qty: 1 }], readings: [], bars: [], weekly: [] },
  { id: '6', code: 'FL.1', group: 'Finishing', name: 'Cat datar lama', unit: 'm²', analysis: '3.7.1', price: 0, source: '', details: [], readings: [], bars: [], weekly: [] },
]
const amounts = [100000, 250000, 400000, 300000, 500000, 50000]

test('pohon bertingkat: hitungan dan subtotal per cabang tepat', () => {
  const tree = buildWbsTree(items, amounts)
  const ls = findNode(tree, 'Lampung Selatan')
  assert.equal(ls.count, 3)
  assert.equal(ls.subtotal, 750000)
  const ser = findNode(tree, 'Lampung Selatan > Serbaguna')
  assert.equal(ser.count, 3)
  const ars = findNode(tree, 'Lampung Selatan > Serbaguna > Arsitektur')
  assert.equal(ars.count, 2)
  assert.equal(ars.subtotal, 350000)
  const din = findNode(tree, AH)
  assert.equal(din.count, 2)
  assert.equal(din.subtotal, 350000)
  const sem = findNode(tree, 'Semarang')
  assert.equal(sem.count, 1)
  assert.equal(sem.subtotal, 300000)
  const flat = findNode(tree, 'Finishing')
  assert.equal(flat.count, 1)
  const none = findNode(tree, NO_GROUP)
  assert.equal(none.segment, '(Tanpa kelompok)')
  assert.equal(none.count, 1)
  assert.equal(none.subtotal, 500000)
})

test('filter per node mencakup keturunan dan proyek datar tetap utuh', () => {
  assert.deepEqual(branchIndices(items, 'Lampung Selatan > Serbaguna'), [0, 1, 2])
  assert.deepEqual(branchIndices(items, AH), [0, 1])
  assert.deepEqual(branchIndices(items, 'Finishing'), [5])
  assert.deepEqual(branchIndices(items, NO_GROUP), [4])
  assert.equal(branchIndices(items, '').length, 6)
  assert.ok(isInBranch(AH, 'Lampung Selatan'))
  assert.ok(!isInBranch('Lampung SelatanX > Lain', 'Lampung Selatan'))
})

test('badge: wilayah, harga langsung, dan [NONPPN] dari source', () => {
  const b2 = parseItemBadges(items[1])
  assert.equal(b2.wilayah, 'Lampung Selatan')
  assert.equal(b2.hargaLangsung, true)
  assert.equal(b2.nonppn, true)
  const b1 = parseItemBadges(items[0])
  assert.equal(b1.hargaLangsung, false)
  assert.equal(b1.nonppn, false)
  assert.ok(b1.sumber.includes('RAB!B12'))
  const b5 = parseItemBadges(items[4])
  assert.equal(b5.wilayah, '')
  assert.equal(b5.hargaLangsung, true)
})

test('duplikasi cabang: kode/id unik, tautan Revit direset, jalur baru', () => {
  let n = 0
  const res = duplicateBranchItems(items, 'Lampung Selatan > Serbaguna', 'Serbaguna 2', () => `baru-${++n}`)
  assert.equal(res.count, 3)
  assert.equal(res.newPath, 'Lampung Selatan > Serbaguna 2')
  assert.equal(res.items.length, 9)
  const copies = res.items.slice(6)
  assert.equal(copies[0].group, 'Lampung Selatan > Serbaguna 2 > Arsitektur > Dinding')
  assert.equal(copies[2].group, 'Lampung Selatan > Serbaguna 2 > Struktur > Kolom')
  for (const c of copies) {
    assert.deepEqual(c.readings, [])
    assert.deepEqual(c.bars, [])
    assert.equal(c.override_qty, null)
    assert.deepEqual(c.weekly, [])
    assert.ok(c.id.startsWith('baru-'))
    assert.ok(c.source.includes('Duplikat'))
  }
  // Rincian manual tersalin sebagai titik awal; item asli tidak berubah.
  assert.equal(copies[1].details[0].qty, 10)
  assert.equal(items[0].readings.length, 1)
  const codes = res.items.map((i) => i.code)
  assert.equal(new Set(codes).size, codes.length)
  const ids = res.items.map((i) => i.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('duplikasi menolak nama kosong, pemisah, nama terpakai, cabang hilang', () => {
  const id = () => 'x'
  assert.throws(() => duplicateBranchItems(items, 'Lampung Selatan', '  ', id), /Isi nama/)
  assert.throws(() => duplicateBranchItems(items, 'Lampung Selatan', 'A > B', id), /tidak boleh/)
  assert.throws(() => duplicateBranchItems(items, 'Lampung Selatan > Serbaguna', 'Serbaguna', id), /sudah dipakai/)
  assert.throws(() => duplicateBranchItems(items, 'Tidak Ada', 'Baru', id), /tidak ditemukan/)
  assert.throws(() => duplicateBranchItems(items, NO_GROUP, 'Baru', id), /Pilih cabang/)
})
