function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export default function Highlight({ text, query }) {
  const source = text || ''
  const needles = String(query ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!needles.length) return source

  const unique = [...new Set(needles.map((item) => item.toLowerCase()))].sort(
    (a, b) => b.length - a.length,
  )
  const pattern = new RegExp(`(${unique.map(escapeRegExp).join('|')})`, 'ig')
  const parts = source.split(pattern)

  return parts.map((part, index) =>
    unique.includes(part.toLowerCase()) ? (
      <mark key={index}>{part}</mark>
    ) : (
      <span key={index}>{part}</span>
    ),
  )
}
