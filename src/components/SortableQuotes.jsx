import { memo, useMemo } from 'react'
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import QuoteItem from './QuoteItem.jsx'
import { listBookOptions, reorderQuotes } from '../lib/storage.js'

const SortableQuote = memo(function SortableQuote({ quote, bookOptions, onMoved }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: quote.id })

  const dragHandle = useMemo(
    () => ({ attributes, listeners, setActivatorNodeRef }),
    [attributes, listeners, setActivatorNodeRef],
  )

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : 1,
      }}
    >
      <QuoteItem
        quote={quote}
        bookOptions={bookOptions}
        dragHandle={dragHandle}
        onMoved={onMoved}
      />
    </div>
  )
})

// 같은 책 안에서 드래그 순서만 바꾼다 (책 옮기기는 카드 내 선택 UI로 처리)
export default function SortableQuotes({
  bookId,
  quotes,
  visibleCount = quotes.length,
  onShowMore = null,
  onShowAll = null,
  step = 20,
  onMoved = null,
}) {
  const bookOptions = listBookOptions()

  // 마우스와 손가락을 따로 둔다.
  // 마우스는 6px만 움직이면 바로 시작하고,
  // 손가락은 0.2초 눌러야 시작한다. 그 사이에 8px 넘게 움직이면
  // 드래그를 포기하고 페이지 스크롤로 넘긴다.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  function onDragEnd(event) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = quotes.map((quote) => quote.id)
    const from = ids.indexOf(active.id)
    const to = ids.indexOf(over.id)
    if (from < 0 || to < 0) return
    reorderQuotes(bookId, arrayMove(ids, from, to))
  }

  if (quotes.length === 0) {
    return <p className="empty">저장된 문구가 없습니다.</p>
  }

  const visibleQuotes = quotes.slice(0, visibleCount)
  const remaining = quotes.length - visibleQuotes.length

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
      >
        <SortableContext
          items={visibleQuotes.map((quote) => quote.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="quote-list">
            {visibleQuotes.map((quote) => (
              <SortableQuote
                key={quote.id}
                quote={quote}
                bookOptions={bookOptions}
                onMoved={onMoved}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {remaining > 0 && (
        <div className="row pagination">
          {onShowMore && (
            <button type="button" onClick={onShowMore}>
              더보기 (+{Math.min(step, remaining)})
            </button>
          )}
          {onShowAll && (
            <button type="button" className="text-button" onClick={onShowAll}>
              모두 보기 ({quotes.length}개)
            </button>
          )}
        </div>
      )}
    </>
  )
}
