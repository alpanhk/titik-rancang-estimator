import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {schedule, saringanAktif, csvBukti} from '../../studio/revitQuantities.ts'

const baris = (id, method, qty, extra = {}) => ({
  id, uid: id, link: '', category: 'Lantai', family: 'Floor', type: 'Keramik', level: 'F2', zone: '', material: 'Keramik',
  method, qty, unit: method.includes('volume') ? 'm³' : 'm²', stale: false, basis: 'uji, dasar', ...extra,
})

test('R5 sumber Schedule tidak mencampur material_*, dan sebaliknya', () => {
  const src = [baris('1', 'area', 10), baris('1', 'material_area', 10), baris('2', 'area', 5)]
  const sch = schedule(src, false, {}, false, 'category', 1)
  assert.equal(sch.total.area, 15)
  assert.equal(sch.total.material_area, undefined)
  const mat = schedule(src, true, {}, false, 'category', 1)
  assert.equal(mat.total.material_area, 10)
  assert.equal(mat.total.area, undefined)
})

test('R5 cari ID menyempitkan total dan menandai saringan aktif', () => {
  const src = [baris('891537', 'area', 16.7064), baris('2', 'area', 31.1360225)]
  const hasil = schedule(src, false, {search: '891537'}, false, 'category', 1)
  assert.ok(Math.abs(hasil.total.area - 16.7064) < 1e-9)
  assert.equal(hasil.total.count, 1)
  assert.equal(saringanAktif({search: '891537'}), true)
  assert.equal(saringanAktif({level: 'F2'}), true)
  assert.equal(saringanAktif({}), false)
  assert.equal(saringanAktif({search: '  '}), false)
})

test('R5 csvBukti memuat header, ID, qty dan dasar ter-quote benar', () => {
  const hasil = schedule([baris('891537', 'area', 16.7064)], false, {}, false, 'category', 1)
  const csv = csvBukti(hasil.items)
  assert.match(csv, /^kelompok,id,kategori/)
  assert.match(csv, /891537/)
  assert.match(csv, /16\.7064/)
  assert.match(csv, /"uji, dasar"/)
  assert.equal(csv.trim().split('\n').length, 2)
})

test('R5 snapshot asli: ID 891537 = 16,7064 terhadap kelompok penuh 47,8424225', () => {
  const snap = JSON.parse(readFileSync(new URL('../../../run/Codex-R4/active-Project/snapshot.json', import.meta.url), 'utf8'))
  const src = (snap.rows ?? []).map((r) => ({
    id: r.element_id, uid: r.uid, link: r.link, category: r.category, family: r.family,
    type: r.type_name, level: r.level, zone: r.zone || '', material: r.material,
    method: r.method, qty: r.quantity, unit: r.unit, stale: r.stale, basis: r.basis,
  }))
  const penuh = schedule(src, false, {}, false, 'area', 1)
  const grup = penuh.items.find((g) => g.details.some((r) => r.id === '891537' && r.method === 'area'))
  assert.ok(grup, 'kelompok area untuk 891537 harus ada')
  assert.ok(Math.abs(grup.area - 47.8424225) < 1e-6, `kelompok penuh ${grup.area}`)
  const subset = schedule(src, false, {search: '891537'}, false, 'area', 1)
  assert.ok(Math.abs(subset.total.area - 16.7064) < 1e-6, `subset ${subset.total.area}`)
  assert.equal(subset.total.count, 1)
  assert.ok(subset.items.every((g) => g.details.every((r) => r.id === '891537')))
  assert.notEqual(Math.round(subset.total.area * 10000), Math.round(grup.area * 10000))
})
