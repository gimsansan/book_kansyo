import { useId, useRef } from 'react'

export default function SearchBar({ value, onChange }) {
  const inputId = useId()
  const inputRef = useRef(null)

  return (
    <div className="field search-bar">
      <label htmlFor={inputId}>검색</label>
      <div className="search-input-wrap">
        <input
          id={inputId}
          ref={inputRef}
          type="search"
          value={value}
          placeholder="문구, 메모, 책 제목, 저자"
          onChange={(event) => onChange(event.target.value)}
        />
        {value && (
          <button
            type="button"
            className="search-clear"
            aria-label="검색어 지우기"
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
          >
            ×
          </button>
        )}
      </div>
    </div>
  )
}
