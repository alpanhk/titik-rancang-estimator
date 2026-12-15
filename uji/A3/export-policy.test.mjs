import assert from 'node:assert/strict'
import {test} from 'node:test'
import {assessExport,exportSnapshot,snapshotChanged} from '../../studio/shellExport.ts'

const sehat = {name:'Proyek Uji',code:'UJI-01',revision:3,items:[{analysis:'CAT-01'}],analyses:[{code:'CAT-01'}]}
const langsung = {name:'Proyek Uji',code:'UJI-01',revision:3,items:[{analysis:''}],analyses:[]}
const kosong = {name:'Kosong',code:'',revision:0,items:[],analyses:[]}

test('A3-01 proyek kosong diblokir untuk semua format', () => {
  for (const kind of ['xlsx', 'pdf', 'ahsp', 'print']) {
    const r = assessExport({kind, p: kosong, issues: [], warnings: []})
    assert.equal(r.level, 'blocked', kind)
    assert.match(r.blockers.join(' '), /belum memiliki pekerjaan/i)
  }
})

test('A3-01 laporan AHSP tanpa AHSP terpakai diblokir', () => {
  const r = assessExport({kind: 'ahsp', p: langsung, issues: [], warnings: []})
  assert.equal(r.level, 'blocked')
  assert.match(r.blockers.join(' '), /AHSP terpakai/i)
  // xlsx atas proyek langsung yang sehat tetap bersih
  assert.equal(assessExport({kind: 'xlsx', p: langsung, issues: [], warnings: []}).level, 'clean')
})

test('A3-01 proyek sehat bersih tanpa konfirmasi draf', () => {
  const r = assessExport({kind: 'xlsx', p: sehat, issues: [], warnings: []})
  assert.equal(r.level, 'clean')
  assert.equal(r.canDraft, true)
  assert.deepEqual(r.problems, [])
})

test('A3-01 data kedaluwarsa/conflict dari inspect menjadi draft-confirm (xlsx/pdf)', () => {
  for (const kind of ['xlsx', 'pdf']) {
    const r = assessExport({kind, p: sehat, issues: ['1.1 · Uji: Sumber tidak mutakhir, ganda atau berbeda satuan'], warnings: []})
    assert.equal(r.level, 'draft-confirm', kind)
  }
})

test('A3-01 harga nol dan alokasi tidak cocok menjadi draft-confirm', () => {
  const nol = assessExport({kind: 'pdf', p: sehat, issues: ['1.1 · Uji: Telusuri koefisien, HSD nol atau sumber biaya'], warnings: []})
  assert.equal(nol.level, 'draft-confirm')
  const alokasi = assessExport({kind: 'xlsx', p: sehat, issues: ['1.1 · Uji: Alokasi minggu berbeda dari volume'], warnings: []})
  assert.equal(alokasi.level, 'draft-confirm')
})

test('A3-01 peringatan impor menjadi draft-confirm', () => {
  const r = assessExport({kind: 'xlsx', p: sehat, issues: [], warnings: ['Baris 12 dilewati saat impor']})
  assert.equal(r.level, 'draft-confirm')
  assert.deepEqual(r.problems, ['Baris 12 dilewati saat impor'])
})

test('A3-02 format tanpa tanda draf jelas diblokir saat bermasalah (ahsp/print)', () => {
  for (const kind of ['ahsp', 'print']) {
    const r = assessExport({kind, p: sehat, issues: ['masalah aktif'], warnings: []})
    assert.equal(r.canDraft, false, kind)
    assert.equal(r.level, 'blocked', kind)
    assert.match(r.blockers.join(' '), /draf/i)
  }
  // cetak bersih tetap boleh
  assert.equal(assessExport({kind: 'print', p: sehat, issues: [], warnings: []}).level, 'clean')
})

test('A3-03 jenis laporan tak dikenal ditolak, tidak jatuh ke pdf', () => {
  const r = assessExport({kind: 'docx', p: sehat, issues: [], warnings: []})
  assert.equal(r.known, false)
  assert.equal(r.level, 'blocked')
})

test('A3-03 snapshot berubah membatalkan persetujuan dialog', () => {
  const c = {total: 2250000, issues: []}
  const a = exportSnapshot(sehat, c, 'C:\\uji\\proyek.tre3')
  assert.equal(snapshotChanged(a, exportSnapshot(sehat, c, 'C:\\uji\\proyek.tre3')), false)
  assert.equal(snapshotChanged(a, exportSnapshot({...sehat, revision: 4}, c, 'C:\\uji\\proyek.tre3')), true)
  assert.equal(snapshotChanged(a, exportSnapshot(sehat, {...c, total: 2000000}, 'C:\\uji\\proyek.tre3')), true)
  assert.equal(snapshotChanged(a, exportSnapshot(sehat, {...c, issues: ['baru']}, 'C:\\uji\\proyek.tre3')), true)
  assert.equal(snapshotChanged(a, exportSnapshot(sehat, c, 'D:\\lain.tre3')), true)
})
