import { useSearchParams } from 'react-router-dom'
import QuoteList from '../components/QuoteList.jsx'
import SearchBar from '../components/SearchBar.jsx'
import { searchQuotes } from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

export default function Search() {
  useLibrary()
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const results = searchQuotes(query)

  function onChange(next) {
    if (next) setSearchParams({ q: next }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  return (
    <div className="stack">
      <SearchBar value={query} onChange={onChange} />
      {query.trim() ? (
        <>
          <p className="hint">{results.length}개</p>
          {results.length === 0 ? (
            <div className="empty-search">
              <p className="empty">"{query}"에 대한 결과가 없습니다.</p>
              <button type="button" className="text-button" onClick={() => onChange('')}>
                검색어 지우기
              </button>
            </div>
          ) : (
            <QuoteList key={query.trim()} quotes={results} query={query.trim()} showBook />
          )}
        </>
      ) : (
        <p className="empty">검색어를 입력하세요.</p>
      )}
    </div>
  )
}
