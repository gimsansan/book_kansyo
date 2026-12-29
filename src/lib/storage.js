const KEY = 'book-kansyo-v1'
const MODIFIED_KEY = 'book-kansyo-modified-v1'
const BACKUP_KEY = 'book-kansyo-backup-v1'

const listeners = new Set()
let snapshot = read()
let lastModifiedAt = readModified()
let writeError = ''

const EMPTY_LIST = Object.freeze([])
let booksCacheSnapshot = null
let booksCacheBase = null
let booksCacheBySort = new Map()
let bookOptionsBooksRef = null
let bookOptionsCache = EMPTY_LIST
let queryCacheSnapshot = null
let bookByIdCache = null
let quotesByBookCache = new Map()
let sortedRecentCache = null
let recentByLimitCache = new Map()
let favoritesCache = null
let searchCacheSnapshot = null
let searchCacheQuery = ''
let searchCacheResult = EMPTY_LIST

function ensureQueryCache() {
  if (snapshot !== queryCacheSnapshot) {
    queryCacheSnapshot = snapshot
    bookByIdCache = null
    quotesByBookCache = new Map()
    sortedRecentCache = null
    recentByLimitCache = new Map()
    favoritesCache = null
  }
}

function getBookByIdMap() {
  ensureQueryCache()
  if (!bookByIdCache) {
    bookByIdCache = new Map(snapshot.books.map((book) => [book.id, book]))
  }
  return bookByIdCache
}

export function listBookOptions() {
  if (snapshot.books === bookOptionsBooksRef) {
    return bookOptionsCache
  }
  bookOptionsBooksRef = snapshot.books
  if (snapshot.books.length === 0) {
    bookOptionsCache = EMPTY_LIST
  } else {
    const items = [...snapshot.books].sort((a, b) =>
      a.title.localeCompare(b.title, 'ko'),
    )
    bookOptionsCache = Object.freeze(items)
  }
  return bookOptionsCache
}

function normalizeBook(book, fallbackNow) {
  if (!book || typeof book !== 'object' || !book.id) return null
  const title = String(book.title ?? '').trim()
  if (!title) return null
  return {
    id: String(book.id),
    title,
    author: String(book.author ?? '').trim(),
    created_at:
      typeof book.created_at === 'string' && book.created_at
        ? book.created_at
        : fallbackNow,
  }
}

function normalizeQuote(quote, fallbackNow) {
  if (!quote || typeof quote !== 'object' || !quote.id || !quote.book_id) return null
  return {
    id: String(quote.id),
    book_id: String(quote.book_id),
    text: String(quote.text ?? ''),
    page: String(quote.page ?? ''),
    note: String(quote.note ?? ''),
    raw: String(quote.raw ?? ''),
    favorite: quote.favorite === true,
    ...(Number.isFinite(quote.position) ? { position: quote.position } : {}),
    created_at:
      typeof quote.created_at === 'string' && quote.created_at
        ? quote.created_at
        : fallbackNow,
  }
}

function normalizeLibrary(data) {
  const fallbackNow = new Date().toISOString()
  const books = Array.isArray(data?.books)
    ? data.books.map((book) => normalizeBook(book, fallbackNow)).filter(Boolean)
    : []
  const validBookIds = new Set(books.map((book) => book.id))
  const quotes = Array.isArray(data?.quotes)
    ? data.quotes
        .map((quote) => normalizeQuote(quote, fallbackNow))
        .filter((quote) => quote && validBookIds.has(quote.book_id))
    : []
  return { books, quotes }
}

function read() {
  try {
    if (typeof localStorage === 'undefined') return { books: [], quotes: [] }
    const raw = localStorage.getItem(KEY)
    if (!raw) return { books: [], quotes: [] }
    return normalizeLibrary(JSON.parse(raw))
  } catch {
    return { books: [], quotes: [] }
  }
}

function readModified() {
  try {
    if (typeof localStorage === 'undefined') return ''
    return localStorage.getItem(MODIFIED_KEY) || ''
  } catch {
    return ''
  }
}

function writeModified(iso) {
  lastModifiedAt = iso
  if (typeof localStorage === 'undefined') return
  try {
    if (iso) localStorage.setItem(MODIFIED_KEY, iso)
    else localStorage.removeItem(MODIFIED_KEY)
  } catch {
    // 저장소가 막혀 있으면 메모리 상태만 유지한다
  }
}

// 사파리 비공개 모드나 저장 공간 부족이면 setItem이 던진다.
// 화면은 그대로 돌아가야 하므로, 실패했다는 사실만 남기고 넘어간다.
function emit(next, { markModified = true } = {}) {
  snapshot = next
  if (markModified) {
    writeModified(new Date().toISOString())
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      writeError = ''
    } catch {
      writeError = '브라우저 저장소에 쓰지 못했습니다. 지금 JSON으로 내보내 두세요.'
    }
  }
  listeners.forEach((listener) => listener())
}

// 다른 탭에서 localStorage가 바뀌면 메모리 스냅샷을 다시 맞춰 덮어쓰기 사고를 막는다.
export function syncFromStorage() {
  snapshot = read()
  lastModifiedAt = readModified()
  writeError = ''
  listeners.forEach((listener) => listener())
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === null ||
      event.key === KEY ||
      event.key === MODIFIED_KEY ||
      event.key === BACKUP_KEY
    ) {
      syncFromStorage()
    }
  })
}

export function getLastModified() {
  return lastModifiedAt
}

export function getWriteError() {
  return writeError
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getSnapshot() {
  return snapshot
}

function uid() {
  return crypto.randomUUID()
}

export function listBooks(sort = 'recent') {
  const sortKey = sort === 'title' || sort === 'created' ? sort : 'recent'
  if (snapshot !== booksCacheSnapshot) {
    booksCacheSnapshot = snapshot
    booksCacheBase = null
    booksCacheBySort = new Map()
  }
  if (booksCacheBySort.has(sortKey)) {
    return booksCacheBySort.get(sortKey)
  }

  if (!booksCacheBase) {
    const { books, quotes } = snapshot
    const counts = new Map()
    const latest = new Map()

    for (const quote of quotes) {
      counts.set(quote.book_id, (counts.get(quote.book_id) ?? 0) + 1)
      const prev = latest.get(quote.book_id) || ''
      const next = quote.created_at || ''
      if (next > prev) latest.set(quote.book_id, next)
    }

    booksCacheBase = books.map((book) => {
      const latestQuoteAt = latest.get(book.id) || ''
      const bookAt = book.created_at || ''
      const lastActivityAt = latestQuoteAt > bookAt ? latestQuoteAt : bookAt
      return {
        ...book,
        quoteCount: counts.get(book.id) ?? 0,
        lastActivityAt,
      }
    })
  }

  const items = [...booksCacheBase]
  if (sortKey === 'title') {
    items.sort((a, b) => a.title.localeCompare(b.title, 'ko'))
  } else if (sortKey === 'created') {
    items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  } else {
    items.sort((a, b) => {
      const diff = (b.lastActivityAt || '').localeCompare(a.lastActivityAt || '')
      if (diff !== 0) return diff
      return (b.created_at || '').localeCompare(a.created_at || '')
    })
  }

  const frozen = Object.freeze(items)
  booksCacheBySort.set(sortKey, frozen)
  return frozen
}

export function getBook(id) {
  return getBookByIdMap().get(id) ?? null
}

function hasPosition(quote) {
  return Number.isFinite(quote.position)
}

export function orderedQuotes(quotes) {
  return [...quotes].sort((a, b) => {
    const aPos = hasPosition(a)
    const bPos = hasPosition(b)
    if (aPos && bPos && a.position !== b.position) return a.position - b.position
    if (aPos !== bPos) return aPos ? -1 : 1
    return (a.created_at || '').localeCompare(b.created_at || '')
  })
}

export function listQuotesByBook(bookId) {
  ensureQueryCache()
  if (quotesByBookCache.has(bookId)) {
    return quotesByBookCache.get(bookId)
  }
  const filtered = snapshot.quotes.filter((quote) => quote.book_id === bookId)
  const result = filtered.length === 0 ? EMPTY_LIST : Object.freeze(orderedQuotes(filtered))
  quotesByBookCache.set(bookId, result)
  return result
}

export function listRecentQuotes(limit = 5) {
  ensureQueryCache()
  const safeLimit =
    limit === Infinity ? Infinity : Math.max(0, Math.floor(Number(limit) || 0))
  if (safeLimit === 0) return EMPTY_LIST
  if (recentByLimitCache.has(safeLimit)) {
    return recentByLimitCache.get(safeLimit)
  }
  if (!sortedRecentCache) {
    const bookById = getBookByIdMap()
    sortedRecentCache = [...snapshot.quotes]
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      .map((quote) => ({
        ...quote,
        book: bookById.get(quote.book_id) ?? null,
      }))
  }
  const result =
    sortedRecentCache.length === 0
      ? EMPTY_LIST
      : Object.freeze(sortedRecentCache.slice(0, safeLimit))
  recentByLimitCache.set(safeLimit, result)
  return result
}

export function listFavoriteQuotes() {
  ensureQueryCache()
  if (favoritesCache) return favoritesCache
  const bookById = getBookByIdMap()
  const items = snapshot.quotes
    .filter((quote) => quote.favorite === true)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .map((quote) => ({
      ...quote,
      book: bookById.get(quote.book_id) ?? null,
    }))
  favoritesCache = items.length === 0 ? EMPTY_LIST : Object.freeze(items)
  return favoritesCache
}

export function addQuote({ title, author, text, raw }) {
  const data = {
    books: snapshot.books.map((book) => ({ ...book })),
    quotes: snapshot.quotes.map((quote) => ({ ...quote })),
  }
  const nextTitle = title.trim()
  const nextAuthor = author.trim()
  if (!nextTitle) throw new Error('제목이 필요합니다.')
  if (!nextAuthor) throw new Error('저자가 필요합니다.')
  const body = text.trim()
  let book = data.books.find(
    (item) => item.title === nextTitle && item.author === nextAuthor,
  )
  const now = new Date().toISOString()

  if (!book) {
    book = {
      id: uid(),
      title: nextTitle,
      author: nextAuthor,
      created_at: now,
    }
    data.books.push(book)
  }

  const duplicate = data.quotes.find(
    (quote) => quote.book_id === book.id && quote.text.trim() === body,
  )
  if (duplicate) return { book, quote: duplicate, duplicate: true }

  const siblings = orderedQuotes(
    data.quotes.filter((quote) => quote.book_id === book.id),
  )
  const rank = new Map(siblings.map((quote, index) => [quote.id, index]))
  data.quotes = data.quotes.map((quote) =>
    rank.has(quote.id) ? { ...quote, position: rank.get(quote.id) } : quote,
  )

  const quote = {
    id: uid(),
    book_id: book.id,
    text: body,
    page: '',
    note: '',
    raw: raw ?? '',
    favorite: false,
    position: siblings.length,
    created_at: now,
  }
  data.quotes.push(quote)
  emit(data)
  return { book, quote, duplicate: false }
}

export function reorderQuotes(bookId, orderedIds) {
  const rank = new Map(orderedIds.map((id, index) => [id, index]))
  const quotes = snapshot.quotes.map((quote) => {
    if (quote.book_id !== bookId || !rank.has(quote.id)) return quote
    return { ...quote, position: rank.get(quote.id) }
  })
  emit({ books: snapshot.books, quotes })
}

export function updateQuote(id, patch) {
  let changed = false
  const quotes = snapshot.quotes.map((quote) => {
    if (quote.id !== id) return quote
    const next = { ...quote }
    if (patch.page !== undefined && patch.page !== quote.page) {
      next.page = patch.page
      changed = true
    }
    if (patch.note !== undefined && patch.note !== quote.note) {
      next.note = patch.note
      changed = true
    }
    if (patch.text !== undefined) {
      const trimmed = String(patch.text).trim()
      if (trimmed && trimmed !== quote.text) {
        next.text = trimmed
        changed = true
      }
    }
    if (patch.favorite !== undefined && patch.favorite !== Boolean(quote.favorite)) {
      next.favorite = Boolean(patch.favorite)
      changed = true
    }
    return next
  })
  if (changed) emit({ books: snapshot.books, quotes })
}

export function deleteQuote(id) {
  const deleted = snapshot.quotes.find((quote) => quote.id === id)
  if (!deleted) return
  const quotes = snapshot.quotes.filter((quote) => quote.id !== id)
  const books = snapshot.books.filter(
    (book) =>
      book.id !== deleted.book_id ||
      quotes.some((quote) => quote.book_id === book.id),
  )
  emit({ books, quotes })
}

export function deleteBook(id) {
  const hasBook = snapshot.books.some((book) => book.id === id)
  const hasQuotes = snapshot.quotes.some((quote) => quote.book_id === id)
  if (!hasBook && !hasQuotes) return
  const books = snapshot.books.filter((book) => book.id !== id)
  const quotes = snapshot.quotes.filter((quote) => quote.book_id !== id)
  emit({ books, quotes })
}

// 병합하지 않는다: 같은 제목·저자의 다른 책이 있으면 저장을 막는다
export function updateBook(id, { title, author }) {
  const nextTitle = title.trim()
  const nextAuthor = author.trim()
  if (!nextTitle) return { ok: false, error: '제목을 입력하세요.' }
  if (!nextAuthor) return { ok: false, error: '저자를 입력하세요.' }
  const other = snapshot.books.find(
    (book) =>
      book.id !== id && book.title === nextTitle && book.author === nextAuthor,
  )
  if (other) {
    return {
      ok: false,
      error: '같은 제목·저자의 책이 이미 있어요.',
      duplicateBook: other,
    }
  }

  const books = snapshot.books.map((book) =>
    book.id === id ? { ...book, title: nextTitle, author: nextAuthor } : book,
  )
  emit({ books, quotes: snapshot.quotes })
  return { ok: true }
}

export function moveQuoteToBook(quoteId, targetBookId) {
  const quote = snapshot.quotes.find((item) => item.id === quoteId)
  if (!quote) return { ok: false, error: '문구를 찾을 수 없어요.' }

  const targetBook = snapshot.books.find((item) => item.id === targetBookId)
  if (!targetBook) return { ok: false, error: '대상 책을 찾을 수 없어요.' }

  if (quote.book_id === targetBookId) {
    return { ok: true, moved: false, sourceDeleted: false, targetBookId }
  }

  const body = quote.text.trim()
  const duplicate = snapshot.quotes.find(
    (item) => item.book_id === targetBookId && item.text.trim() === body,
  )
  if (duplicate) {
    return { ok: false, error: '대상 책에 같은 문구가 이미 있어요.' }
  }

  const sourceBookId = quote.book_id
  const targetSiblings = orderedQuotes(
    snapshot.quotes.filter((item) => item.book_id === targetBookId),
  )
  const targetRank = new Map(targetSiblings.map((item, index) => [item.id, index]))

  const quotes = snapshot.quotes.map((item) => {
    if (item.id === quoteId) {
      return {
        ...item,
        book_id: targetBookId,
        position: targetSiblings.length,
      }
    }
    if (targetRank.has(item.id)) {
      return { ...item, position: targetRank.get(item.id) }
    }
    return item
  })

  const sourceHasRemaining = quotes.some((item) => item.book_id === sourceBookId)
  const books = sourceHasRemaining
    ? snapshot.books
    : snapshot.books.filter((book) => book.id !== sourceBookId)

  emit({ books, quotes })
  return {
    ok: true,
    moved: true,
    sourceDeleted: !sourceHasRemaining,
    targetBookId,
  }
}

export function mergeBooks(sourceBookId, targetBookId) {
  if (!sourceBookId || !targetBookId || sourceBookId === targetBookId) {
    return { ok: false, error: '같은 책끼리는 합칠 수 없어요.' }
  }

  const source = snapshot.books.find((book) => book.id === sourceBookId)
  const target = snapshot.books.find((book) => book.id === targetBookId)
  if (!source || !target) {
    return { ok: false, error: '합칠 책을 찾을 수 없어요.' }
  }

  const targetQuotes = orderedQuotes(
    snapshot.quotes.filter((item) => item.book_id === targetBookId),
  ).map((item, index) => ({ ...item, position: index }))

  const seenText = new Set(targetQuotes.map((item) => item.text.trim()))
  const sourceQuotes = orderedQuotes(
    snapshot.quotes.filter((item) => item.book_id === sourceBookId),
  )

  let nextPosition = targetQuotes.length
  let moved = 0
  let skipped = 0
  const movedQuotes = []

  for (const item of sourceQuotes) {
    const key = item.text.trim()
    if (seenText.has(key)) {
      skipped += 1
      continue
    }
    seenText.add(key)
    movedQuotes.push({
      ...item,
      book_id: targetBookId,
      position: nextPosition,
    })
    nextPosition += 1
    moved += 1
  }

  const otherQuotes = snapshot.quotes.filter(
    (item) => item.book_id !== sourceBookId && item.book_id !== targetBookId,
  )
  const books = snapshot.books.filter((book) => book.id !== sourceBookId)
  const quotes = [...otherQuotes, ...targetQuotes, ...movedQuotes]

  emit({ books, quotes })
  return { ok: true, moved, skipped, targetBookId }
}

export function searchQuotes(query) {
  const needles = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!needles.length) return EMPTY_LIST
  const cacheKey = needles.join(' ')
  if (snapshot === searchCacheSnapshot && cacheKey === searchCacheQuery) {
    return searchCacheResult
  }

  const { quotes } = snapshot
  const bookById = getBookByIdMap()
  const hits = []
  for (const quote of quotes) {
    const book = bookById.get(quote.book_id) ?? null
    const haystack = [
      quote.text,
      quote.note || '',
      book?.title || '',
      book?.author || '',
    ]
      .join(' ')
      .toLowerCase()
    if (needles.every((needle) => haystack.includes(needle))) {
      hits.push({ ...quote, book })
    }
  }
  const frozen = Object.freeze(
    hits.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')),
  )
  searchCacheSnapshot = snapshot
  searchCacheQuery = cacheKey
  searchCacheResult = frozen
  return frozen
}

export function filterBookQuotes(quotes, query) {
  const needles = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!needles.length) return quotes
  return quotes.filter((quote) => {
    const haystack = [quote.text, quote.note || '', quote.page || '']
      .join(' ')
      .toLowerCase()
    return needles.every((needle) => haystack.includes(needle))
  })
}

export function exportJson() {
  return JSON.stringify(snapshot, null, 2)
}

function parseBackup(json) {
  const data = JSON.parse(json)
  if (!data || !Array.isArray(data.books) || !Array.isArray(data.quotes)) {
    throw new Error('백업 형식이 아닙니다.')
  }
  return data
}

// 통째로 갈아끼운다. 백업 복원용.
export function importJson(json) {
  const data = normalizeLibrary(parseBackup(json))
  writeModified('')
  emit(data, { markModified: false })
}

function bookKey(title, author) {
  return `${String(title ?? '').trim()}\n${String(author ?? '').trim()}`
}

function textKey(bookId, text) {
  return `${bookId}\n${String(text ?? '').trim()}`
}

// 가져온 데이터를 지금 데이터에 얹는다. 있는 것은 건드리지 않는다.
//
// 기기마다 id를 따로 만들기 때문에(crypto.randomUUID), 같은 책이라도
// 양쪽 id가 다르다. 그래서 id가 같거나 제목·저자가 같으면 같은 책으로 본다.
// 문구는 id가 겹치거나 같은 책에 같은 본문이 이미 있으면 건너뛴다.
// 겹칠 때는 언제나 이 기기의 것을 남긴다.
export function mergeJson(json) {
  const data = parseBackup(json)
  const books = snapshot.books.map((book) => ({ ...book }))
  const quotes = snapshot.quotes.map((quote) => ({ ...quote }))

  const byId = new Map(books.map((book) => [book.id, book]))
  const byName = new Map(books.map((book) => [bookKey(book.title, book.author), book]))
  const quoteIds = new Set(quotes.map((quote) => quote.id))
  const seenText = new Set(quotes.map((quote) => textKey(quote.book_id, quote.text)))

  // 책마다 새 문구를 붙일 자리
  const nextPosition = new Map()
  for (const quote of quotes) {
    const used = Number.isFinite(quote.position) ? quote.position + 1 : 0
    nextPosition.set(quote.book_id, Math.max(nextPosition.get(quote.book_id) ?? 0, used))
  }

  const report = { books: 0, quotes: 0, skipped: 0 }
  const resolved = new Map()

  for (const incoming of data.books) {
    if (!incoming?.id) continue
    const title = String(incoming.title ?? '').trim()
    if (!title) continue
    const author = String(incoming.author ?? '').trim()
    const mine = byId.get(incoming.id) ?? byName.get(bookKey(title, author))
    if (mine) {
      resolved.set(incoming.id, mine)
      continue
    }
    const book = {
      id: incoming.id,
      title,
      author,
      created_at: incoming.created_at ?? new Date().toISOString(),
    }
    books.push(book)
    byId.set(book.id, book)
    byName.set(bookKey(title, author), book)
    resolved.set(incoming.id, book)
    report.books += 1
  }

  for (const incoming of orderedQuotes(data.quotes)) {
    const book = resolved.get(incoming?.book_id)
    const body = String(incoming?.text ?? '').trim()
    if (!book || !body || !incoming.id) {
      report.skipped += 1
      continue
    }
    if (quoteIds.has(incoming.id) || seenText.has(textKey(book.id, body))) {
      report.skipped += 1
      continue
    }
    const position = nextPosition.get(book.id) ?? 0
    nextPosition.set(book.id, position + 1)
    quotes.push({
      id: String(incoming.id),
      book_id: book.id,
      text: body,
      page: String(incoming.page ?? ''),
      note: String(incoming.note ?? ''),
      raw: String(incoming.raw ?? ''),
      favorite: incoming.favorite === true,
      position,
      created_at:
        typeof incoming.created_at === 'string' && incoming.created_at
          ? incoming.created_at
          : new Date().toISOString(),
    })
    quoteIds.add(String(incoming.id))
    seenText.add(textKey(book.id, body))
    report.quotes += 1
  }

  emit({ books, quotes }, { markModified: report.books + report.quotes > 0 })
  return report
}
