import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PasteBox from '../components/PasteBox.jsx'
import SortableQuotes from '../components/SortableQuotes.jsx'
import {
  deleteBook,
  getBook,
  listQuotesByBook,
  updateBook,
} from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

function BookDetail({ book, quotes }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(book.title)
  const [author, setAuthor] = useState(book.author)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3000)
    return () => clearTimeout(timer)
  }, [message])

  function startEdit() {
    setTitle(book.title)
    setAuthor(book.author)
    setMessage('')
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
    setMessage('')
  }

  function onSaveBook(event) {
    event.preventDefault()
    const result = updateBook(book.id, { title, author })
    if (result.ok) {
      setEditing(false)
      setMessage('저장했습니다.')
    } else {
      setMessage(result.error)
    }
  }

  function onDeleteBook() {
    if (window.confirm('이 책과 포함된 문구를 모두 삭제할까요?')) {
      deleteBook(book.id)
      navigate('/', { replace: true })
    }
  }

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
                setMessage('')
              }}
            />
          </label>
          <div className="book-actions">
            <div className="row">
              <button type="submit" className="primary" disabled={!title.trim()}>
                책 정보 저장
              </button>
              <button type="button" onClick={cancelEdit}>
                취소
              </button>
            </div>
            <button
              type="button"
              className="text-button delete-book-btn"
              onClick={onDeleteBook}
            >
              책 삭제
            </button>
          </div>
          {message && <p className="status">{message}</p>}
        </form>
      ) : (
        <section className="panel book-head-summary">
          <div className="book-head-info">
            <h2 className="book-title">{book.title}</h2>
            <p className="book-author">{book.author || '저자 없음'}</p>
          </div>
          <div className="book-actions">
            <button type="button" onClick={startEdit}>
              책 정보 수정
            </button>
            <button
              type="button"
              className="text-button delete-book-btn"
              onClick={onDeleteBook}
            >
              책 삭제
            </button>
          </div>
          {message && <p className="status">{message}</p>}
        </section>
      )}
      <PasteBox
        label="이 책에 문구 추가"
        initialDraft={{ title: book.title, author: book.author, text: '', ok: true }}
      />
      <h2>문구 {quotes.length}개</h2>
      {quotes.length > 1 && (
        <p className="hint">손잡이를 끌어 이 책 안에서 순서를 바꿉니다.</p>
      )}
      <SortableQuotes bookId={book.id} quotes={quotes} />
    </div>
  )
}

export default function Book() {
  useLibrary()
  const { id } = useParams()
  const book = getBook(id)
  const quotes = listQuotesByBook(id)

  if (!book) {
    return (
      <div className="stack">
        <p className="empty">책을 찾지 못했습니다.</p>
        <Link to="/">홈으로</Link>
      </div>
    )
  }

  return <BookDetail key={book.id} book={book} quotes={quotes} />
}
