import { useState } from 'react'
import BackupBox from '../components/BackupBox.jsx'
import BookList from '../components/BookList.jsx'
import PasteBox from '../components/PasteBox.jsx'
import QuoteList from '../components/QuoteList.jsx'
import { listBooks, listRecentQuotes } from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

const BOOK_SORTS = [
  { key: 'recent', label: '최근 활동순' },
  { key: 'title', label: '가나다순' },
  { key: 'created', label: '추가순' },
]

export default function Home() {
  useLibrary()
  const [bookSort, setBookSort] = useState('recent')
  const books = listBooks(bookSort)
  const recent = listRecentQuotes(5)

  return (
    <div className="stack">
      <PasteBox />
      <section>
        <h2>최근 문구</h2>
        <QuoteList quotes={recent} showBook compact />
      </section>
      <section>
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
        <BookList books={books} />
      </section>
      <BackupBox />
    </div>
  )
}
