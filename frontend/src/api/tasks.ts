import { AxiosError } from 'axios';
import type { Task, TaskInput, TaskStatus, TaskPriority } from '../types';
import { api } from './client';

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
}

/** Maps a backend error to a plain Error carrying the server's message. */
export function toApiError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const message = (err.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
    if (message) return new Error(message);
    if (!err.response) return new Error('Network error. Please try again.');
  }
  return new Error('Something went wrong. Please try again.');
}

export const tasksApi = {
  async list(filters: TaskFilters = {}): Promise<Task[]> {
    try {
      const params: Record<string, string> = {};
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get<{ tasks: Task[] }>('/tasks', { params });
      return data.tasks;
    } catch (err) {
      throw toApiError(err);
    }
  },

  async get(id: number): Promise<Task> {
    try {
      const { data } = await api.get<{ task: Task }>(`/tasks/${id}`);
      return data.task;
    } catch (err) {
      throw toApiError(err);
    }
  },

  async create(input: TaskInput): Promise<Task> {
    try {
      const { data } = await api.post<{ task: Task }>('/tasks', input);
      return data.task;
    } catch (err) {
      throw toApiError(err);
    }
  },

  async update(id: number, input: Partial<TaskInput>): Promise<Task> {
    try {
      const { data } = await api.put<{ task: Task }>(`/tasks/${id}`, input);
      return data.task;
    } catch (err) {
      throw toApiError(err);
    }
  },

  async remove(id: number): Promise<void> {
    try {
      await api.delete(`/tasks/${id}`);
    } catch (err) {
      throw toApiError(err);
    }
  },
};
