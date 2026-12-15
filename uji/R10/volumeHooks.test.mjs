// Regresi WA-GUI: setiap hook React yang dipakai Volume.tsx wajib
// terimpor dari 'react'. Kegagalan sebelumnya: useRef dipakai penjadwal
// pencarian (W-Fokus) tanpa impor -> ReferenceError deterministik saat
// halaman Volume pertama dirender (crash startup Volume, layar kosong).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = readFileSync(fileURLToPath(new URL('../../studio/Volume.tsx', import.meta.url)), 'utf8')
const importLine = src.split('\n').find((l) => l.includes("from 'react'")) || ''
const imported = new Set(
  [...importLine.matchAll(/\b(useState|useEffect|useRef|useMemo|useCallback|useReducer|useContext|useLayoutEffect|useId)\b/g)].map((m) => m[1]),
)
const body = src.slice(src.indexOf('\n', src.indexOf("from 'react'")))

test('semua hook React yang dipakai Volume.tsx adalah impor react', () => {
  const used = new Set([...body.matchAll(/\b(useState|useEffect|useRef|useMemo|useCallback|useReducer|useContext|useLayoutEffect|useId)\b/g)].map((m) => m[1]))
  for (const h of used) {
    assert.ok(imported.has(h) || body.includes(`React.${h}`), `hook ${h} dipakai tanpa impor react`)
  }
})

test('useRef terimpor (penjaga crash W-Uji)', () => {
  assert.ok(imported.has('useRef'), `impor react saat ini: ${importLine}`)
})
