export interface ShellRoute {
  group?: string
  itemId?: string
  analysisCode?: string
  tab?: number
  search?: string
  focusId?: string
  focusSeq?: number
  kembali?: string
}

export interface ParsedHref {
  page?: number
  modal?: string
  route: ShellRoute
}

const stringKeys = ['group', 'itemId', 'analysisCode', 'search', 'focusId', 'kembali'] as const

export function normalizeRoute(input: unknown): ShellRoute {
  if (!input || typeof input !== 'object') return {}
  const src = input as Record<string, unknown>
  const route: ShellRoute = {}
  for (const key of stringKeys) {
    const value = src[key]
    if (typeof value === 'string' && value.trim()) route[key] = value.trim()
  }
  const tab = src.tab
  if (typeof tab === 'number' && Number.isFinite(tab) && tab >= 0) route.tab = Math.floor(tab)
  const seq = src.focusSeq
  if (typeof seq === 'number' && Number.isFinite(seq) && seq >= 0) route.focusSeq = Math.floor(seq)
  return route
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function parseHref(href: unknown): ParsedHref {
  if (typeof href !== 'string') return {route: {}}
  if (!href.trim()) return {page: 0, route: {}}
  if (href.trim() === '#') return {route: {}}
  const raw = href.trim()
  const hashIndex = raw.indexOf('#')
  const hash = hashIndex >= 0 ? decodeSegment(raw.slice(hashIndex + 1)) : ''
  const beforeHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw
  const queryIndex = beforeHash.indexOf('?')
  const rawPath = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ''

  let path = rawPath.split('/').map(decodeSegment).join('/')
  if (path && !path.startsWith('/')) path = '/' + path
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)

  const route: ShellRoute = {}
  if (query) {
    const params = new URLSearchParams(query)
    for (const key of stringKeys) {
      const value = params.get(key)
      if (value && value.trim()) route[key] = value.trim()
    }
    const tab = params.get('tab')
    if (tab !== null && /^\d+$/.test(tab.trim())) route.tab = Number(tab.trim())
  }
  if (hash === 'realisasi' && route.tab === undefined) route.tab = 1
  else if (hash && hash !== 'realisasi' && !route.focusId) route.focusId = hash

  if (path === '/panduan') return {modal: 'panduan', route}
  if (path === '' || path === '/') return {page: 0, route}
  if (path === '/kelola') return {page: 6, route}
  if (path === '/addin') return {page: 7, route}
  const segments = path.split('/').filter(Boolean)
  if (segments[0] === 'proyek' && segments.length >= 2) {
    if (segments[2] === 'jadwal') return {page: 4, route}
    if (segments.length === 2) return {page: 0, route}
    return {route}
  }
  const navPages: Record<string, number> = {
    '/volume': 1,
    '/harga': 2,
    '/rab': 3,
    '/jadwal': 4,
    '/dokumen': 5,
  }
  const page = navPages[path]
  return page === undefined ? {route} : {page, route}
}
