import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime } from './format.js'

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
