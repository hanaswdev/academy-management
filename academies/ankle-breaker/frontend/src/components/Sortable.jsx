import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LuGripVertical } from "react-icons/lu";
import { IconButton } from "../design-system";

/**
 * 세로 드래그 정렬 영역. ids 순서를 바꾸면 onReorder(새 id 배열)를 부른다.
 * 줄은 SortableItem으로 감싼다.
 */
export function SortableArea({ ids, onReorder, children }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };
  return (
    // 읽어 주는 글(숨김)은 body에 둔다 — 표(<table>) 안에서도 쓸 수 있게
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ container: document.body }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/**
 * 드래그할 수 있는 줄. render({ handle, ref, style, dragging })로 줄을 그린다.
 * handle은 손잡이 버튼(label은 읽어 주는 이름).
 */
export function SortableItem({ id, label, disabled = false, render }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  const handle = (
    <IconButton
      ref={setActivatorNodeRef}
      icon={LuGripVertical}
      label={`${label} 순서 변경`}
      size="sm"
      className="sortable-handle"
      disabled={disabled}
      {...attributes}
      {...listeners}
    />
  );
  return render({
    handle,
    ref: setNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition },
    dragging: isDragging,
  });
}
