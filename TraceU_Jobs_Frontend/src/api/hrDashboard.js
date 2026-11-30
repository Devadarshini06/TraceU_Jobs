import { clearEmployerSession, getEmployerToken } from 'api/employerAuth';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function request(path, options = {}) {
  const token = getEmployerToken();
  const response = await fetch(`${API_BASE_URL}/api/v1/hr${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    clearEmployerSession();
  }

  if (!response.ok || !payload?.success) {
    const error = new Error(payload?.message || payload?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return payload.data;
}

export async function getHrDashboard(days = 30) {
  return request(`/dashboard?days=${days}`, { method: 'GET' });
}

export async function toggleHrTodo(id) {
  return request(`/todos/${id}`, { method: 'PATCH' });
}

export async function createHrTodo(text) {
  return request('/todos', {
    method: 'POST',
    body: JSON.stringify({ text })
  });
}

export async function deleteHrTodo(id) {
  return request(`/todos/${id}`, { method: 'DELETE' });
}

export async function updateHrApplicationStage(id, stage) {
  return request(`/applications/${id}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ stage })
  });
}

