import { useId, useRef } from 'react'

export default function SearchBar({
  value,
  onChange,
  label = '검색',
  ariaLabel,
  placeholder = '문구, 메모, 책 제목, 저자',
  clearLabel = '검색어 지우기',
  className = '',
}) {
  const inputId = useId()
  const inputRef = useRef(null)
  const wrapperClass = className ? `field search-bar ${className}` : 'field search-bar'

  return (
    <div className={wrapperClass}>
      {label && <label htmlFor={inputId}>{label}</label>}
      <div className="search-input-wrap">
        <input
          id={inputId}
          ref={inputRef}
          type="search"
          value={value}
          aria-label={label ? undefined : ariaLabel || '검색'}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        {value && (
          <button
            type="button"
            className="search-clear"
            aria-label={clearLabel}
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
