const CITE = /^<(.+?)>\s*,\s*(.+?)\s*-\s*밀리의 서재$/
const URL_LINE = /^https?:\/\/\S+$/i

export function parseShare(raw) {
  const cleaned = String(raw ?? '').replace(/\r\n/g, '\n').trim()
  if (!cleaned) {
    return { title: '', author: '', text: '', ok: false }
  }

  const lines = cleaned.split('\n')

  // 끝부분에 붙은 빈 줄이나 공유 URL 줄(안드로이드 share_target의 url 등)은 건너뛰고 서지 정보 줄을 찾는다.
  let citeIndex = lines.length - 1
  while (citeIndex > 0) {
    const line = lines[citeIndex].trim()
    if (line === '' || URL_LINE.test(line)) {
      citeIndex -= 1
      continue
    }
    break
  }

  const match = lines[citeIndex].trim().match(CITE)

  if (!match) {
    return { title: '', author: '', text: cleaned, ok: false }
  }

  return {
    title: match[1].trim(),
    author: match[2].trim(),
    text: lines.slice(0, citeIndex).join('\n').trim(),
    ok: true,
  }
}

export function resolvePasteDraft(raw, initialDraft = null) {
  const cleaned = String(raw ?? '').trim()
  if (!cleaned) {
    if (!initialDraft) return null
    const title = initialDraft.title ?? ''
    const author = initialDraft.author ?? ''
    return {
      ...initialDraft,
      title,
      author,
      text: '',
      ok: Boolean(title.trim() && author.trim()),
      fromBook: true,
    }
  }

  const parsed = parseShare(raw)
  if (parsed.ok) return parsed

  if (initialDraft) {
    const title = initialDraft.title ?? ''
    const author = initialDraft.author ?? ''
    return {
      ...parsed,
      title,
      author,
      ok: Boolean(title.trim() && author.trim()),
      fromBook: true,
    }
  }

  return parsed
}
