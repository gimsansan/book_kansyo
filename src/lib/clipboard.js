export function formatQuoteForCopy(quote, book = null) {
  const body = String(quote?.text ?? '').trim()
  const title = String(book?.title ?? '').trim()
  const author = String(book?.author ?? '').trim()
  if (title && author) return `"${body}" — ${title}, ${author}`
  if (title) return `"${body}" — ${title}`
  return `"${body}"`
}

function fallbackCopyText(text) {
  if (typeof document === 'undefined' || !document.body) return false
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.setAttribute('aria-hidden', 'true')
  area.style.position = 'fixed'
  area.style.top = '-9999px'
  area.style.left = '-9999px'
  area.style.opacity = '0'
  document.body.appendChild(area)
  try {
    area.focus()
    area.select()
    return typeof document.execCommand === 'function' && document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(area)
  }
}

export async function copyText(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 클립보드 권한이 막혀 있으면 execCommand 폴백을 시도한다.
    }
  }
  return fallbackCopyText(text)
}
