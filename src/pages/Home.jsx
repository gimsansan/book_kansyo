import { useState } from 'react'
import { Link } from 'react-router-dom'
import BackupBox from '../components/BackupBox.jsx'
import BookList from '../components/BookList.jsx'
import PasteBox from '../components/PasteBox.jsx'
import QuoteList from '../components/QuoteList.jsx'
import { getDailyIndex } from '../lib/format.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import {
  getSnapshot,
  listBooks,
  listFavoriteQuotes,
  listRecentQuotes,
} from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

const BOOK_SORTS = [
  { key: 'recent', label: '최근 활동순' },
  { key: 'title', label: '가나다순' },
  { key: 'created', label: '추가순' },
]

export default function Home() {
  useLibrary()
  useDocumentTitle('')
  const [bookSort, setBookSort] = useState('recent')
  const [heroOffset, setHeroOffset] = useState(0)
  const books = listBooks(bookSort)
  const recent = listRecentQuotes(5)
  const { quotes } = getSnapshot()
  const favorites = listFavoriteQuotes()
  const heroPool = favorites.length > 0 ? favorites : recent
  const dailyStart = getDailyIndex(heroPool.length)
  const safeHeroIndex =
    heroPool.length > 0 ? (dailyStart + heroOffset) % heroPool.length : 0
  const heroQuote = heroPool[safeHeroIndex] ?? null

  return (
    <div className="stack">
      {/* 히어로 배너 */}
      {heroQuote && (
        <section
          className="hero-banner"
          aria-label={favorites.length > 0 ? '즐겨찾기 문구' : '최근 문구'}
        >
          <div className="hero-top">
            <div className="hero-label">
              {favorites.length > 0 ? '★ 즐겨찾기 문구' : '최근 문구'}
            </div>
            {heroPool.length > 1 && (
              <button
                type="button"
                className="hero-next-btn"
                onClick={() => setHeroOffset((offset) => offset + 1)}
              >
                다른 문구 ({safeHeroIndex + 1}/{heroPool.length})
              </button>
            )}
          </div>
          {heroQuote.book ? (
            <Link to={`/book/${heroQuote.book.id}`} className="hero-link">
              <blockquote className="hero-quote">"{heroQuote.text}"</blockquote>
              <div className="hero-book">
                <span className="hero-dot" />
                <span>
                  {heroQuote.book.title}
                  {heroQuote.book.author ? ` · ${heroQuote.book.author}` : ''}
                </span>
                <span className="hero-arrow" aria-hidden="true">
                  →
                </span>
              </div>
            </Link>
          ) : (
            <blockquote className="hero-quote">"{heroQuote.text}"</blockquote>
          )}
        </section>
      )}

      {/* 통계 바 */}
      {books.length > 0 && (
        <div className="stats-bar">
          <a href="#books-section" className="stat-item">
            <span className="stat-num">{books.length}</span>
            <span className="stat-label">권의 책</span>
          </a>
          <Link to="/search" className="stat-item">
            <span className="stat-num">{quotes.length}</span>
            <span className="stat-label">개의 문구</span>
          </Link>
          <Link to="/favorites" className="stat-item">
            <span className="stat-num">{favorites.length}</span>
            <span className="stat-label">즐겨찾기</span>
          </Link>
        </div>
      )}

      <PasteBox />

      <section>
        <h2>최근 문구</h2>
        <QuoteList quotes={recent} showBook compact />
        {recent.length > 0 && <div className="ornament">✦ ✦ ✦</div>}
      </section>

      <section id="books-section">
        <div className="section-head">
          <h2>책</h2>
          {books.length > 1 && (
            <div className="sort-group" role="group" aria-label="책 정렬 기준">
              {BOOK_SORTS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={
                    bookSort === option.key ? 'sort-btn active' : 'sort-btn'
                  }
                  aria-pressed={bookSort === option.key}
                  onClick={() => setBookSort(option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <BookList key={bookSort} books={books} />
      </section>

      <BackupBox />
    </div>
  )
}
