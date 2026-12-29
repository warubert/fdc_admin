'use client'

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { moveItem } from '../domain/order'
import { buttonClass } from './styles'

export interface SortableItem {
  readonly id: string
  /** Nome usado na alça e nos anúncios. */
  readonly label: string
  readonly content: ReactNode
}

export interface SortableListProps {
  /** Rótulo acessível da lista. */
  label: string
  items: readonly SortableItem[]
  /** Nova ordem completa; a lista não a guarda. */
  onReorder: (ids: string[]) => void
  /** Sem alças (somente leitura ou durante o envio). */
  disabled?: boolean
}

const INSTRUCTIONS =
  'Para mover, pressione espaço ou Enter na alça, use as setas e pressione espaço ou Enter para soltar. Esc cancela.'

/** Lista ordenável por mouse, toque e teclado, com anúncios em português. */
export function SortableList({ label, items, onReorder, disabled = false }: SortableListProps) {
  const contextId = useId()
  const ids = items.map((item) => item.id)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // O pequeno atraso deixa a rolagem da página continuar funcionando no toque.
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const name = (id: UniqueIdentifier) => items.find((item) => item.id === id)?.label ?? ''
  const position = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${name(active.id)} pego.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${name(active.id)} movido para a posição ${position(over.id)} de ${ids.length}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      `${name(active.id)} solto na posição ${position(over?.id ?? active.id)}.`,
    onDragCancel: () => 'Movimento cancelado.',
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || over.id === active.id) return
    onReorder(moveItem(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol aria-label={label} className="flex flex-col gap-2">
          {items.map((item) => (
            <SortableRow key={item.id} item={item} disabled={disabled} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  )
}

function SortableRow({ item, disabled }: { item: SortableItem; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id: item.id, disabled })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="relative flex items-center gap-2 rounded-md border border-line bg-white px-2 py-2"
    >
      {!disabled && (
        <button
          ref={setActivatorNodeRef}
          type="button"
          className={`${buttonClass({ variant: 'ghost', size: 'sm' })} touch-none`}
          {...attributes}
          {...listeners}
          aria-label={`Mover ${item.label}`}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 text-sm wrap-anywhere">
        {item.content}
      </div>
    </li>
  )
}
