import { useEffect } from 'react'

const APP_TITLE = '북칸쇼'

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — ${APP_TITLE}` : APP_TITLE
    return () => {
      document.title = APP_TITLE
    }
  }, [title])
}
