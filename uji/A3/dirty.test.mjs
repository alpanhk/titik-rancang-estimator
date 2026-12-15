import assert from 'node:assert/strict'
import {test} from 'node:test'
import {hasDirtyEditor} from '../../studio/shellExport.ts'

test('R2 dirty: penanda editor terdeteksi tepat dengan pemilih kontrak', () => {
  const calls = []
  const doc = {querySelector(sel) { calls.push(sel); return {dataset: {}} }}
  assert.equal(hasDirtyEditor(doc), true)
  assert.deepEqual(calls, ['[data-tr-dirty="true"]'])
})

test('R2 dirty: tanpa penanda berarti bersih', () => {
  assert.equal(hasDirtyEditor({querySelector: () => null}), false)
  assert.equal(hasDirtyEditor({querySelector: () => undefined}), false)
})

test('R2 dirty: dokumen tidak tersedia / tidak mendukung tidak pernah memblokir keliru', () => {
  assert.equal(hasDirtyEditor(null), false)
  assert.equal(hasDirtyEditor(undefined), false)
  assert.equal(hasDirtyEditor({}), false)
  assert.equal(hasDirtyEditor({querySelector() { throw new Error('uji') }}), false)
})
