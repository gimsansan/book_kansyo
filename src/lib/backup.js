import { exportJson, getLastModified, getSnapshot } from './storage.js'

const KEY = 'book-kansyo-backup-v1'
const DAY = 24 * 60 * 60 * 1000
const REMIND_AFTER_DAYS = 7
const SNOOZE_DAYS = 3
const URGENT_UNSAVED = 20

const backupListeners = new Set()
let backupVersion = 0

function notifyBackupListeners() {
  backupVersion += 1
  backupListeners.forEach((listener) => listener())
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === KEY) {
      notifyBackupListeners()
    }
  })
}

export function subscribeBackup(listener) {
  backupListeners.add(listener)
  return () => backupListeners.delete(listener)
}

export function getBackupVersion() {
  return backupVersion
}

function readState() {
  try {
    if (typeof localStorage === 'undefined') return {}
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function writeState(patch) {
  const next = { ...readState(), ...patch }
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // 저장소가 막혀 있으면 기록만 포기한다
  }
  notifyBackupListeners()
  return next
}

export function getBackupState() {
  const state = readState()
  return {
    at: typeof state.at === 'string' ? state.at : '',
    count: Number.isFinite(state.count) ? state.count : 0,
    snoozedAt: typeof state.snoozedAt === 'string' ? state.snoozedAt : '',
  }
}

export function markBackupDone(now = new Date()) {
  return writeState({
    at: now.toISOString(),
    count: getSnapshot().quotes.length,
    snoozedAt: '',
  })
}

export function snoozeBackup(now = new Date()) {
  return writeState({ snoozedAt: now.toISOString() })
}

// 백업을 권할지 판단한다. 권하지 않을 때는 null.
export function evaluateReminder({ quoteCount, state, lastModifiedAt = '', now = Date.now() }) {
  if (quoteCount <= 0) return null

  const since = (iso) => (iso ? (now - Date.parse(iso)) / DAY : Infinity)
  if (since(state.snoozedAt) < SNOOZE_DAYS) return null

  const unsaved = Math.max(0, quoteCount - state.count)
  const days = since(state.at)

  if (!state.at) return { unsaved: quoteCount, days: null, never: true }

  const modified = Boolean(
    lastModifiedAt && Date.parse(lastModifiedAt) > Date.parse(state.at),
  )
  if (unsaved === 0 && !modified) return null
  if (unsaved >= URGENT_UNSAVED || days >= REMIND_AFTER_DAYS) {
    return { unsaved, days: Math.floor(days), never: false }
  }
  return null
}

export function getBackupReminder(now = Date.now()) {
  return evaluateReminder({
    quoteCount: getSnapshot().quotes.length,
    state: getBackupState(),
    lastModifiedAt: getLastModified(),
    now,
  })
}

export function formatBackupFilename(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `book-kansyo-${year}-${month}-${day}.json`
}

export function getBackupSizeBytes() {
  const json = exportJson()
  return typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(json).length
    : json.length
}

export function downloadBackup() {
  const blob = new Blob([exportJson()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = formatBackupFilename()
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  markBackupDone()
}
