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
