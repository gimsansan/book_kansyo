import { describe, expect, it, vi } from 'vitest'
import {
  evaluateReminder,
  formatBackupFilename,
  getBackupSizeBytes,
  getBackupVersion,
  markBackupDone,
  snoozeBackup,
  subscribeBackup,
} from './backup.js'
import { addQuote, exportJson, importJson } from './storage.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-10-08T00:00:00.000Z')
const daysAgo = (n) => new Date(NOW - n * DAY).toISOString()
const empty = { at: '', count: 0, snoozedAt: '' }

describe('evaluateReminder', () => {
  it('문구가 없으면 백업을 권하지 않는다', () => {
    expect(evaluateReminder({ quoteCount: 0, state: empty, now: NOW })).toBe(null)
  })

  it('한 번도 백업한 적이 없으면 바로 권한다', () => {
    const result = evaluateReminder({ quoteCount: 3, state: empty, now: NOW })
    expect(result).toEqual({ unsaved: 3, days: null, never: true })
  })

  it('백업 뒤 새 문구가 없으면 권하지 않는다', () => {
    const state = { at: daysAgo(30), count: 5, snoozedAt: '' }
    expect(evaluateReminder({ quoteCount: 5, state, now: NOW })).toBe(null)
  })

  it('새 문구가 있어도 백업한 지 일주일이 안 됐으면 기다린다', () => {
    const state = { at: daysAgo(2), count: 5, snoozedAt: '' }
    expect(evaluateReminder({ quoteCount: 8, state, now: NOW })).toBe(null)
  })

  it('일주일이 지나고 새 문구가 있으면 권한다', () => {
    const state = { at: daysAgo(9), count: 5, snoozedAt: '' }
    expect(evaluateReminder({ quoteCount: 8, state, now: NOW })).toEqual({
      unsaved: 3,
      days: 9,
      never: false,
    })
  })

  it('쌓인 문구가 많으면 기간과 상관없이 권한다', () => {
    const state = { at: daysAgo(1), count: 0, snoozedAt: '' }
    expect(evaluateReminder({ quoteCount: 25, state, now: NOW })?.unsaved).toBe(25)
  })

  it('나중에를 누르면 사흘 동안 조용하다', () => {
    const state = { at: '', count: 0, snoozedAt: daysAgo(1) }
    expect(evaluateReminder({ quoteCount: 9, state, now: NOW })).toBe(null)
    const old = { at: '', count: 0, snoozedAt: daysAgo(4) }
    expect(evaluateReminder({ quoteCount: 9, state: old, now: NOW })?.never).toBe(true)
  })

  it('문구 개수가 같아도 백업 이후 수정이 있었고 일주일이 지났으면 권한다', () => {
    const state = { at: daysAgo(8), count: 5, snoozedAt: '' }
    expect(
      evaluateReminder({
        quoteCount: 5,
        state,
        lastModifiedAt: daysAgo(2),
        now: NOW,
      }),
    ).toEqual({ unsaved: 0, days: 8, never: false })
  })

  it('마지막 수정 시점이 백업 이전이면 개수가 같을 때 권하지 않는다', () => {
    const state = { at: daysAgo(8), count: 5, snoozedAt: '' }
    expect(
      evaluateReminder({
        quoteCount: 5,
        state,
        lastModifiedAt: daysAgo(10),
        now: NOW,
      }),
    ).toBe(null)
  })
})

describe('subscribeBackup', () => {
  it('markBackupDone과 snoozeBackup 호출 시 리스너를 알리고 버전을 올린다', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeBackup(listener)
    const before = getBackupVersion()

    markBackupDone(new Date(NOW))
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getBackupVersion()).toBe(before + 1)

    snoozeBackup(new Date(NOW))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(getBackupVersion()).toBe(before + 2)

    unsubscribe()
    snoozeBackup(new Date(NOW))
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('formatBackupFilename', () => {
  it('UTC가 아닌 로컬 날짜 기준으로 파일명을 만든다', () => {
    const localDate = new Date(2026, 0, 5, 0, 30)
    expect(formatBackupFilename(localDate)).toBe('book-kansyo-2026-01-05.json')
  })
})

describe('getBackupSizeBytes', () => {
  it('UTF-8 바이트 기준으로 직렬화된 백업 크기를 반환한다', () => {
    const previous = exportJson()
    try {
      importJson(JSON.stringify({ books: [], quotes: [] }))
      const emptySize = getBackupSizeBytes()
      expect(emptySize).toBeGreaterThan(0)

      addQuote({
        title: '테스트 도서',
        author: '홍길동',
        text: '한글 멀티바이트 문장입니다.',
        raw: '',
      })
      const withQuoteSize = getBackupSizeBytes()
      expect(withQuoteSize).toBeGreaterThan(emptySize)
    } finally {
      importJson(previous)
    }
  })
})
