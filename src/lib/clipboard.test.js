import { describe, expect, it } from 'vitest'
import { formatQuoteForCopy } from './clipboard.js'

describe('formatQuoteForCopy', () => {
  it('책 제목과 저자가 모두 있으면 함께 포맷한다', () => {
    expect(
      formatQuoteForCopy(
        { text: '좋은 문장은 오래 남는다.' },
        { title: '독서의 기술', author: '홍길동' },
      ),
    ).toBe('"좋은 문장은 오래 남는다." — 독서의 기술, 홍길동')
  })

  it('저자 없이 책 제목만 있으면 제목만 붙인다', () => {
    expect(
      formatQuoteForCopy({ text: '짧은 문구' }, { title: '작자 미상집', author: '' }),
    ).toBe('"짧은 문구" — 작자 미상집')
  })

  it('책 정보가 없으면 본문만 따옴표로 감싼다', () => {
    expect(formatQuoteForCopy({ text: '홀로 남은 문구' }, null)).toBe(
      '"홀로 남은 문구"',
    )
  })

  it('본문과 서지 정보의 앞뒤 공백을 정리한다', () => {
    expect(
      formatQuoteForCopy(
        { text: '  여백 있는 문구  ' },
        { title: '  제목  ', author: '  저자  ' },
      ),
    ).toBe('"여백 있는 문구" — 제목, 저자')
  })
})
