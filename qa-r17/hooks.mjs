// Loader ESM kecil: resolve impor tanpa ekstensi gaya bundler (./RabTypes -> .ts/.tsx).
// Hanya untuk modul murni studio (RabEdit/RabWbs/RabSync/WbsModel/money); Node 26 men-strip tipe TS.
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

export async function resolve(specifier, context, nextResolve) {
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
    const dasar = join(dirname(fileURLToPath(context.parentURL)), specifier)
    for (const suf of ['', '.ts', '.tsx', '.js', '.mjs']) {
      if (suf && existsSync(dasar + suf)) return { url: pathToFileURL(dasar + suf).href, shortCircuit: true }
    }
    for (const suf of ['/index.ts', '/index.tsx']) {
      if (existsSync(dasar + suf)) return { url: pathToFileURL(dasar + suf).href, shortCircuit: true }
    }
  }
  return nextResolve(specifier, context)
}
