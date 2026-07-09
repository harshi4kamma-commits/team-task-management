import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { TaskInput, TaskPriority, TaskStatus } from '../types';
import { STATUS_LABELS, PRIORITY_LABELS } from '../types';
import { tasksApi } from '../api/tasks';

export default function TaskFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const taskId = id ? Number(id) : null;

  const [form, setForm] = useState<TaskInput>({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  // Edit mode: prefill from the API.
  useEffect(() => {
    if (!taskId) return;
    let active = true;
    tasksApi
      .get(taskId)
      .then((t) => {
        if (!active) return;
        setForm({
          title: t.title,
          description: t.description ?? '',
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate ?? '',
        });
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Could not load task.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [taskId]);

  const set = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Title is required.';
    if (form.title.length > 120) errs.title = 'Title must be 120 characters or fewer.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validate()) return;
    setSaving(true);
    // Normalize: send null for a blank due date, trim description to null when empty.
    const payload: TaskInput = {
      title: form.title.trim(),
      description: form.description?.trim() ? form.description.trim() : undefined,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate ? form.dueDate : null,
    };
    try {
      if (isEdit && taskId) {
        await tasksApi.update(taskId, payload);
      } else {
        await tasksApi.create(payload);
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="page"><div className="loading">Loading…</div></div>;

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <form className="auth-card" style={{ width: '100%' }} onSubmit={onSubmit} noValidate>
        <h1>{isEdit ? 'Edit task' : 'New task'}</h1>
        {error && <div className="alert-error">{error}</div>}
        <div className="field">
          <label htmlFor="title">Title</label>
          <input id="title" value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={120} />
          {errors.title && <div className="field-error">{errors.title}</div>}
        </div>
        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            maxLength={2000}
          />
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="status">Status</label>
            <select id="status" value={form.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
              {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              value={form.priority}
              onChange={(e) => set('priority', e.target.value as TaskPriority)}
            >
              {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="dueDate">Due date</label>
          <input
            id="dueDate"
            type="date"
            value={form.dueDate ?? ''}
            onChange={(e) => set('dueDate', e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 28 }}>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => navigate('/')} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
