// Board with a column per status and drag and drop. A card may only go where task.access allows.

"use client";

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { BOARD_COLUMN_MAX, type Task, type TaskBoard, type TaskStatusKey } from "@workly/shared";
import { ListChecks } from "lucide-react";
import Link from "next/link";
import { type ReactNode, type SyntheticEvent, useState } from "react";

import { PriorityLabel, StatusDot } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { useMoveTask } from "@/hooks/use-tasks";
import { isClosedTask, TASK_STATUS_META } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

import { BlockedMark } from "./blocked-mark";
import { TaskActionsMenu } from "./task-actions";

function TaskCard({ task, menu }: { task: Task; menu?: ReactNode }) {
  return (
    <article className="space-y-2.5 rounded-lg border bg-card p-3 shadow-xs">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <span className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{task.key}</span> · {task.project.name}
        </span>
        {menu}
      </div>
      <Link
        href={`/tasks/${task.id}`}
        draggable={false}
        className="block rounded text-sm leading-snug font-medium break-words hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {task.title}
      </Link>
      <div className="flex items-center justify-between gap-2">
        <PriorityLabel priority={task.priority} />
        <DueDate date={task.dueDate} isCompleted={isClosedTask(task.status)} />
      </div>
      <div className="flex min-h-6 items-center justify-between gap-2 text-xs text-muted-foreground">
        {/* The first picture is the person responsible, so helpers alone still read as unassigned. */}
        <AvatarStack users={task.assignee ? [task.assignee, ...task.collaborators] : []} />
        <span className="flex items-center gap-3">
          <BlockedMark task={task} />
          {task.subtaskCount > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums" title="Subtasks completed">
              <ListChecks aria-hidden className="size-3.5" />
              <span className="sr-only">Subtasks completed: </span>
              {task.completedSubtaskCount}/{task.subtaskCount}
            </span>
          )}
        </span>
      </div>
    </article>
  );
}

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

function DraggableCard({ task, onMove }: { task: Task; onMove: (status: TaskStatusKey) => void }) {
  const canMove = task.access.statuses.length > 0;
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id, disabled: !canMove });

  return (
    <div ref={setNodeRef} {...listeners} className={cn("touch-manipulation", canMove && "cursor-grab", isDragging && "opacity-40")}>
      <TaskCard
        task={task}
        menu={
          // React passes events from the menu and its dialogs up to the card, where they would start a drag.
          <div onMouseDown={stopPropagation} onTouchStart={stopPropagation}>
            <TaskActionsMenu task={task} onMove={onMove} />
          </div>
        }
      />
    </div>
  );
}

interface BoardColumnProps {
  status: TaskStatusKey;
  total: number;
  /** While a card is dragged: whether it may be dropped here. */
  canDrop: boolean | undefined;
  children: ReactNode;
}

function BoardColumn({ status, total, canDrop, children }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: canDrop === false });
  const { label, color } = TASK_STATUS_META[status];

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label}, ${total} ${total === 1 ? "task" : "tasks"}`}
      className={cn(
        "flex w-72 shrink-0 snap-start flex-col rounded-xl bg-muted p-2 transition",
        canDrop === false && "opacity-45",
        isOver && canDrop && "ring-2 ring-primary",
      )}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1 pb-2.5 text-sm">
        <StatusDot color={color} />
        <h2 className="font-medium">{label}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2">{children}</div>
    </section>
  );
}

interface KanbanBoardProps {
  board: TaskBoard;
  /** Cards that each column may show now. */
  limit: number;
  onShowMore: () => void;
}

export function KanbanBoard({ board, limit, onShowMore }: KanbanBoardProps) {
  const moveTask = useMoveTask();
  const [draggedId, setDraggedId] = useState<string>();
  const findTask = (id: unknown) => board.flatMap((column) => column.tasks).find((task) => task.id === id);
  const draggedTask = findTask(draggedId);

  // Without dragging, the card's menu moves it, so the keyboard needs no sensor here.
  const sensors = useSensors(
    // Moving a few pixels starts a drag, so a plain click still opens the task.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press starts a drag, so a swipe still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(undefined);
    const task = findTask(active.id);
    const status = task?.access.statuses.find((candidate) => candidate === over?.id);
    if (task && status) moveTask.mutate({ id: task.id, status });
  };

  return (
    <DndContext
      id="task-board"
      sensors={sensors}
      onDragStart={({ active }: DragStartEvent) => setDraggedId(String(active.id))}
      onDragCancel={() => setDraggedId(undefined)}
      onDragEnd={handleDragEnd}
    >
      {/* `relative` keeps the cards' visually hidden labels inside the scroll area. */}
      <div className="relative -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:scroll-px-6 sm:px-6">
        {board.map(({ status, total, tasks }) => (
          <BoardColumn
            key={status}
            status={status}
            total={total}
            canDrop={draggedTask && (draggedTask.status === status || draggedTask.access.statuses.includes(status))}
          >
            {tasks.map((task) => (
              <DraggableCard key={task.id} task={task} onMove={(next) => moveTask.mutate({ id: task.id, status: next })} />
            ))}
            {tasks.length === 0 && <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">No tasks</p>}
            {total > tasks.length &&
              (limit < BOARD_COLUMN_MAX ? (
                <Button variant="ghost" size="sm" onClick={onShowMore}>Show more ({total - tasks.length})</Button>
              ) : (
                <p className="py-2 text-center text-xs text-muted-foreground">Use the filters to find {total - tasks.length} more.</p>
              ))}
          </BoardColumn>
        ))}
      </div>
      <DragOverlay>{draggedTask && <TaskCard task={draggedTask} />}</DragOverlay>
    </DndContext>
  );
}
