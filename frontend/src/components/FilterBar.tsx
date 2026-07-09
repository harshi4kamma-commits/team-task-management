import { STATUS_LABELS, PRIORITY_LABELS, type TaskStatus, type TaskPriority } from '../types';

export interface Filters {
  status: TaskStatus | 'all';
  priority: TaskPriority | 'all';
}

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
}

export default function FilterBar({ filters, onChange }: Props) {
  return (
    <>
      <select
        aria-label="Filter by status"
        value={filters.status}
        onChange={(e) => onChange({ ...filters, status: e.target.value as Filters['status'] })}
      >
        <option value="all">All statuses</option>
        {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by priority"
        value={filters.priority}
        onChange={(e) => onChange({ ...filters, priority: e.target.value as Filters['priority'] })}
      >
        <option value="all">All priorities</option>
        {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABELS[p]}
          </option>
        ))}
      </select>
    </>
  );
}
