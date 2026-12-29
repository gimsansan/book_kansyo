const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: '2-digit',
  month: 'short',
  day: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: '2-digit',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function toValidDate(value) {
  if (value == null || value === '') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value) {
  const date = toValidDate(value)
  return date ? dateFormatter.format(date) : ''
}

export function formatDateTime(value) {
  const date = toValidDate(value)
  return date ? dateTimeFormatter.format(date) : ''
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function getDailyIndex(length, date = new Date()) {
  if (!Number.isInteger(length) || length <= 0) return 0
  const validDate = toValidDate(date) ?? new Date()
  const dayNumber = Math.floor(
    Date.UTC(validDate.getFullYear(), validDate.getMonth(), validDate.getDate()) /
      86_400_000,
  )
  return ((dayNumber % length) + length) % length
}
