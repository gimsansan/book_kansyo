import { memo, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Highlight from './Highlight.jsx'
import { copyText, formatQuoteForCopy } from '../lib/clipboard.js'
import { formatDateTime } from '../lib/format.js'
import {
  deleteQuote,
  getBook,
  listBookOptions,
  moveQuoteToBook,
  updateQuote,
} from '../lib/storage.js'

const AUTOSAVE_MS = 400
const SAVED_BADGE_MS = 1600

function QuoteItem({
  quote,
  query = '',
  showBook = false,
  compact = false,
  bookOptions = null,
  dragHandle = null,
  onMoved = null,
}) {
  const [draftPage, setDraftPage] = useState(null)
  const [draftNote, setDraftNote] = useState(null)
  const [editingText, setEditingText] = useState(false)
  const [draftText, setDraftText] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [saved, setSaved] = useState(false)
  const [copyState, setCopyState] = useState('idle')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [movingBook, setMovingBook] = useState(false)
  const [targetBookId, setTargetBookId] = useState('')
  const [moveError, setMoveError] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)

  const pageTimerRef = useRef(null)
  const noteTimerRef = useRef(null)
  const savedTimerRef = useRef(null)
  const copyTimerRef = useRef(null)
  const pendingRef = useRef({ id: quote.id, page: undefined, note: undefined })

  const pageValue = draftPage ?? (quote.page || '')
  const noteValue = draftNote ?? (quote.note || '')
  const favorite = quote.favorite === true
  const setHandleRef = dragHandle?.setActivatorNodeRef
  const showEditFields = !compact || expanded
  const hasMetaNote = Boolean(quote.page || quote.note)
  const showSecondaryActions = moreOpen || confirmDelete || movingBook
  const allBooks = bookOptions ?? listBookOptions()
  const hasOtherBooks =
    allBooks.length > 1 || (allBooks.length === 1 && allBooks[0].id !== quote.book_id)
  const otherBooks = movingBook
    ? allBooks.filter((book) => book.id !== quote.book_id)
    : []
  const resolvedTargetBookId = otherBooks.some((book) => book.id === targetBookId)
    ? targetBookId
    : (otherBooks[0]?.id ?? '')

  function flashSaved() {
    clearTimeout(savedTimerRef.current)
    setSaved(true)
    savedTimerRef.current = setTimeout(() => setSaved(false), SAVED_BADGE_MS)
  }

  function commitPage(nextPage) {
    clearTimeout(pageTimerRef.current)
    pageTimerRef.current = null
    pendingRef.current.page = undefined
    if (nextPage !== (quote.page || '')) {
      updateQuote(quote.id, { page: nextPage })
      flashSaved()
    }
    setDraftPage(null)
  }

  function commitNote(nextNote) {
    clearTimeout(noteTimerRef.current)
    noteTimerRef.current = null
    pendingRef.current.note = undefined
    if (nextNote !== (quote.note || '')) {
      updateQuote(quote.id, { note: nextNote })
      flashSaved()
    }
    setDraftNote(null)
  }

  function onPageChange(event) {
    const next = event.target.value
    setDraftPage(next)
    pendingRef.current.id = quote.id
    pendingRef.current.page = next
    clearTimeout(pageTimerRef.current)
    pageTimerRef.current = setTimeout(() => commitPage(next), AUTOSAVE_MS)
  }

  function onNoteChange(event) {
    const next = event.target.value
    setDraftNote(next)
    pendingRef.current.id = quote.id
    pendingRef.current.note = next
    clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => commitNote(next), AUTOSAVE_MS)
  }

  function onPageBlur() {
    if (draftPage !== null) commitPage(draftPage)
  }

  function onNoteBlur() {
    if (draftNote !== null) commitNote(draftNote)
  }

  useEffect(() => {
    const pending = pendingRef.current
    const flushPending = () => {
      clearTimeout(pageTimerRef.current)
      clearTimeout(noteTimerRef.current)
      pageTimerRef.current = null
      noteTimerRef.current = null
      const patch = {}
      if (pending.page !== undefined) {
        patch.page = pending.page
        pending.page = undefined
      }
      if (pending.note !== undefined) {
        patch.note = pending.note
        pending.note = undefined
      }
      if (Object.keys(patch).length > 0) {
        updateQuote(pending.id, patch)
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPending()
    }
    window.addEventListener('pagehide', flushPending)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', flushPending)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      clearTimeout(savedTimerRef.current)
      clearTimeout(copyTimerRef.current)
      flushPending()
    }
  }, [])

  function toggleFavorite() {
    updateQuote(quote.id, { favorite: !favorite })
  }

  async function onCopy() {
    const book = quote.book ?? getBook(quote.book_id)
    const ok = await copyText(formatQuoteForCopy(quote, book))
    clearTimeout(copyTimerRef.current)
    setCopyState(ok ? 'copied' : 'failed')
    copyTimerRef.current = setTimeout(() => setCopyState('idle'), SAVED_BADGE_MS)
  }

  function startEditText() {
    setDraftText(quote.text)
    setConfirmDelete(false)
    setMovingBook(false)
    setMoveError('')
    setMoreOpen(false)
    setEditingText(true)
  }

  function saveText(event) {
    event.preventDefault()
    const trimmed = draftText.trim()
    if (!trimmed) return
    if (trimmed !== quote.text) {
      updateQuote(quote.id, { text: trimmed })
      flashSaved()
    }
    setEditingText(false)
  }

  function cancelEditText() {
    setEditingText(false)
    setDraftText('')
  }

  function onDelete() {
    if (confirmDelete) {
      deleteQuote(quote.id)
    } else {
      setMovingBook(false)
      setMoveError('')
      setConfirmDelete(true)
    }
  }

  function toggleMoveBook() {
    if (movingBook) {
      setMovingBook(false)
      setMoveError('')
    } else {
      setTargetBookId(allBooks.find((book) => book.id !== quote.book_id)?.id ?? '')
      setMoveError('')
      setConfirmDelete(false)
      setMovingBook(true)
    }
  }

  function onMoveSubmit(event) {
    event.preventDefault()
    if (draftPage !== null) commitPage(draftPage)
    if (draftNote !== null) commitNote(draftNote)
    if (!resolvedTargetBookId) return
    const result = moveQuoteToBook(quote.id, resolvedTargetBookId)
    if (!result.ok) {
      setMoveError(result.error)
      return
    }
    setMovingBook(false)
    setMoveError('')
    if (onMoved) onMoved(result)
  }

  return (
    <article className="quote">
      {editingText ? (
        <form className="quote-text-form" onSubmit={saveText}>
          <textarea
            rows={4}
            value={draftText}
            aria-label="문구 본문 수정"
            onChange={(event) => setDraftText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') cancelEditText()
            }}
          />
          <div className="row">
            <button type="submit" className="primary" disabled={!draftText.trim()}>
              문구 저장
            </button>
            <button type="button" onClick={cancelEditText}>
              취소
            </button>
          </div>
        </form>
      ) : (
        <p className="quote-text">
          <Highlight text={quote.text} query={query} />
        </p>
      )}

      <div className="quote-meta">
        <time>{formatDateTime(quote.created_at)}</time>
        {showBook && quote.book && (
          <Link to={`/book/${quote.book.id}`}>
            <Highlight text={quote.book.title} query={query} />
            {quote.book.author && (
              <>
                {' · '}
                <Highlight text={quote.book.author} query={query} />
              </>
            )}
          </Link>
        )}
        {saved && (
          <span className="saved-badge" role="status" aria-live="polite">
            저장됨
          </span>
        )}
        {copyState !== 'idle' && (
          <span className="sr-only" role="status" aria-live="polite">
            {copyState === 'copied' ? '문구를 복사했습니다.' : '복사에 실패했습니다.'}
          </span>
        )}
      </div>

      {showEditFields ? (
        <div className="quote-edit">
          <label>
            페이지
            <input
              value={pageValue}
              placeholder="다시 볼 페이지"
              onChange={onPageChange}
              onBlur={onPageBlur}
            />
          </label>
          <label>
            메모
            <textarea
              rows={2}
              value={noteValue}
              placeholder="내 생각"
              onChange={onNoteChange}
              onBlur={onNoteBlur}
            />
          </label>
        </div>
      ) : (
        hasMetaNote && (
          <button
            type="button"
            className="quote-summary"
            onClick={() => setExpanded(true)}
          >
            {quote.page && <span className="quote-page-tag">p. {quote.page}</span>}
            {quote.note && (
              <span className="quote-note-preview">
                <Highlight text={quote.note} query={query} />
              </span>
            )}
          </button>
        )
      )}

      {query && quote.note && showEditFields && (
        <p className="note-hit">
          메모: <Highlight text={quote.note} query={query} />
        </p>
      )}

      <div className="quote-tools">
        <div className="quote-tools-primary">
          <div className="quote-tools-left">
            {dragHandle && (
              <button
                ref={setHandleRef}
                type="button"
                className="drag-handle"
                aria-label="끌어서 이동"
                {...dragHandle.attributes}
                {...dragHandle.listeners}
              >
                ⋮⋮
              </button>
            )}
            <button
              type="button"
              className="text-button star-button"
              aria-pressed={favorite}
              onClick={toggleFavorite}
              aria-label={favorite ? '즐겨찾기 해제' : '즐겨찾기'}
            >
              {favorite ? '★' : '☆'}
            </button>
            <button
              type="button"
              className={
                copyState === 'copied'
                  ? 'text-button copy-button is-copied'
                  : 'text-button copy-button'
              }
              onClick={onCopy}
            >
              {copyState === 'copied'
                ? '복사됨'
                : copyState === 'failed'
                  ? '복사 실패'
                  : '복사'}
            </button>
            {compact && (
              <button
                type="button"
                className="text-button"
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? '접기' : hasMetaNote ? '메모 수정' : '페이지·메모'}
              </button>
            )}
          </div>
          <button
            type="button"
            className={
              showSecondaryActions
                ? 'text-button quote-more-toggle is-open'
                : 'text-button quote-more-toggle'
            }
            aria-expanded={showSecondaryActions}
            aria-label={showSecondaryActions ? '더보기 닫기' : '문구 더보기 메뉴'}
            onClick={() => {
              if (showSecondaryActions) {
                setMoreOpen(false)
                setConfirmDelete(false)
                setMovingBook(false)
                setMoveError('')
              } else {
                setMoreOpen(true)
              }
            }}
          >
            ⋯
          </button>
        </div>
        <div
          className={
            showSecondaryActions
              ? 'quote-tools-secondary is-open'
              : 'quote-tools-secondary'
          }
        >
          <div className="quote-tools-secondary-left">
            {!editingText && (
              <button type="button" className="text-button" onClick={startEditText}>
                문구 수정
              </button>
            )}
            {hasOtherBooks && (
              <button type="button" className="text-button" onClick={toggleMoveBook}>
                {movingBook ? '옮기기 닫기' : '책 옮기기'}
              </button>
            )}
          </div>
          <div className="quote-tools-right">
            {confirmDelete ? (
              <>
                <button type="button" className="text-button delete-confirm" onClick={onDelete}>
                  확인
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setConfirmDelete(false)}
                >
                  취소
                </button>
              </>
            ) : (
              <button type="button" className="text-button" onClick={onDelete}>
                삭제
              </button>
            )}
          </div>
        </div>
      </div>

      {movingBook && otherBooks.length > 0 && (
        <form className="quote-move-box" onSubmit={onMoveSubmit}>
          <label className="field">
            <span>옮길 책</span>
            <select
              aria-label="옮길 책 선택"
              value={resolvedTargetBookId}
              onChange={(event) => {
                setTargetBookId(event.target.value)
                setMoveError('')
              }}
            >
              {otherBooks.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title}
                  {book.author ? ` · ${book.author}` : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="row">
            <button type="submit" className="primary">
              옮기기
            </button>
            <button
              type="button"
              onClick={() => {
                setMovingBook(false)
                setMoveError('')
              }}
            >
              취소
            </button>
          </div>
          {moveError && <p className="status">{moveError}</p>}
        </form>
      )}
    </article>
  )
}

export default memo(QuoteItem)
