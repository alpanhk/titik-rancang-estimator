// QA A4-06 (bagian kebijakan ekspor): rantai temuan inspect Rust (bentuk
// pesan mandat: WBS, ID, metode) masuk ke kebijakan produksi shellExport.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assessExport, exportSnapshot, snapshotChanged } from '../../studio/shellExport.ts'

const sehat = { name: 'Uji', code: 'UJI', revision: 2, items: [{ analysis: 'CAT-01' }], analyses: [{ code: 'CAT-01' }] }
const temuanTumpang = 'UJI · Lantai: tumpang tindih 891537 area dan material_area dalam satu pekerjaan'

test('A4-06 temuan tumpang tindih menahan ekspor bersih; draf xlsx/pdf sadar-only, ahsp/print diblokir', () => {
  for (const kind of ['xlsx', 'pdf']) {
    const r = assessExport({ kind, p: sehat, issues: [temuanTumpang], warnings: [] })
    assert.equal(r.level, 'draft-confirm', kind)
    assert.notEqual(r.level, 'clean')
  }
  for (const kind of ['ahsp', 'print']) {
    const r = assessExport({ kind, p: sehat, issues: [temuanTumpang], warnings: [] })
    assert.equal(r.level, 'blocked', kind)
    assert.match(r.blockers.join(' '), /draf/i)
  }
})

test('A4-06 proyek kosong dan jenis tak dikenal selalu diblokir', () => {
  const kosong = { name: '', code: '', revision: 0, items: [], analyses: [] }
  for (const kind of ['xlsx', 'pdf', 'ahsp', 'print'])
    assert.equal(assessExport({ kind, p: kosong, issues: [], warnings: [] }).level, 'blocked', kind)
  assert.equal(assessExport({ kind: 'docx', p: sehat, issues: [], warnings: [] }).level, 'blocked')
})

test('A4-06 persetujuan dialog batal bila proyek/revisi/total berubah', () => {
  const c = { total: 2250000, issues: [] }
  const awal = exportSnapshot(sehat, c, 'C:\\uji\\a.tre3')
  assert.equal(snapshotChanged(awal, exportSnapshot(sehat, c, 'C:\\uji\\a.tre3')), false)
  assert.equal(snapshotChanged(awal, exportSnapshot({ ...sehat, revision: 3 }, c, 'C:\\uji\\a.tre3')), true)
  assert.equal(snapshotChanged(awal, exportSnapshot(sehat, { total: 1, issues: [] }, 'C:\\uji\\a.tre3')), true)
  assert.equal(snapshotChanged(awal, exportSnapshot(sehat, { total: 2250000, issues: [temuanTumpang] }, 'C:\\uji\\a.tre3')), true)
})
