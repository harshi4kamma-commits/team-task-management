import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { TaskInput, TaskPriority, TaskStatus } from '../types';
import { STATUS_LABELS, PRIORITY_LABELS } from '../types';

// Phase 1 scaffold: presentational create/edit form. Phase 4 loads the task by
// id (edit mode) and persists via the backend API.
export default function TaskFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [form, setForm] = useState<TaskInput>({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Title is required.';
    if (form.title.length > 120) errs.title = 'Title must be 120 characters or fewer.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    // Phase 4: POST/PUT to the API here.
    navigate('/');
  };

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <form className="auth-card" style={{ width: '100%' }} onSubmit={onSubmit} noValidate>
        <h1>{isEdit ? 'Edit task' : 'New task'}</h1>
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
          <button type="button" className="btn btn-secondary btn-block" onClick={() => navigate('/')}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-block">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
