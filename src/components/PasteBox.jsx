import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { resolvePasteDraft } from '../lib/parseShare.js'
import { addQuote } from '../lib/storage.js'

export default function PasteBox({
  initialRaw = '',
  initialDraft = null,
  label,
  onAdded = null,
  collapseRawOnParse = false,
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [raw, setRaw] = useState(initialRaw)
  const [draft, setDraft] = useState(() => resolvePasteDraft(initialRaw, initialDraft))
  const [rawExpanded, setRawExpanded] = useState(() => {
    if (!collapseRawOnParse) return true
    const parsed = resolvePasteDraft(initialRaw, initialDraft)
    return !(parsed?.ok && !parsed.fromBook)
  })
  const [message, setMessage] = useState('')
  const [duplicateBook, setDuplicateBook] = useState(null)

  useEffect(() => {
    if (!message) return
    const delay = duplicateBook ? 6000 : 3000
    const timer = setTimeout(() => {
      setMessage('')
      setDuplicateBook(null)
    }, delay)
    return () => clearTimeout(timer)
  }, [message, duplicateBook])

  function onChange(value) {
    setRaw(value)
    setMessage('')
    setDuplicateBook(null)
    setDraft(resolvePasteDraft(value, initialDraft))
  }

  function onSave() {
    if (!draft || !draft.text.trim()) {
      setMessage('본문이 비어 있습니다.')
      setDuplicateBook(null)
      return
    }
    if (!draft.title.trim()) {
      setMessage('제목을 입력하세요.')
      setDuplicateBook(null)
      return
    }
    if (!draft.author.trim()) {
      setMessage('저자를 입력하세요.')
      setDuplicateBook(null)
      return
    }
    const result = addQuote({
      title: draft.title,
      author: draft.author,
      text: draft.text,
      raw,
    })
    if (result.duplicate) {
      setMessage('이미 저장한 문구입니다.')
      setDuplicateBook(result.book ?? null)
      return
    }
    setRaw('')
    setDraft(resolvePasteDraft('', initialDraft))
    setDuplicateBook(null)
    setMessage('저장했습니다.')
    if (onAdded) onAdded(result)
    if (!initialDraft) navigate(`/book/${result.book.id}`)
  }

  return (
    <section className="panel">
      {rawExpanded && (
        <label className="field">
          <span>{label ?? '책에서 공유한 문구'}</span>
          <textarea
            value={raw}
            rows={4}
            placeholder="공유 텍스트를 붙여넣으세요."
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
      )}

      {draft && (
        <div className="preview">
          <p className="hint">
            {draft.fromBook
              ? draft.ok
                ? '이 책의 제목과 저자가 채워져 있습니다. 본문을 입력해 저장하세요.'
                : '제목과 저자를 확인한 뒤 저장하세요.'
              : draft.ok
                ? '책과 저자를 찾았습니다. 맞으면 저장하세요.'
                : '형식을 못 찾았습니다. 제목과 저자를 입력해야 저장할 수 있습니다.'}
          </p>
          <label className="field">
            <span>제목</span>
            <input
              value={draft.title}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label className="field">
            <span>저자</span>
            <input
              value={draft.author}
              onChange={(event) =>
                setDraft({ ...draft, author: event.target.value })
              }
            />
          </label>
          <label className="field">
            <span>본문</span>
            <textarea
              rows={5}
              value={draft.text}
              onChange={(event) =>
                setDraft({ ...draft, text: event.target.value })
              }
            />
          </label>
          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={onSave}
              disabled={!draft.title.trim() || !draft.author.trim()}
            >
              저장
            </button>
            {!rawExpanded && (
              <button
                type="button"
                className="text-button"
                onClick={() => setRawExpanded(true)}
              >
                원본 텍스트 보기
              </button>
            )}
            {collapseRawOnParse && rawExpanded && draft.ok && !draft.fromBook && (
              <button
                type="button"
                className="text-button"
                onClick={() => setRawExpanded(false)}
              >
                원본 텍스트 숨기기
              </button>
            )}
          </div>
        </div>
      )}

      {message && (
        <div className="status" role="status">
          <span>{message}</span>
          {duplicateBook && pathname !== `/book/${duplicateBook.id}` && (
            <Link to={`/book/${duplicateBook.id}`} className="status-link">
              "{duplicateBook.title}" 보러가기 →
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
