// Regresi startup crash (React #310): tidak ada hook React sesudah
// early return `if(!data)` pada komponen App di studio/main.tsx.
// Hook sesudah return bersyarat mengubah jumlah hook antar-render
// (null -> data termuat) dan menyebabkan halaman kosong deterministik.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = readFileSync(fileURLToPath(new URL('../../studio/main.tsx', import.meta.url)), 'utf8')
const app = src.slice(src.indexOf('function App()'))
const anchor = app.indexOf('if(!data)return')
assert.ok(anchor > 0, 'jangkar early return App tidak ditemukan')

test('tidak ada hook React sesudah early return App', () => {
  const hookRe = /\buse(State|Effect|Ref|Memo|Callback|Reducer|Context|LayoutEffect)\s*\(/g
  const offenders = []
  let m
  while ((m = hookRe.exec(app))) {
    if (m.index > anchor) offenders.push(`baris~${app.slice(0, m.index).split('\n').length}: ${m[0]}`)
  }
  assert.deepEqual(offenders, [])
})

test('agregasi kelompok App tetap satu lintasan tanpa useMemo', () => {
  assert.ok(!app.slice(anchor).includes('useMemo('))
  assert.ok(app.includes('new Map'))
})
