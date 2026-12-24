import { useEffect } from 'react'
import { downloadBackup } from '../lib/backup.js'
import { isPersisted, persistSupported, requestPersist } from '../lib/persist.js'
import { getWriteError } from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

// 저장할 문구가 생기면 브라우저에 저장소 보호를 조용히 요청하고,
// 실제 쓰기 오류가 발생했을 때만 상단 경고 배너를 띄운다.
export default function StorageNotice() {
  const { quotes } = useLibrary()
  const hasData = quotes.length > 0

  useEffect(() => {
    if (!hasData || !persistSupported()) return
    isPersisted().then((granted) => {
      if (!granted) requestPersist()
    })
  }, [hasData])

  const writeError = getWriteError()
  if (!writeError) return null

  return (
    <div className="notice-stack">
      <section className="notice notice-alert">
        <p>{writeError}</p>
        <div className="row">
          <button type="button" className="primary" onClick={() => downloadBackup()}>
            지금 내보내기
          </button>
        </div>
      </section>
    </div>
  )
}
