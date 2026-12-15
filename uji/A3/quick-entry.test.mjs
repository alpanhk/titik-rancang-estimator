import assert from 'node:assert/strict'
import {test} from 'node:test'
import {revitLaunchAction} from '../../studio/shellExport.ts'

test('R3 --revit dengan proyek tersimpan membuka alur cepat', () => {
  assert.equal(revitLaunchAction({session: 'C:\\sesi\\snapshot.json', path: 'C:\\uji\\p.tre3', code: 'UJI-01', firstLoad: true}), 'open-quick')
})

test('R3 --revit tanpa proyek tersimpan meminta blank aman, bukan demo', () => {
  assert.equal(revitLaunchAction({session: 'C:\\sesi\\snapshot.json', path: null, code: 'DEMO-01', firstLoad: true}), 'blank-then-quick')
  assert.equal(revitLaunchAction({session: 'C:\\sesi\\snapshot.json', path: '', code: 'DEMO-01', firstLoad: true}), 'blank-then-quick')
})

test('R3 tanpa sesi atau bukan muat awal tidak mengubah navigasi', () => {
  assert.equal(revitLaunchAction({session: null, path: null, code: 'DEMO-01', firstLoad: true}), 'none')
  assert.equal(revitLaunchAction({session: '', path: null, code: 'DEMO-01', firstLoad: true}), 'none')
  assert.equal(revitLaunchAction({session: 'C:\\sesi\\snapshot.json', path: null, code: 'DEMO-01', firstLoad: false}), 'none')
  assert.equal(revitLaunchAction(null), 'none')
  assert.equal(revitLaunchAction({}), 'none')
})

test('R3 blank bukan demo tidak memicu blank kedua', () => {
  assert.equal(revitLaunchAction({session: 'C:\\sesi\\snapshot.json', path: null, code: '', firstLoad: true}), 'open-quick')
})
