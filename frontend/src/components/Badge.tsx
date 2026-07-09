import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from '../types';

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge s-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`badge p-${priority}`}>{PRIORITY_LABELS[priority]}</span>;
}
