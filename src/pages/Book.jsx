import { useCallback, useDeferredValue, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import PasteBox from '../components/PasteBox.jsx'
import QuoteList from '../components/QuoteList.jsx'
import SearchBar from '../components/SearchBar.jsx'
import SortableQuotes from '../components/SortableQuotes.jsx'
import {
  deleteBook,
  filterBookQuotes,
  getBook,
  listBooks,
  listQuotesByBook,
  mergeBooks,
  updateBook,
} from '../lib/storage.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { useLibrary } from '../lib/useLibrary.js'

const BOOK_FILTER_THRESHOLD = 10
const INITIAL_VISIBLE_QUOTES = 20
const VISIBLE_STEP = 20

function BookDetail({ book, quotes, initialMessage = '' }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(book.title)
  const [author, setAuthor] = useState(book.author)
  const [message, setMessage] = useState(initialMessage)
  const [mergeCandidate, setMergeCandidate] = useState(null)
  const [merging, setMerging] = useState(false)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [confirmDeleteBook, setConfirmDeleteBook] = useState(false)
  const [addingQuote, setAddingQuote] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_QUOTES)

  const deferredFilter = useDeferredValue(filterQuery)
  const trimmedFilter = filterQuery.trim()
  const trimmedDeferredFilter = deferredFilter.trim()
  const isFilterStale = trimmedFilter !== trimmedDeferredFilter
  const filteredQuotes =
    trimmedFilter && trimmedDeferredFilter
      ? filterBookQuotes(quotes, trimmedDeferredFilter)
      : quotes

  const otherBooks = listBooks('title').filter((item) => item.id !== book.id)
  const resolvedMergeTargetId = otherBooks.some((item) => item.id === mergeTargetId)
    ? mergeTargetId
    : (otherBooks[0]?.id ?? '')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3000)
    return () => clearTimeout(timer)
  }, [message])

  function startEdit() {
    setTitle(book.title)
    setAuthor(book.author)
    setMessage('')
    setMergeCandidate(null)
    setMerging(false)
    setConfirmDeleteBook(false)
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
    setMergeCandidate(null)
    setMessage('')
  }

  function executeMerge(targetId) {
    const result = mergeBooks(book.id, targetId)
    if (!result.ok) {
      setMessage(result.error)
      return
    }
    const notice =
      result.skipped > 0
        ? `문구 ${result.moved}개를 합쳤습니다. (중복 ${result.skipped}개 건너뜀)`
        : `문구 ${result.moved}개를 합쳤습니다.`
    navigate(`/book/${result.targetBookId}`, { replace: true, state: { notice } })
  }

  function onSaveBook(event) {
    event.preventDefault()
    const result = updateBook(book.id, { title, author })
    if (result.ok) {
      setEditing(false)
      setMergeCandidate(null)
      setMessage('저장했습니다.')
    } else {
      setMessage(result.error)
      setMergeCandidate(result.duplicateBook ?? null)
    }
  }

  function onMergeSubmit(event) {
    event.preventDefault()
    if (!resolvedMergeTargetId) return
    executeMerge(resolvedMergeTargetId)
  }

  const onQuoteMoved = useCallback(
    (result) => {
      if (result.sourceDeleted) {
        navigate(`/book/${result.targetBookId}`, {
          replace: true,
          state: { notice: '문구를 옮겼습니다. 비어 있던 원래 책은 삭제되었습니다.' },
        })
      } else {
        setMessage('문구를 옮겼습니다.')
      }
    },
    [navigate],
  )

  function toggleDeleteBook() {
    setConfirmDeleteBook((prev) => !prev)
    setMerging(false)
    setMergeCandidate(null)
  }

  function executeDeleteBook() {
    deleteBook(book.id)
    navigate('/', { replace: true })
  }

  const deleteConfirmPanel = confirmDeleteBook && (
    <div className="notice notice-alert" role="alert">
      <p>
        <strong>{book.title}</strong>과(와) 포함된 문구 {quotes.length}개를 모두
        삭제합니다. 이 작업은 되돌릴 수 없습니다.
      </p>
      <div className="row">
        <button
          type="button"
          className="primary danger-btn"
          onClick={executeDeleteBook}
        >
          책과 문구 모두 삭제
        </button>
        <button type="button" onClick={() => setConfirmDeleteBook(false)}>
          취소
        </button>
      </div>
    </div>
  )

  return (
    <div className="stack">
      <Link className="back" to="/">
        홈
      </Link>
      {editing ? (
        <form className="panel book-head" onSubmit={onSaveBook}>
          <label className="field">
            <span>제목</span>
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setMergeCandidate(null)
                setMessage('')
              }}
            />
          </label>
          <label className="field">
            <span>저자</span>
            <input
              value={author}
              onChange={(event) => {
                setAuthor(event.target.value)
                setMergeCandidate(null)
                setMessage('')
              }}
            />
          </label>
          <div className="book-actions">
            <div className="row">
              <button type="submit" className="primary" disabled={!title.trim() || !author.trim()}>
                책 정보 저장
              </button>
              <button type="button" onClick={cancelEdit}>
                취소
              </button>
            </div>
            <button
              type="button"
              className="text-button delete-book-btn"
              onClick={toggleDeleteBook}
            >
              책 삭제
            </button>
          </div>
          {message && <p className="status">{message}</p>}
          {deleteConfirmPanel}
          {mergeCandidate && (
            <div className="merge-confirm">
              <p>
                이미 같은 책(<strong>{mergeCandidate.title}</strong>
                {mergeCandidate.author ? ` · ${mergeCandidate.author}` : ''})이 있어요.
                이 책의 문구 {quotes.length}개를 기존 책으로 합칠까요?
                중복 문구는 건너뛰고 현재 책은 삭제됩니다.
              </p>
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  onClick={() => executeMerge(mergeCandidate.id)}
                >
                  기존 책으로 합치기
                </button>
                <button type="button" onClick={() => setMergeCandidate(null)}>
                  취소
                </button>
              </div>
            </div>
          )}
        </form>
      ) : (
        <section className="panel book-head-summary">
          <div className="book-head-info">
            <h2 className="book-title">{book.title}</h2>
            <p className="book-author">{book.author || '저자 없음'}</p>
          </div>
          <div className="book-actions">
            <div className="row">
              <button type="button" onClick={startEdit}>
                책 정보 수정
              </button>
              {otherBooks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (merging) {
                      setMerging(false)
                    } else {
                      setMergeTargetId(otherBooks[0]?.id ?? '')
                      setConfirmDeleteBook(false)
                      setMerging(true)
                    }
                  }}
                >
                  {merging ? '합치기 닫기' : '다른 책과 합치기'}
                </button>
              )}
            </div>
            <button
              type="button"
              className="text-button delete-book-btn"
              onClick={toggleDeleteBook}
            >
              책 삭제
            </button>
          </div>
          {message && <p className="status">{message}</p>}
          {deleteConfirmPanel}
          {merging && otherBooks.length > 0 && (
            <form className="merge-confirm" onSubmit={onMergeSubmit}>
              <label className="field">
                <span>합칠 대상 책</span>
                <select
                  aria-label="합칠 대상 책 선택"
                  value={resolvedMergeTargetId}
                  onChange={(event) => setMergeTargetId(event.target.value)}
                >
                  {otherBooks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                      {item.author ? ` · ${item.author}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                선택한 책으로 이 책의 문구 {quotes.length}개를 옮기고 현재 책은 삭제됩니다.
                중복 문구는 건너뜁니다.
              </p>
              <div className="row">
                <button type="submit" className="primary">
                  이 책으로 합치기
                </button>
                <button type="button" onClick={() => setMerging(false)}>
                  취소
                </button>
              </div>
            </form>
          )}
        </section>
      )}
      <div className="book-add-wrap">
        <button
          type="button"
          className={addingQuote ? 'book-add-toggle' : 'primary book-add-toggle'}
          aria-expanded={addingQuote}
          onClick={() => setAddingQuote((prev) => !prev)}
        >
          {addingQuote ? '문구 추가 닫기' : '+ 이 책에 문구 추가'}
        </button>
        {addingQuote && (
          <PasteBox
            key={`${book.id}:${book.title}:${book.author}`}
            label="이 책에 문구 추가"
            initialDraft={{ title: book.title, author: book.author, text: '', ok: true }}
            onAdded={(result) => {
              if (result.book.id !== book.id) {
                navigate(`/book/${result.book.id}`, {
                  state: { notice: `"${result.book.title}" 책에 문구를 저장했습니다.` },
                })
                return
              }
              setAddingQuote(false)
              setMessage('문구를 추가했습니다.')
              setFilterQuery('')
              setVisibleCount(Infinity)
            }}
          />
        )}
      </div>
      <h2>문구 {quotes.length}개</h2>
      {(quotes.length >= BOOK_FILTER_THRESHOLD || filterQuery) && (
        <SearchBar
          value={filterQuery}
          onChange={setFilterQuery}
          label=""
          ariaLabel="이 책의 문구 검색"
          placeholder="이 책 안에서 문구·메모·페이지 찾기"
          clearLabel="필터 지우기"
          className="book-filter"
        />
      )}
      {trimmedFilter ? (
        !trimmedDeferredFilter ? (
          <p className="hint" role="status">
            검색 중…
          </p>
        ) : (
          <div className={isFilterStale ? 'search-results is-stale' : 'search-results'}>
            <p className="hint">
              검색 결과 {filteredQuotes.length} / {quotes.length}개 · 필터 중에는 순서 변경을 잠시 멈춥니다.
            </p>
            {filteredQuotes.length === 0 ? (
              <div className="empty-search">
                <p className="empty">"{trimmedDeferredFilter}"에 대한 문구가 없습니다.</p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setFilterQuery('')}
                >
                  필터 지우기
                </button>
              </div>
            ) : (
              <QuoteList
                key={trimmedDeferredFilter}
                quotes={filteredQuotes}
                query={trimmedDeferredFilter}
                onMoved={onQuoteMoved}
              />
            )}
          </div>
        )
      ) : (
        <>
          {quotes.length > 1 && (
            <p className="hint">손잡이를 끌어 이 책 안에서 순서를 바꿉니다.</p>
          )}
          <SortableQuotes
            bookId={book.id}
            quotes={quotes}
            visibleCount={visibleCount}
            step={VISIBLE_STEP}
            onShowMore={() => setVisibleCount((n) => n + VISIBLE_STEP)}
            onShowAll={() => setVisibleCount(Infinity)}
            onMoved={onQuoteMoved}
          />
        </>
      )}
    </div>
  )
}

export default function Book() {
  useLibrary()
  const { id } = useParams()
  const location = useLocation()
  const book = getBook(id)
  const quotes = listQuotesByBook(id)
  useDocumentTitle(book ? book.title : '책을 찾지 못했습니다')

  if (!book) {
    return (
      <div className="stack">
        <p className="empty">책을 찾지 못했습니다.</p>
        <Link to="/">홈으로</Link>
      </div>
    )
  }

  return (
    <BookDetail
      key={book.id}
      book={book}
      quotes={quotes}
      initialMessage={location.state?.notice || ''}
    />
  )
}
