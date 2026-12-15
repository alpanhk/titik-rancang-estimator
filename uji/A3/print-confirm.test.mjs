import assert from 'node:assert/strict'
import {test} from 'node:test'
import {exportSnapshot, printChanged} from '../../studio/shellExport.ts'

const p = {name: 'Proyek Uji', code: 'UJI-01', revision: 2, items: [{}], warnings: []}
const c = {total: 1000, issues: []}
const base = () => ({snapshot: exportSnapshot(p, c, 'C:\\uji\\p.tre3'), pages: ['COVER EE', 'REKAP EE'], a3: false})

test('R2 cetak: konfirmasi identik tidak berubah', () => {
  assert.equal(printChanged(base(), base()), false)
})

test('R2 cetak: ganti A4 ke A3 membatalkan konfirmasi (regresi review)', () => {
  assert.equal(printChanged(base(), {...base(), a3: true}), true)
})

test('R2 cetak: urutan atau pilihan lembar berubah membatalkan konfirmasi', () => {
  assert.equal(printChanged(base(), {...base(), pages: ['REKAP EE', 'COVER EE']}), true)
  assert.equal(printChanged(base(), {...base(), pages: ['COVER EE']}), true)
  assert.equal(printChanged(base(), {...base(), pages: ['COVER EE', 'REKAP EE', 'RAB LOG']}), true)
})

test('R2 cetak: revisi, total, atau masalah berubah membatalkan konfirmasi', () => {
  const rev = base(); rev.snapshot = {...rev.snapshot, revision: 3}
  assert.equal(printChanged(base(), rev), true)
  const tot = base(); tot.snapshot = {...tot.snapshot, total: 2000}
  assert.equal(printChanged(base(), tot), true)
  const prob = base(); prob.snapshot = {...prob.snapshot, problemCount: 1}
  assert.equal(printChanged(base(), prob), true)
})

test('R2 cetak: konfirmasi hilang dianggap berubah', () => {
  assert.equal(printChanged(null, base()), true)
  assert.equal(printChanged(base(), null), true)
})
