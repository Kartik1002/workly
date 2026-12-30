"use client";

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Ellipsis, ListChecks, MessageSquare, Paperclip } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import { PriorityLabel, StatusDot } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMoveTask } from "@/hooks/use-tasks";
import { TASK_STATUS_META, TASK_STATUS_OPTIONS } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { type Task, TASK_STATUSES, type TaskStatus } from "@/types/task";

function CardCount({ icon: Icon, label, children }: { icon: typeof ListChecks; label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums" title={label}>
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}

function TaskCard({ task, menu }: { task: Task; menu?: ReactNode }) {
  return (
    <article className="space-y-2.5 rounded-lg border bg-card p-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{task.key}</span> · {task.project.name}
        </span>
        {menu}
      </div>
      <Link
        href={`/tasks/${task.id}`}
        draggable={false}
        className="block rounded text-sm leading-snug font-medium hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {task.title}
      </Link>
      <div className="flex items-center justify-between gap-2">
        <PriorityLabel priority={task.priority} />
        <DueDate date={task.dueDate} isCompleted={task.status === "COMPLETED"} />
      </div>
      <div className="flex min-h-6 items-center justify-between gap-2 text-xs text-muted-foreground">
        <AvatarStack users={task.assignees} />
        <div className="flex items-center gap-2.5">
          {task.subtaskCount > 0 && (
            <CardCount icon={ListChecks} label="Subtasks completed">
              {task.completedSubtaskCount}/{task.subtaskCount}
            </CardCount>
          )}
          {task.commentCount > 0 && <CardCount icon={MessageSquare} label="Comments">{task.commentCount}</CardCount>}
          {task.attachmentCount > 0 && <CardCount icon={Paperclip} label="Attachments">{task.attachmentCount}</CardCount>}
        </div>
      </div>
    </article>
  );
}

function DraggableCard({ task, onMove }: { task: Task; onMove: (status: TaskStatus) => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });

  return (
    <div ref={setNodeRef} {...listeners} className={cn("cursor-grab touch-manipulation", isDragging && "opacity-40")}>
      <TaskCard
        task={task}
        menu={
          // The menu moves cards without dragging, for keyboard, screen reader and touch users.
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-xs" aria-label={`Move ${task.key}`} />}
              onMouseDown={(event) => event.stopPropagation()}
              onTouchStart={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Ellipsis aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Move to</DropdownMenuLabel>
                {TASK_STATUS_OPTIONS.filter((option) => option.value !== task.status).map((option) => (
                  <DropdownMenuItem key={option.value} onClick={() => onMove(option.value)}>
                    <StatusDot color={TASK_STATUS_META[option.value].color} />
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </div>
  );
}

function BoardColumn({ status, count, children }: { status: TaskStatus; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const { label, color } = TASK_STATUS_META[status];

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label}, ${count} tasks`}
      className={cn(
        "flex w-72 shrink-0 snap-start flex-col rounded-xl bg-muted p-2 transition-shadow",
        isOver && "ring-2 ring-primary",
      )}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1 pb-2.5 text-sm">
        <StatusDot color={color} />
        <h2 className="font-medium">{label}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2">{children}</div>
    </section>
  );
}

export function KanbanBoard({ tasks }: { tasks: Task[] }) {
  const moveTask = useMoveTask();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const draggedTask = tasks.find((task) => task.id === draggedId);

  const sensors = useSensors(
    // Moving a few pixels starts a drag, so a plain click still opens the task.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press starts a drag, so a swipe still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const move = (task: Task, status: TaskStatus) => {
    if (task.status !== status) moveTask.mutate({ id: task.id, status });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    const task = tasks.find((candidate) => candidate.id === active.id);
    const status = TASK_STATUSES.find((candidate) => candidate === over?.id);
    if (task && status) move(task, status);
  };

  return (
    <DndContext
      id="task-board"
      sensors={sensors}
      onDragStart={({ active }: DragStartEvent) => setDraggedId(String(active.id))}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={handleDragEnd}
    >
      {/* `relative` keeps the cards' visually hidden labels inside the scroll area. */}
      <div className="relative -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:scroll-px-6 sm:px-6">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks.filter((task) => task.status === status);
          return (
            <BoardColumn key={status} status={status} count={columnTasks.length}>
              {columnTasks.map((task) => (
                <DraggableCard key={task.id} task={task} onMove={(next) => move(task, next)} />
              ))}
              {columnTasks.length === 0 && (
                <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">No tasks</p>
              )}
            </BoardColumn>
          );
        })}
      </div>
      <DragOverlay>{draggedTask && <TaskCard task={draggedTask} />}</DragOverlay>
    </DndContext>
  );
}
