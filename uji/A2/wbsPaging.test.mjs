// Uji R5-A2-Paging terhadap helper produksi halamanPaging (studio/WbsModel.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { halamanPaging } from '../../studio/WbsModel.ts'

test('paging dasar 25.740 item: halaman 1 dan jepitan halaman diminta', () => {
  assert.deepEqual(halamanPaging(25740, 100, 1), { page: 1, totalPages: 258, start: 0, end: 100, count: 100, perPage: 100 })
  assert.equal(halamanPaging(25740, 100, 999).page, 258)
  assert.equal(halamanPaging(25740, 100, 0).page, 1)
})

test('baris terakhir selalu terjangkau pada halaman terakhir', () => {
  const p = halamanPaging(25740, 100, 1, 25739)
  assert.equal(p.page, 258)
  assert.equal(p.start, 25700)
  assert.equal(p.end, 25740)
  assert.equal(p.count, 40)
})

test('lompat fokus menentukan halaman berisi baris tujuan', () => {
  const p = halamanPaging(25740, 100, 1, 12345)
  assert.equal(p.page, 124)
  assert.equal(p.start, 12300)
  assert.ok(12345 >= p.start && 12345 < p.end)
})

test('reset saat filter berubah: diminta=1 selalu halaman pertama hasil baru', () => {
  const p = halamanPaging(50, 100, 1)
  assert.deepEqual([p.page, p.totalPages, p.start, p.end], [1, 1, 0, 50])
  const kosong = halamanPaging(0, 100, 5)
  assert.deepEqual([kosong.page, kosong.totalPages, kosong.start, kosong.end], [1, 1, 0, 0])
})
