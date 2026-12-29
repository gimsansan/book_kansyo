import { useState } from 'react'
import QuoteItem from './QuoteItem.jsx'

const PAGE_SIZE = 5

export default function QuoteList({
  quotes,
  query = '',
  showBook = false,
  compact = false,
  onMoved = null,
}) {
  const [page, setPage] = useState(1)

  if (quotes.length === 0) {
    return <p className="empty">저장된 문구가 없습니다.</p>
  }

  const totalPages = Math.ceil(quotes.length / PAGE_SIZE)
  const currentPage = Math.min(page, totalPages)
  const paged = quotes.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <>
      <div className="quote-list">
        {paged.map((quote) => (
          <QuoteItem
            key={quote.id}
            quote={quote}
            query={query}
            showBook={showBook}
            compact={compact}
            onMoved={onMoved}
          />
        ))}
      </div>
      {totalPages > 1 && (
        <div className="row pagination">
          <button
            type="button"
            className="text-button"
            onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
            disabled={currentPage === 1}
          >
            이전
          </button>
          <p className="hint" style={{ margin: '0 0.5rem', fontSize: '0.9rem' }}>
            {currentPage} / {totalPages}
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            다음
          </button>
        </div>
      )}
    </>
  )
}
