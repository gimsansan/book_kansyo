import { beforeEach, describe, expect, it } from 'vitest'

const mem = {}
globalThis.localStorage = {
  getItem: (key) => (key in mem ? mem[key] : null),
  setItem: (key, value) => {
    mem[key] = String(value)
  },
  removeItem: (key) => {
    delete mem[key]
  },
}

const storage = await import('./storage.js')

describe('quote order and move', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('같은 책은 입력 순서를 유지하고, 드래그 순서대로 다시 배열한다', () => {
    const first = storage.addQuote({
      title: '책1',
      author: '저자',
      text: '하나',
      raw: '',
    })
    storage.addQuote({ title: '책2', author: '다른', text: '사이', raw: '' })
    storage.addQuote({ title: '책1', author: '저자', text: '둘', raw: '' })
    storage.addQuote({ title: '책1', author: '저자', text: '셋', raw: '' })

    const before = storage.listQuotesByBook(first.book.id).map((quote) => quote.text)
    expect(before).toEqual(['하나', '둘', '셋'])

    const ids = storage.listQuotesByBook(first.book.id).map((quote) => quote.id)
    storage.reorderQuotes(first.book.id, [ids[2], ids[0], ids[1]])
    const after = storage.listQuotesByBook(first.book.id).map((quote) => quote.text)
    expect(after).toEqual(['셋', '하나', '둘'])
  })

  it('같은 제목·저자로 바꾸면 병합하지 않고 저장을 막는다', () => {
    const first = storage.addQuote({ title: '책1', author: '저자', text: '하나', raw: '' })
    const second = storage.addQuote({ title: '책2', author: '다른', text: '둘', raw: '' })

    const result = storage.updateBook(second.book.id, { title: ' 책1 ', author: '저자' })
    expect(result.ok).toBe(false)
    expect(result.duplicateBook.id).toBe(first.book.id)
    expect(storage.getBook(second.book.id).title).toBe('책2')
    expect(storage.listQuotesByBook(first.book.id)).toHaveLength(1)
    expect(storage.listQuotesByBook(second.book.id)).toHaveLength(1)

    expect(storage.updateBook(second.book.id, { title: '책3', author: '다른' }).ok).toBe(true)
    expect(storage.getBook(second.book.id).title).toBe('책3')
  })

  it('제목이나 저자가 비면 저장하지 않는다', () => {
    const item = storage.addQuote({ title: '책1', author: '저자', text: '하나', raw: '' })
    expect(storage.updateBook(item.book.id, { title: '  ', author: '' }).ok).toBe(false)
    expect(storage.updateBook(item.book.id, { title: '책1', author: '   ' }).ok).toBe(false)
    expect(storage.getBook(item.book.id).author).toBe('저자')
    expect(() => storage.addQuote({ title: '', author: '저자', text: '본문', raw: '' })).toThrow()
    expect(() => storage.addQuote({ title: '책2', author: '', text: '본문', raw: '' })).toThrow()
  })

  it('마지막 문구를 삭제하면 빈 책도 함께 삭제된다', () => {
    const item = storage.addQuote({
      title: '보관책',
      author: '작가',
      text: '내용',
      raw: '',
    })
    storage.deleteQuote(item.quote.id)
    expect(storage.getBook(item.book.id)).toBeNull()
    expect(storage.listQuotesByBook(item.book.id)).toHaveLength(0)
  })

  it('deleteBook으로 수동 삭제하면 책과 포함된 문구가 삭제된다', () => {
    const item = storage.addQuote({
      title: '삭제대상책',
      author: '작가',
      text: '내용1',
      raw: '',
    })
    storage.addQuote({
      title: '삭제대상책',
      author: '작가',
      text: '내용2',
      raw: '',
    })
    expect(storage.listQuotesByBook(item.book.id)).toHaveLength(2)

    storage.deleteBook(item.book.id)
    expect(storage.getBook(item.book.id)).toBeNull()
    expect(storage.listQuotesByBook(item.book.id)).toHaveLength(0)
  })
})

describe('mergeJson — 합치기 가져오기', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  // 다른 기기에서 내보낸 백업을 흉내 낸다. id는 이 기기와 겹치지 않는다.
  function otherDevice(books, quotes) {
    return JSON.stringify({ books, quotes })
  }

  it('이 기기에 없는 책과 문구만 더한다', () => {
    const mine = storage.addQuote({
      title: '내 책',
      author: '저자',
      text: '내 문구',
      raw: '',
    })
    const report = storage.mergeJson(
      otherDevice(
        [{ id: 'b-other', title: '남의 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
        [
          {
            id: 'q-other',
            book_id: 'b-other',
            text: '남의 문구',
            position: 0,
            created_at: '2026-01-01T00:00:00.000Z',
          },
        ],
      ),
    )

    expect(report).toEqual({ books: 1, quotes: 1, skipped: 0 })
    expect(storage.listBooks()).toHaveLength(2)
    // 원래 있던 것은 그대로
    expect(storage.listQuotesByBook(mine.book.id).map((q) => q.text)).toEqual(['내 문구'])
  })

  it('id가 달라도 제목·저자가 같으면 같은 책으로 합친다', () => {
    const mine = storage.addQuote({
      title: '같은 책',
      author: '저자',
      text: '이 기기 문구',
      raw: '',
    })
    storage.mergeJson(
      otherDevice(
        [{ id: 'b-other', title: '같은 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
        [
          {
            id: 'q-other',
            book_id: 'b-other',
            text: '저 기기 문구',
            position: 0,
            created_at: '2026-01-01T00:00:00.000Z',
          },
        ],
      ),
    )

    // 책이 둘로 갈라지지 않는다
    expect(storage.listBooks()).toHaveLength(1)
    expect(storage.listQuotesByBook(mine.book.id).map((q) => q.text)).toEqual([
      '이 기기 문구',
      '저 기기 문구',
    ])
  })

  it('같은 책에 같은 본문이 이미 있으면 건너뛴다', () => {
    storage.addQuote({ title: '책', author: '저자', text: '겹치는 문구', raw: '' })
    const report = storage.mergeJson(
      otherDevice(
        [{ id: 'b-other', title: '책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
        [
          {
            id: 'q-other',
            book_id: 'b-other',
            text: '  겹치는 문구  ',
            position: 0,
            created_at: '2026-01-01T00:00:00.000Z',
          },
        ],
      ),
    )

    expect(report.quotes).toBe(0)
    expect(report.skipped).toBe(1)
    expect(storage.listQuotesByBook(storage.listBooks()[0].id)).toHaveLength(1)
  })

  it('id가 겹치면 이 기기의 문구를 남긴다', () => {
    const mine = storage.addQuote({ title: '책', author: '저자', text: '원본', raw: '' })
    storage.mergeJson(
      otherDevice(
        [{ id: mine.book.id, title: '책', author: '저자', created_at: mine.book.created_at }],
        [
          {
            id: mine.quote.id,
            book_id: mine.book.id,
            text: '다른 기기에서 고친 글',
            position: 0,
            created_at: mine.quote.created_at,
          },
        ],
      ),
    )

    expect(storage.listQuotesByBook(mine.book.id).map((q) => q.text)).toEqual(['원본'])
  })

  it('합쳐 넣은 문구는 그 책의 맨 뒤에 붙고 순서가 겹치지 않는다', () => {
    const mine = storage.addQuote({ title: '책', author: '저자', text: 'A', raw: '' })
    storage.addQuote({ title: '책', author: '저자', text: 'B', raw: '' })
    storage.mergeJson(
      otherDevice(
        [{ id: 'b-other', title: '책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
        [
          { id: 'q1', book_id: 'b-other', text: 'C', position: 0, created_at: '2026-01-01T00:00:00.000Z' },
          { id: 'q2', book_id: 'b-other', text: 'D', position: 1, created_at: '2026-01-01T00:00:00.000Z' },
        ],
      ),
    )

    const ordered = storage.listQuotesByBook(mine.book.id)
    expect(ordered.map((q) => q.text)).toEqual(['A', 'B', 'C', 'D'])
    expect(ordered.map((q) => q.position)).toEqual([0, 1, 2, 3])
  })

  it('덮어쓰기(importJson)와 달리 기존 데이터를 지우지 않는다', () => {
    storage.addQuote({ title: '지키고 싶은 책', author: '저자', text: '문구', raw: '' })
    const backup = otherDevice(
      [{ id: 'b-other', title: '다른 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
      [],
    )

    storage.mergeJson(backup)
    expect(storage.listBooks()).toHaveLength(2)

    storage.importJson(backup)
    expect(storage.listBooks()).toHaveLength(1)
  })

  it('백업 형식이 아니면 던지고 데이터를 건드리지 않는다', () => {
    storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    expect(() => storage.mergeJson('{"books":[]}')).toThrow()
    expect(storage.listBooks()).toHaveLength(1)
  })

  it('합치기 시 가져온 문구의 position 순서를 보존해 붙인다', () => {
    const mine = storage.addQuote({ title: '책', author: '저자', text: 'A', raw: '' })
    storage.mergeJson(
      otherDevice(
        [{ id: 'b-other', title: '책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
        [
          { id: 'q2', book_id: 'b-other', text: '  C  ', position: 1, created_at: '2026-01-01T00:00:00.000Z' },
          { id: 'q1', book_id: 'b-other', text: 'B', position: 0, created_at: '2026-01-01T00:00:00.000Z' },
        ],
      ),
    )

    expect(storage.listQuotesByBook(mine.book.id).map((q) => q.text)).toEqual(['A', 'B', 'C'])
  })
})

describe('데이터 안전 보강 — 정규화, 탭 동기화, 수정 시각', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('importJson은 일부 필드가 빠진 백업도 정규화해 크래시 없이 불러온다', () => {
    storage.importJson(
      JSON.stringify({
        books: [{ id: 'b1', title: '날짜 없는 책' }, { id: '', title: '무시됨' }],
        quotes: [{ id: 'q1', book_id: 'b1', text: '본문만 있는 문구' }],
      }),
    )

    const books = storage.listBooks()
    expect(books).toHaveLength(1)
    expect(books[0].title).toBe('날짜 없는 책')
    expect(books[0].author).toBe('')
    expect(books[0].created_at).toBeTruthy()
    expect(storage.listRecentQuotes(5)).toHaveLength(1)
  })

  it('importJson 정규화는 존재하지 않는 book_id의 고아 문구를 제거한다', () => {
    storage.importJson(
      JSON.stringify({
        books: [{ id: 'b1', title: '정상 책', author: '저자' }],
        quotes: [
          { id: 'q1', book_id: 'b1', text: '정상 문구' },
          { id: 'q-orphan', book_id: 'missing-book', text: '고아 문구' },
        ],
      }),
    )

    expect(storage.getSnapshot().quotes.map((q) => q.id)).toEqual(['q1'])
  })

  it('없는 ID로 deleteQuote나 deleteBook을 호출해도 lastModifiedAt을 바꾸지 않는다', () => {
    storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    storage.importJson(storage.exportJson())
    expect(storage.getLastModified()).toBe('')

    storage.deleteQuote('no-such-quote')
    storage.deleteBook('no-such-book')
    expect(storage.getLastModified()).toBe('')
    expect(storage.listBooks()).toHaveLength(1)
  })

  it('다른 탭에서 저장소가 바뀌었을 때 syncFromStorage로 최신 상태를 반영한다', () => {
    let notified = 0
    const off = storage.subscribe(() => {
      notified += 1
    })
    mem['book-kansyo-v1'] = JSON.stringify({
      books: [{ id: 'b-tab', title: '다른 탭 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
      quotes: [],
    })

    storage.syncFromStorage()
    off()

    expect(notified).toBe(1)
    expect(storage.listBooks().map((b) => b.title)).toEqual(['다른 탭 책'])
  })

  it('문구 메모를 수정하면 마지막 수정 시각이 기록된다', () => {
    const { quote } = storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    storage.importJson(storage.exportJson())
    expect(storage.getLastModified()).toBe('')

    storage.updateQuote(quote.id, { note: '새 메모' })
    expect(storage.getLastModified()).toBeTruthy()
  })

  it('updateQuote는 본문 수정 시 앞뒤 공백을 정리하고 빈 본문은 무시한다', () => {
    const { book, quote } = storage.addQuote({ title: '책', author: '저자', text: '원래 문구', raw: '' })
    storage.updateQuote(quote.id, { text: '   ' })
    expect(storage.listQuotesByBook(book.id)[0].text).toBe('원래 문구')

    storage.updateQuote(quote.id, { text: '  고친 문구  ' })
    expect(storage.listQuotesByBook(book.id)[0].text).toBe('고친 문구')
  })

  it('listBooks는 기본으로 최근 문구가 추가된 책을 위로 올리고, 가나다순·추가순 정렬을 지원한다', () => {
    storage.importJson(
      JSON.stringify({
        books: [
          { id: 'b-old', title: '다 책', author: '저자1', created_at: '2026-01-01T00:00:00.000Z' },
          { id: 'b-new', title: '가 책', author: '저자2', created_at: '2026-01-05T00:00:00.000Z' },
          { id: 'b-mid', title: '나 책', author: '저자3', created_at: '2026-01-03T00:00:00.000Z' },
        ],
        quotes: [
          { id: 'q1', book_id: 'b-old', text: '최신 문구', created_at: '2026-01-10T00:00:00.000Z' },
          { id: 'q2', book_id: 'b-new', text: '예전 문구', created_at: '2026-01-06T00:00:00.000Z' },
        ],
      }),
    )

    expect(storage.listBooks().map((b) => b.id)).toEqual(['b-old', 'b-new', 'b-mid'])
    expect(storage.listBooks('created').map((b) => b.id)).toEqual(['b-new', 'b-mid', 'b-old'])
    expect(storage.listBooks('title').map((b) => b.title)).toEqual(['가 책', '나 책', '다 책'])
  })

  it('searchQuotes는 공백 구분 AND 검색으로 본문·메모·제목·저자를 모두 검색한다', () => {
    const { quote } = storage.addQuote({
      title: '사피엔스',
      author: '유발 하라리',
      text: '인지 혁명의 시작',
      raw: '',
    })
    storage.updateQuote(quote.id, { note: '인류사 핵심', favorite: true })

    expect(storage.searchQuotes('하라리')).toHaveLength(1)
    expect(storage.searchQuotes('사피엔스')[0].book.title).toBe('사피엔스')
    expect(storage.searchQuotes('하라리 핵심')).toHaveLength(1)
    expect(storage.searchQuotes('하라리 없는단어')).toHaveLength(0)
    expect(storage.listFavoriteQuotes()).toHaveLength(1)
  })
})

describe('moveQuoteToBook — 문구 책 바꾸기', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('다른 책으로 옮기면 대상 책 맨 뒤에 붙고 메타를 보존하며 원래 책은 유지된다', () => {
    const src1 = storage.addQuote({ title: '원래 책', author: '저자A', text: '이동할 문구', raw: '원본' })
    storage.addQuote({ title: '원래 책', author: '저자A', text: '남는 문구', raw: '' })
    const dst = storage.addQuote({ title: '대상 책', author: '저자B', text: '기존 문구', raw: '' })

    storage.updateQuote(src1.quote.id, { page: '42', note: '중요 메모', favorite: true })
    const originalCreatedAt = storage.listQuotesByBook(src1.book.id)[0].created_at

    const result = storage.moveQuoteToBook(src1.quote.id, dst.book.id)
    expect(result).toEqual({
      ok: true,
      moved: true,
      sourceDeleted: false,
      targetBookId: dst.book.id,
    })

    expect(storage.getBook(src1.book.id)).not.toBeNull()
    expect(storage.listQuotesByBook(src1.book.id).map((q) => q.text)).toEqual(['남는 문구'])

    const movedList = storage.listQuotesByBook(dst.book.id)
    expect(movedList.map((q) => q.text)).toEqual(['기존 문구', '이동할 문구'])
    expect(movedList.map((q) => q.position)).toEqual([0, 1])
    expect(movedList[1]).toMatchObject({
      id: src1.quote.id,
      page: '42',
      note: '중요 메모',
      favorite: true,
      created_at: originalCreatedAt,
    })
  })

  it('같은 책으로 옮기면 no-op이고 마지막 수정 시각을 바꾸지 않는다', () => {
    const item = storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    storage.importJson(storage.exportJson())
    expect(storage.getLastModified()).toBe('')

    const result = storage.moveQuoteToBook(item.quote.id, item.book.id)
    expect(result).toEqual({
      ok: true,
      moved: false,
      sourceDeleted: false,
      targetBookId: item.book.id,
    })
    expect(storage.getLastModified()).toBe('')
  })

  it('대상 책에 공백만 다른 동일 본문이 있으면 이동을 차단한다', () => {
    const src = storage.addQuote({ title: '책A', author: '저자', text: '같은 문구', raw: '' })
    const dst = storage.addQuote({ title: '책B', author: '저자', text: '  같은 문구  ', raw: '' })

    const result = storage.moveQuoteToBook(src.quote.id, dst.book.id)
    expect(result.ok).toBe(false)
    expect(storage.listQuotesByBook(src.book.id)).toHaveLength(1)
    expect(storage.listQuotesByBook(dst.book.id)).toHaveLength(1)
  })

  it('책의 마지막 문구를 옮기면 원래 책이 자동 삭제된다', () => {
    const src = storage.addQuote({ title: '비워질 책', author: '저자', text: '유일 문구', raw: '' })
    const dst = storage.addQuote({ title: '받는 책', author: '저자', text: '기존 문구', raw: '' })

    const result = storage.moveQuoteToBook(src.quote.id, dst.book.id)
    expect(result).toEqual({
      ok: true,
      moved: true,
      sourceDeleted: true,
      targetBookId: dst.book.id,
    })
    expect(storage.getBook(src.book.id)).toBeNull()
    expect(storage.listQuotesByBook(dst.book.id).map((q) => q.text)).toEqual([
      '기존 문구',
      '유일 문구',
    ])
  })

  it('없는 문구 또는 없는 대상 책이면 실패를 반환한다', () => {
    const item = storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    expect(storage.moveQuoteToBook('no-quote', item.book.id).ok).toBe(false)
    expect(storage.moveQuoteToBook(item.quote.id, 'no-book').ok).toBe(false)
  })
})

describe('mergeBooks — 책 합치기', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('원본 문구 순서를 보존해 대상 맨 뒤에 붙이고 중복은 건너뛴 뒤 원본 책을 삭제한다', () => {
    const target = storage.addQuote({ title: '기준 책', author: '저자', text: '공통', raw: '' })
    storage.addQuote({ title: '기준 책', author: '저자', text: '기준2', raw: '' })

    const source = storage.addQuote({ title: '다른 판본', author: '저자', text: '첫번째', raw: '' })
    const dup = storage.addQuote({ title: '다른 판본', author: '저자', text: '  공통  ', raw: '' })
    const second = storage.addQuote({ title: '다른 판본', author: '저자', text: '두번째', raw: '' })

    storage.updateQuote(source.quote.id, { page: '10', note: '메모1', favorite: true })
    storage.reorderQuotes(source.book.id, [second.quote.id, dup.quote.id, source.quote.id])
    const savedCreatedAt = storage.listQuotesByBook(source.book.id).find((q) => q.id === source.quote.id).created_at

    const result = storage.mergeBooks(source.book.id, target.book.id)
    expect(result).toEqual({
      ok: true,
      moved: 2,
      skipped: 1,
      targetBookId: target.book.id,
    })

    expect(storage.getBook(source.book.id)).toBeNull()
    const merged = storage.listQuotesByBook(target.book.id)
    expect(merged.map((q) => q.text)).toEqual(['공통', '기준2', '두번째', '첫번째'])
    expect(merged.map((q) => q.position)).toEqual([0, 1, 2, 3])
    expect(merged[3]).toMatchObject({
      id: source.quote.id,
      page: '10',
      note: '메모1',
      favorite: true,
      created_at: savedCreatedAt,
    })
  })

  it('자기 자신 병합이나 없는 책 ID는 실패를 반환하고 데이터를 건드리지 않는다', () => {
    const item = storage.addQuote({ title: '책', author: '저자', text: '문구', raw: '' })
    expect(storage.mergeBooks(item.book.id, item.book.id).ok).toBe(false)
    expect(storage.mergeBooks(item.book.id, 'missing').ok).toBe(false)
    expect(storage.mergeBooks('missing', item.book.id).ok).toBe(false)
    expect(storage.listBooks()).toHaveLength(1)
    expect(storage.listQuotesByBook(item.book.id)).toHaveLength(1)
  })
})

describe('listBooks/searchQuotes 캐싱 및 filterBookQuotes', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('같은 스냅샷에서 listBooks는 정렬별 동일 참조를 반환하고 정렬 간 순서가 독립적이다', () => {
    storage.importJson(
      JSON.stringify({
        books: [
          { id: 'b-z', title: '하 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' },
          { id: 'b-a', title: '가 책', author: '저자', created_at: '2026-01-02T00:00:00.000Z' },
        ],
        quotes: [
          { id: 'q1', book_id: 'b-z', text: '최근 문구', created_at: '2026-01-10T00:00:00.000Z' },
        ],
      }),
    )

    const recent1 = storage.listBooks()
    const recent2 = storage.listBooks('recent')
    const title1 = storage.listBooks('title')
    const title2 = storage.listBooks('title')
    const created1 = storage.listBooks('created')

    expect(recent1).toBe(recent2)
    expect(title1).toBe(title2)
    expect(Object.isFrozen(recent1)).toBe(true)
    expect(recent1.map((b) => b.id)).toEqual(['b-z', 'b-a'])
    expect(title1.map((b) => b.id)).toEqual(['b-a', 'b-z'])
    expect(created1.map((b) => b.id)).toEqual(['b-a', 'b-z'])
  })

  it('데이터 변경(addQuote·updateBook·deleteQuote·syncFromStorage) 시 listBooks 캐시가 무효화된다', () => {
    const first = storage.addQuote({ title: '책1', author: '저자', text: '하나', raw: '' })
    const beforeAdd = storage.listBooks('title')

    storage.addQuote({ title: '책2', author: '저자', text: '둘', raw: '' })
    const afterAdd = storage.listBooks('title')
    expect(afterAdd).not.toBe(beforeAdd)
    expect(afterAdd).toHaveLength(2)

    storage.updateBook(first.book.id, { title: '책가', author: '저자' })
    const afterUpdate = storage.listBooks('title')
    expect(afterUpdate).not.toBe(afterAdd)
    expect(afterUpdate.map((b) => b.title)).toContain('책가')

    storage.deleteQuote(first.quote.id)
    const afterDelete = storage.listBooks('title')
    expect(afterDelete).not.toBe(afterUpdate)
    expect(afterDelete).toHaveLength(1)

    mem['book-kansyo-v1'] = JSON.stringify({
      books: [{ id: 'b-ext', title: '외부 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
      quotes: [],
    })
    storage.syncFromStorage()
    const afterSync = storage.listBooks('title')
    expect(afterSync).not.toBe(afterDelete)
    expect(afterSync.map((b) => b.id)).toEqual(['b-ext'])
  })

  it('searchQuotes는 동등한 쿼리에서 동일 참조를 반환하고 스냅샷 변경 후 무효화된다', () => {
    const { quote } = storage.addQuote({
      title: '사피엔스',
      author: '유발 하라리',
      text: 'Cognitive Revolution',
      raw: '',
    })

    const r1 = storage.searchQuotes('  Cognitive   revolution ')
    const r2 = storage.searchQuotes('cognitive revolution')
    expect(r1).toBe(r2)
    expect(r1).toHaveLength(1)

    storage.updateQuote(quote.id, { note: '수정 메모' })
    const r3 = storage.searchQuotes('cognitive revolution')
    expect(r3).not.toBe(r1)
    expect(r3[0].note).toBe('수정 메모')
  })

  it('filterBookQuotes는 본문·메모·페이지를 AND 다중 키워드로 필터링하고 빈 쿼리는 원본을 반환한다', () => {
    const quotes = [
      { id: '1', text: 'Focus on Deep Work', page: '42', note: '집중 메모' },
      { id: '2', text: 'Another quote', page: '108', note: 'Deep thought' },
      { id: '3', text: 'Quiet evening', page: '7', note: '' },
    ]

    expect(storage.filterBookQuotes(quotes, '   ')).toBe(quotes)
    expect(storage.filterBookQuotes(quotes, 'deep 42').map((q) => q.id)).toEqual(['1'])
    expect(storage.filterBookQuotes(quotes, 'deep 집중').map((q) => q.id)).toEqual(['1'])
    expect(storage.filterBookQuotes(quotes, 'DEEP').map((q) => q.id)).toEqual(['1', '2'])
    expect(storage.filterBookQuotes(quotes, 'deep 999')).toEqual([])
  })
})

describe('listQuotesByBook/listRecentQuotes/listFavoriteQuotes/listBookOptions 캐싱', () => {
  beforeEach(() => {
    for (const key of Object.keys(mem)) delete mem[key]
    storage.importJson(JSON.stringify({ books: [], quotes: [] }))
  })

  it('같은 스냅샷에서 조회 함수들이 frozen 동일 참조를 반환하고 limit별로 독립 캐싱된다', () => {
    const first = storage.addQuote({ title: '다 책', author: '저자1', text: '문구1', raw: '' })
    storage.addQuote({ title: '가 책', author: '저자2', text: '문구2', raw: '' })
    const third = storage.addQuote({ title: '나 책', author: '저자3', text: '문구3', raw: '' })
    storage.updateQuote(third.quote.id, { favorite: true })

    const byBook1 = storage.listQuotesByBook(first.book.id)
    const byBook2 = storage.listQuotesByBook(first.book.id)
    expect(byBook1).toBe(byBook2)
    expect(Object.isFrozen(byBook1)).toBe(true)

    const recent2a = storage.listRecentQuotes(2)
    const recent2b = storage.listRecentQuotes(2)
    const recent5a = storage.listRecentQuotes(5)
    expect(recent2a).toBe(recent2b)
    expect(recent2a).not.toBe(recent5a)
    expect(recent2a).toHaveLength(2)
    expect(recent5a).toHaveLength(3)
    expect(Object.isFrozen(recent2a)).toBe(true)
    expect(storage.listRecentQuotes(0)).toHaveLength(0)

    const fav1 = storage.listFavoriteQuotes()
    const fav2 = storage.listFavoriteQuotes()
    expect(fav1).toBe(fav2)
    expect(fav1).toHaveLength(1)
    expect(Object.isFrozen(fav1)).toBe(true)

    const opt1 = storage.listBookOptions()
    const opt2 = storage.listBookOptions()
    expect(opt1).toBe(opt2)
    expect(Object.isFrozen(opt1)).toBe(true)
    expect(opt1.map((b) => b.title)).toEqual(['가 책', '나 책', '다 책'])
  })

  it('addQuote·updateQuote·reorderQuotes·deleteQuote·syncFromStorage 시 캐시가 알맞게 무효화된다', () => {
    const first = storage.addQuote({ title: '책1', author: '저자', text: '하나', raw: '' })
    const second = storage.addQuote({ title: '책1', author: '저자', text: '둘', raw: '' })

    const baseByBook = storage.listQuotesByBook(first.book.id)
    const baseRecent = storage.listRecentQuotes(5)
    const baseFav = storage.listFavoriteQuotes()
    const baseOptions = storage.listBookOptions()

    // updateQuote: 문구 캐시는 무효화, listBookOptions는 books 참조가 같아 유지
    storage.updateQuote(first.quote.id, { favorite: true })
    expect(storage.listQuotesByBook(first.book.id)).not.toBe(baseByBook)
    expect(storage.listRecentQuotes(5)).not.toBe(baseRecent)
    expect(storage.listFavoriteQuotes()).not.toBe(baseFav)
    expect(storage.listFavoriteQuotes()).toHaveLength(1)
    expect(storage.listBookOptions()).toBe(baseOptions)

    // reorderQuotes: 문구 캐시는 무효화, listBookOptions는 유지
    const beforeReorder = storage.listQuotesByBook(first.book.id)
    storage.reorderQuotes(first.book.id, [second.quote.id, first.quote.id])
    const afterReorder = storage.listQuotesByBook(first.book.id)
    expect(afterReorder).not.toBe(beforeReorder)
    expect(afterReorder.map((q) => q.id)).toEqual([second.quote.id, first.quote.id])
    expect(storage.listBookOptions()).toBe(baseOptions)

    // 새 책 추가: listBookOptions 무효화
    const newBookQuote = storage.addQuote({ title: '새 책', author: '저자2', text: '셋', raw: '' })
    const afterNewBook = storage.listBookOptions()
    expect(afterNewBook).not.toBe(baseOptions)
    expect(afterNewBook).toHaveLength(2)

    // updateBook: listBookOptions 무효화
    storage.updateBook(newBookQuote.book.id, { title: '가나다 책', author: '저자2' })
    const afterRename = storage.listBookOptions()
    expect(afterRename).not.toBe(afterNewBook)
    expect(afterRename.map((b) => b.title)).toContain('가나다 책')

    // deleteQuote(마지막 문구로 책 삭제): 모두 무효화
    storage.deleteQuote(newBookQuote.quote.id)
    const afterDelete = storage.listBookOptions()
    expect(afterDelete).not.toBe(afterRename)
    expect(afterDelete).toHaveLength(1)

    // syncFromStorage: 모두 무효화
    mem['book-kansyo-v1'] = JSON.stringify({
      books: [{ id: 'b-sync', title: '동기화 책', author: '저자', created_at: '2026-01-01T00:00:00.000Z' }],
      quotes: [{ id: 'q-sync', book_id: 'b-sync', text: '외부', favorite: true, created_at: '2026-01-01T00:00:00.000Z' }],
    })
    storage.syncFromStorage()
    expect(storage.listBookOptions().map((b) => b.id)).toEqual(['b-sync'])
    expect(storage.listQuotesByBook('b-sync').map((q) => q.id)).toEqual(['q-sync'])
    expect(storage.listRecentQuotes(5).map((q) => q.id)).toEqual(['q-sync'])
    expect(storage.listFavoriteQuotes().map((q) => q.id)).toEqual(['q-sync'])
  })
})
