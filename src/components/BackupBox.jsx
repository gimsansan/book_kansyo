import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  downloadBackup,
  getBackupReminder,
  getBackupSizeBytes,
  getBackupState,
  getBackupVersion,
  markBackupDone,
  snoozeBackup,
  subscribeBackup,
} from '../lib/backup.js'
import { formatBytes, formatDateTime } from '../lib/format.js'
import { getSnapshot, importJson, mergeJson } from '../lib/storage.js'
import { useLibrary } from '../lib/useLibrary.js'

export default function BackupBox() {
  useLibrary()
  useSyncExternalStore(subscribeBackup, getBackupVersion, getBackupVersion)
  const fileRef = useRef(null)
  // 파일을 고른 뒤 무엇을 할지: 'merge' | 'replace'
  const mode = useRef('merge')
  const [message, setMessage] = useState('')
  const [askReplace, setAskReplace] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const lastBackup = formatDateTime(getBackupState().at)
  const reminder = getBackupReminder()
  const { books, quotes } = getSnapshot()
  const bookCount = books.length
  const quoteCount = quotes.length
  const sizeLabel = expanded ? formatBytes(getBackupSizeBytes()) : ''

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(timer)
  }, [message])

  function onExport() {
    downloadBackup()
    setMessage('내보냈습니다.')
  }

  function pickFile(next) {
    mode.current = next
    setAskReplace(false)
    fileRef.current?.click()
  }

  async function onFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const picked = mode.current
    try {
      const json = await file.text()
      if (picked === 'replace') {
        importJson(json)
        markBackupDone()
        setMessage('덮어썼습니다.')
        return
      }
      const report = mergeJson(json)
      if (report.books + report.quotes === 0) {
        setMessage('새로 들어온 것이 없습니다. 모두 이미 갖고 있습니다.')
        return
      }
      const skipped = report.skipped ? ` (${report.skipped}개는 이미 있어 건너뜀)` : ''
      setMessage(`책 ${report.books}권, 문구 ${report.quotes}개를 더했습니다.${skipped}`)
    } catch {
      setMessage('가져오기에 실패했습니다. 백업 파일이 맞는지 확인하세요.')
    }
  }

  return (
    <section className="panel backup">
      <button
        type="button"
        className="text-button backup-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span>{expanded ? '▼ 백업' : '▶ 백업'}</span>
        {reminder && <span className="backup-badge">백업 권장</span>}
        {!expanded && lastBackup && (
          <span className="hint backup-last">최근 백업: {lastBackup}</span>
        )}
      </button>

      {expanded && (
        <>
          <p className="hint">
            저장 데이터: 책 {bookCount}권 · 문구 {quoteCount}개 ({sizeLabel})
          </p>
          {lastBackup && <p className="hint">최근 백업: {lastBackup}</p>}
          {reminder && (
            <div className="notice" role="status">
              <p>
                {reminder.never
                  ? `아직 백업한 적이 없어요. 문구 ${reminder.unsaved}개를 JSON으로 보관해 두세요.`
                  : reminder.unsaved > 0
                    ? `마지막 백업 이후 새 문구 ${reminder.unsaved}개가 쌓였어요. JSON으로 백업해 두세요.`
                    : '마지막 백업 이후 수정된 내용이 있어요. JSON으로 백업해 두세요.'}
              </p>
              <div className="row">
                <button type="button" onClick={() => snoozeBackup()}>
                  3일간 숨기기
                </button>
              </div>
            </div>
          )}
          <div className="row">
            <button type="button" onClick={onExport} disabled={quoteCount === 0}>
              JSON 내보내기
            </button>
            <button type="button" className="primary" onClick={() => pickFile('merge')}>
              합치기 가져오기
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={onFile}
          />

          {askReplace ? (
            <div className="notice notice-alert">
              <p>
                지금 있는 문구 {quoteCount}개를 모두 삭제하고 백업 파일의
                내용으로 완전히 교체합니다. 이 작업은 되돌릴 수 없습니다.
              </p>
              <div className="row">
                <button
                  type="button"
                  className="primary danger-btn"
                  onClick={() => pickFile('replace')}
                >
                  모든 데이터 삭제하고 복원하기
                </button>
                <button type="button" onClick={() => setAskReplace(false)}>
                  취소
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="text-button" onClick={() => setAskReplace(true)}>
              모든 데이터 삭제하고 복원…
            </button>
          )}

          {message && <p className="status">{message}</p>}
        </>
      )}
    </section>
  )
}
