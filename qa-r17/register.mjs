import { register } from 'node:module'
import { pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const sini = dirname(fileURLToPath(import.meta.url))
register(pathToFileURL(join(sini, 'hooks.mjs')).href, pathToFileURL(sini + '/'))
