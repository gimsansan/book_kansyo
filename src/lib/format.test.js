import { describe, expect, it } from 'vitest'
import { formatBytes, formatDate, formatDateTime, getDailyIndex } from './format.js'

describe('formatDate / formatDateTime', () => {
  const sampleIso = '2026-10-08T01:40:00.000Z'

  it('유효한 ISO 문자열에 대해 formatDate가 기존 toLocaleString과 같은 결과를 반환한다', () => {
    const expected = new Date(sampleIso).toLocaleString('ko-KR', {
      year: '2-digit',
      month: 'short',
      day: 'numeric',
    })
    expect(formatDate(sampleIso)).toBe(expected)
  })

  it('유효한 ISO 문자열에 대해 formatDateTime이 기존 toLocaleString과 같은 결과를 반환한다', () => {
    const expected = new Date(sampleIso).toLocaleString('ko-KR', {
      year: '2-digit',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    expect(formatDateTime(sampleIso)).toBe(expected)
  })

  it('Date 인스턴스 입력도 정상 포맷한다', () => {
    const date = new Date(sampleIso)
    expect(formatDate(date)).toBe(formatDate(sampleIso))
    expect(formatDateTime(date)).toBe(formatDateTime(sampleIso))
  })

  it('null, undefined, 빈 문자열 입력 시 빈 문자열을 반환한다', () => {
    expect(formatDate(null)).toBe('')
    expect(formatDate(undefined)).toBe('')
    expect(formatDate('')).toBe('')
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime(undefined)).toBe('')
    expect(formatDateTime('')).toBe('')
  })

  it('유효하지 않은 날짜 문자열에서도 예외 없이 빈 문자열을 반환한다', () => {
    expect(formatDate('not-a-date')).toBe('')
    expect(formatDateTime('not-a-date')).toBe('')
  })
})

describe('formatBytes', () => {
  it('바이트 크기에 맞는 단위로 포맷한다', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1048576)).toBe('1.00 MB')
  })

  it('음수나 유효하지 않은 값은 빈 문자열을 반환한다', () => {
    expect(formatBytes(-1)).toBe('')
    expect(formatBytes(Number.NaN)).toBe('')
  })
})

describe('getDailyIndex', () => {
  it('길이가 0 이하이면 0을 반환한다', () => {
    expect(getDailyIndex(0)).toBe(0)
    expect(getDailyIndex(-3)).toBe(0)
  })

  it('같은 로컬 날짜에는 동일한 인덱스를, 다음 날에는 +1 순환 인덱스를 반환한다', () => {
    const length = 5
    const day1Morning = new Date(2026, 9, 8, 9, 0)
    const day1Night = new Date(2026, 9, 8, 23, 59)
    const day2Morning = new Date(2026, 9, 9, 0, 1)

    const idx1 = getDailyIndex(length, day1Morning)
    expect(getDailyIndex(length, day1Night)).toBe(idx1)
    expect(getDailyIndex(length, day2Morning)).toBe((idx1 + 1) % length)
  })
})
