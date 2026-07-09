/** Format an ISO date (YYYY-MM-DD) for display, e.g. "Jul 8". */
export function formatDueDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** A task is overdue if it has a due date in the past and isn't done. */
export function isOverdue(iso: string | null, done: boolean): boolean {
  if (!iso || done) return false;
  const d = new Date(iso + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}
