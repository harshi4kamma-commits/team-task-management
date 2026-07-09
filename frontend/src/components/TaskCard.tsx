import type { Task } from '../types';
import { PriorityBadge, StatusBadge } from './Badge';
import { formatDueDate, isOverdue } from '../lib/date';

interface Props {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export default function TaskCard({ task, onEdit, onDelete }: Props) {
  const due = formatDueDate(task.dueDate);
  const overdue = isOverdue(task.dueDate, task.status === 'done');

  return (
    <div className="task-card">
      <div className="content">
        <h3>{task.title}</h3>
        {task.description && <p className="desc">{task.description}</p>}
        <div className="meta">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {due && (
            <span className={`due${overdue ? ' over' : ''}`}>
              Due {due}
              {overdue ? ' · Overdue' : ''}
            </span>
          )}
        </div>
      </div>
      <div className="actions">
        <button onClick={() => onEdit(task)}>Edit</button>
        <button className="del" onClick={() => onDelete(task)}>
          Delete
        </button>
      </div>
    </div>
  );
}
