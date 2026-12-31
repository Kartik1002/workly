// Moves a card on the board before the API has answered. Kept apart from React, so it can be tested alone.

import type { TaskBoard, TaskStatusKey } from "@workly/shared";

/** The board as it will look once the API accepts the move. */
export function moveCard(board: TaskBoard, taskId: string, status: TaskStatusKey): TaskBoard {
  const from = board.find((column) => column.tasks.some((task) => task.id === taskId));
  const task = from?.tasks.find((candidate) => candidate.id === taskId);
  if (!from || !task || from.status === status) return board;

  return board.map((column) => {
    if (column === from) {
      return { ...column, total: column.total - 1, tasks: column.tasks.filter((candidate) => candidate !== task) };
    }
    if (column.status === status) {
      // Which moves come next is for the API to say, so the card stays put until it has answered.
      const moved = { ...task, status, access: { ...task.access, statuses: [] } };
      return { ...column, total: column.total + 1, tasks: [moved, ...column.tasks] };
    }
    return column;
  });
}
