import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Task } from '../types';
import TaskCard from '../components/TaskCard';
import FilterBar, { type Filters } from '../components/FilterBar';

// Phase 1 scaffold: seed with sample tasks so the dashboard renders.
// Phase 4 replaces this local state with data fetched from the backend.
const SAMPLE_TASKS: Task[] = [
  {
    id: 1,
    title: 'Ship auth service',
    description: 'JWT access + refresh rotation, protected route middleware.',
    status: 'in_progress',
    priority: 'high',
    dueDate: '2026-07-08',
    createdAt: '2026-07-07',
    updatedAt: '2026-07-07',
  },
  {
    id: 2,
    title: 'Write CRUD spec',
    description: 'Data model, endpoints, validation rules for tasks.',
    status: 'todo',
    priority: 'medium',
    dueDate: '2026-07-12',
    createdAt: '2026-07-07',
    updatedAt: '2026-07-07',
  },
  {
    id: 3,
    title: 'Set up repo & process docs',
    description: 'README, CLAUDE.md, AI-PROCESS.md, .gitignore.',
    status: 'done',
    priority: 'low',
    dueDate: '2026-07-07',
    createdAt: '2026-07-07',
    updatedAt: '2026-07-07',
  },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>(SAMPLE_TASKS);
  const [filters, setFilters] = useState<Filters>({ status: 'all', priority: 'all' });

  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (filters.status === 'all' || t.status === filters.status) &&
          (filters.priority === 'all' || t.priority === filters.priority),
      ),
    [tasks, filters],
  );

  const handleDelete = (task: Task) => {
    if (confirm(`Delete "${task.title}"?`)) {
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    }
  };

  return (
    <div className="page">
      <div className="toolbar">
        <button className="btn btn-primary" onClick={() => navigate('/tasks/new')}>
          + New Task
        </button>
        <div className="spacer" />
        <FilterBar filters={filters} onChange={setFilters} />
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          {tasks.length === 0 ? (
            <>
              <p>No tasks yet.</p>
              <button className="btn btn-primary" onClick={() => navigate('/tasks/new')}>
                Create your first task
              </button>
            </>
          ) : (
            <p>No tasks match the current filters.</p>
          )}
        </div>
      ) : (
        visible.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onEdit={(t) => navigate(`/tasks/${t.id}/edit`)}
            onDelete={handleDelete}
          />
        ))
      )}
    </div>
  );
}
