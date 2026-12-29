export default function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null

  return (
    <nav className="row pagination" aria-label="페이지 이동">
      <button
        type="button"
        className="text-button"
        onClick={() => onPageChange((p) => Math.max(1, Math.min(p, totalPages) - 1))}
        disabled={currentPage === 1}
      >
        이전
      </button>
      <p className="hint pagination-info" aria-current="page">
        {currentPage} / {totalPages}
      </p>
      <button
        type="button"
        className="text-button"
        onClick={() => onPageChange((p) => Math.min(totalPages, Math.min(p, totalPages) + 1))}
        disabled={currentPage === totalPages}
      >
        다음
      </button>
    </nav>
  )
}
