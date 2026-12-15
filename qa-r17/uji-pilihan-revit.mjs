// Lot R15-Sync: uji rabLoadRevitSelection (RabRvt.ts) dengan invoke mock terisolasi.
// Bukan bukti live Revit — backend 'revit_selection' diuji terpisah (Rust), konektor C# via Verify.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rabLoadRevitSelection, rabNormalizeExternalPayload } from '../studio/RabRvt.ts'

const payload = {
  file: 'C:\\sesi\\snapshot.json', live: true, model: 'model-uji', stamp: 'T1',
  title: 'Uji', path: 'C:\\Model\\Uji.rvt', scope: 'seluruh', stale: false, warnings: [],
  rows: [
    { key: 'model-uji/host/u1/area', uid: 'u1', link: '', element_id: '11', qty: 4, unit: 'm²', stale: false },
    { key: 'model-uji/host/u1/volume', uid: 'u1', link: '', element_id: '11', qty: 0.8, unit: 'm³', stale: false },
    { key: 'model-uji/linkA/u2/area', uid: 'u2', link: 'linkA', element_id: '22', qty: 9, unit: 'm²', stale: false },
  ],
}
const { rows } = rabNormalizeExternalPayload(payload, 'snapshot')
const meta = { file: payload.file, modelId: 'model-uji', stamp: 'T1' }
const project = { model: 'model-uji', model_path: 'C:\\Model\\Uji.rvt' }
const okInvoke = (tokens) => async (cmd, args) => {
  assert.equal(cmd, 'revit_selection')
  assert.equal(args.file, meta.file); assert.equal(args.model, 'model-uji'); assert.equal(args.stamp, 'T1')
  return { model: 'model-uji', stamp: 'T1', tokens }
}

test('satu elemen host (dua metode ukur) -> unique, kedua baris diekspos', async () => {
  const r = await rabLoadRevitSelection({ invoke: okInvoke([{ link: '', uid: 'u1' }]), project, meta, rows })
  assert.equal(r.status, 'unique'); assert.equal(r.ok, true)
  assert.deepEqual(r.canonicals, ['|u1']); assert.equal(r.rows.length, 2)
})

test('elemen tautan -> unique via link|uid', async () => {
  const r = await rabLoadRevitSelection({ invoke: okInvoke([{ link: 'linkA', uid: 'u2' }]), project, meta, rows })
  assert.equal(r.status, 'unique'); assert.deepEqual(r.canonicals, ['linkA|u2'])
})

test('dua identitas berbeda -> multiple, TIDAK memilih diam-diam', async () => {
  const r = await rabLoadRevitSelection({ invoke: okInvoke([{ link: '', uid: 'u1' }, { link: 'linkA', uid: 'u2' }]), project, meta, rows })
  assert.equal(r.status, 'multiple'); assert.equal(r.ok, false); assert.deepEqual(r.rows, [])
  assert.equal(r.canonicals.length, 2)
})

test('token tak ditemukan pada snapshot tampil -> not-found jujur', async () => {
  const r = await rabLoadRevitSelection({ invoke: okInvoke([{ link: '', uid: 'tidak-ada' }]), project, meta, rows })
  assert.equal(r.status, 'not-found'); assert.equal(r.ok, false); assert.deepEqual(r.unresolved, ['|tidak-ada'])
})

test('token kosong dari backend -> empty', async () => {
  const r = await rabLoadRevitSelection({ invoke: okInvoke([]), project, meta, rows })
  assert.equal(r.status, 'empty'); assert.equal(r.ok, false)
})

test('backend menolak stamp berubah -> stamp-mismatch, tanpa baris', async () => {
  const invoke = async () => { throw new Error('Stamp pilihan berbeda dari snapshot yang tampil. Muat ulang model.') }
  const r = await rabLoadRevitSelection({ invoke, project, meta, rows })
  assert.equal(r.status, 'stamp-mismatch'); assert.deepEqual(r.rows, [])
})

test('backend menolak bukan sesi -> bukan-sesi', async () => {
  const invoke = async () => { throw new Error('Pilih sesi konektor Revit terlebih dahulu.') }
  const r = await rabLoadRevitSelection({ invoke, project, meta, rows })
  assert.equal(r.status, 'bukan-sesi')
})

test('backend belum ada pilihan -> empty berpesan jelas', async () => {
  const invoke = async () => { throw new Error('Belum ada pilihan Revit pada sesi ini.') }
  const r = await rabLoadRevitSelection({ invoke, project, meta, rows })
  assert.equal(r.status, 'empty'); assert.match(r.message, /Belum ada pilihan Revit/)
})

test('meta tak lengkap -> load-failed tanpa memanggil backend', async () => {
  let called = false
  const invoke = async () => { called = true; return {} }
  const r = await rabLoadRevitSelection({ invoke, project, meta: { file: '', modelId: '', stamp: '' }, rows })
  assert.equal(r.status, 'load-failed'); assert.equal(called, false)
})

test('payload backend berbentuk salah -> load-failed', async () => {
  const invoke = async () => ({ model: 'model-uji' })
  const r = await rabLoadRevitSelection({ invoke, project, meta, rows })
  assert.equal(r.status, 'load-failed')
})
