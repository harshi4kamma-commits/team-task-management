import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Task } from '../types';
import TaskCard from '../components/TaskCard';
import FilterBar, { type Filters } from '../components/FilterBar';
import { tasksApi } from '../api/tasks';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filters, setFilters] = useState<Filters>({ status: 'all', priority: 'all' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Server-side filtering: refetch whenever a filter changes.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await tasksApi.list({
        status: filters.status === 'all' ? undefined : filters.status,
        priority: filters.priority === 'all' ? undefined : filters.priority,
      });
      setTasks(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load tasks.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (task: Task) => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    try {
      await tasksApi.remove(task.id);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task.');
    }
  };

  const hasFilters = filters.status !== 'all' || filters.priority !== 'all';

  return (
    <div className="page">
      <div className="toolbar">
        <button className="btn btn-primary" onClick={() => navigate('/tasks/new')}>
          + New Task
        </button>
        <div className="spacer" />
        <FilterBar filters={filters} onChange={setFilters} />
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="loading">Loading tasks…</div>
      ) : tasks.length === 0 ? (
        <div className="empty">
          {hasFilters ? (
            <p>No tasks match the current filters.</p>
          ) : (
            <>
              <p>No tasks yet.</p>
              <button className="btn btn-primary" onClick={() => navigate('/tasks/new')}>
                Create your first task
              </button>
            </>
          )}
        </div>
      ) : (
        tasks.map((task) => (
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
