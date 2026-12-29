export const THEME_KEY = 'book-kansyo-theme-v1'
export const LIGHT_THEME_COLOR = '#f5ede0'
export const DARK_THEME_COLOR = '#181310'

export function normalizeThemePreference(value) {
  if (value === 'light' || value === 'dark' || value === 'system') return value
  return 'system'
}

export function resolveTheme(preference, systemPrefersDark = false) {
  const normalized = normalizeThemePreference(preference)
  if (normalized === 'light' || normalized === 'dark') return normalized
  return systemPrefersDark ? 'dark' : 'light'
}

export function nextThemePreference(preference) {
  const normalized = normalizeThemePreference(preference)
  if (normalized === 'system') return 'dark'
  if (normalized === 'dark') return 'light'
  return 'system'
}

const listeners = new Set()

function readPreference() {
  try {
    if (typeof localStorage === 'undefined') return 'system'
    return normalizeThemePreference(localStorage.getItem(THEME_KEY))
  } catch {
    return 'system'
  }
}

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function applyThemeToDocument(resolved) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = resolved
  const meta = document.querySelector?.('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute(
      'content',
      resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR,
    )
  }
}

function notify() {
  listeners.forEach((listener) => listener())
}

let preference = readPreference()

export function getThemePreference() {
  return preference
}

export function getResolvedTheme() {
  return resolveTheme(preference, getSystemPrefersDark())
}

export function setThemePreference(next) {
  const normalized = normalizeThemePreference(next)
  preference = normalized
  if (typeof localStorage !== 'undefined') {
    try {
      if (normalized === 'system') localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, normalized)
    } catch {
      // 저장소가 막혀 있으면 메모리 상태만 유지한다
    }
  }
  applyThemeToDocument(getResolvedTheme())
  notify()
  return normalized
}

export function cycleTheme() {
  return setThemePreference(nextThemePreference(preference))
}

export function subscribeTheme(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  applyThemeToDocument(getResolvedTheme())

  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onMediaChange = () => {
      if (preference === 'system') {
        applyThemeToDocument(getResolvedTheme())
        notify()
      }
    }
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onMediaChange)
    } else if (typeof media.addListener === 'function') {
      media.addListener(onMediaChange)
    }
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('storage', (event) => {
      if (event.key === null || event.key === THEME_KEY) {
        preference = readPreference()
        applyThemeToDocument(getResolvedTheme())
        notify()
      }
    })
  }
}
