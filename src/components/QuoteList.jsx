import { useState } from 'react'
import Pagination from './Pagination.jsx'
import QuoteItem from './QuoteItem.jsx'
import { listBookOptions } from '../lib/storage.js'

const PAGE_SIZE = 5

export default function QuoteList({
  quotes,
  query = '',
  showBook = false,
  compact = false,
  onMoved = null,
}) {
  const [page, setPage] = useState(1)
  const bookOptions = listBookOptions()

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
            bookOptions={bookOptions}
            onMoved={onMoved}
          />
        ))}
      </div>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </>
  )
}
