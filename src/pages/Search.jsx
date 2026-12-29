import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import QuoteList from '../components/QuoteList.jsx'
import SearchBar from '../components/SearchBar.jsx'
import { searchQuotes } from '../lib/storage.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { useLibrary } from '../lib/useLibrary.js'

export default function Search() {
  useLibrary()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery)

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setQuery(urlQuery)
  }

  const deferredQuery = useDeferredValue(query)
  const trimmedInput = query.trim()
  useDocumentTitle(trimmedInput ? `"${trimmedInput}" 검색` : '검색')
  const trimmedDeferred = deferredQuery.trim()
  const results =
    trimmedInput && trimmedDeferred ? searchQuotes(trimmedDeferred) : []
  const isStale = trimmedInput !== trimmedDeferred

  function onChange(next) {
    setQuery(next)
    if (next) setSearchParams({ q: next }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  return (
    <div className="stack">
      <SearchBar value={query} onChange={onChange} />
      {!trimmedInput ? (
        <p className="empty">검색어를 입력하세요.</p>
      ) : !trimmedDeferred ? (
        <p className="hint" role="status">
          검색 중…
        </p>
      ) : (
        <div className={isStale ? 'search-results is-stale' : 'search-results'}>
          <p className="hint">{results.length}개</p>
          {results.length === 0 ? (
            <div className="empty-search">
              <p className="empty">"{trimmedDeferred}"에 대한 결과가 없습니다.</p>
              <button type="button" className="text-button" onClick={() => onChange('')}>
                검색어 지우기
              </button>
            </div>
          ) : (
            <QuoteList
              key={trimmedDeferred}
              quotes={results}
              query={trimmedDeferred}
              showBook
              compact
            />
          )}
        </div>
      )}
    </div>
  )
}
