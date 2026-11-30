import { clearEmployerSession, getEmployerToken } from 'api/employerAuth';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const HR_API_PREFIX = `${API_BASE_URL}/api/v1/hr`;

async function request(path = '', options = {}) {
  const token = getEmployerToken();
  const { headers: customHeaders, ...restOptions } = options;

  const response = await fetch(`${HR_API_PREFIX}${path}`, {
    ...restOptions,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...customHeaders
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
    const message = payload?.message || payload?.error || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function getHrRequisitions() {
  return request('/requisitions', { method: 'GET' });
}

export async function createHrRequisition({ code, title, department, headcount }) {
  return request('/requisitions', {
    method: 'POST',
    body: JSON.stringify({
      code,
      title,
      department,
      headcount: Number(headcount) || 1
    })
  });
}

export async function updateHrRequisition(id, { title, department, headcount, status }) {
  return request(`/requisitions/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      title,
      department,
      headcount: Number(headcount) || 1,
      ...(status ? { status } : {})
    })
  });
}

export async function updateHrRequisitionStatus(id, status) {
  return request(`/requisitions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export async function deleteHrRequisition(id) {
  return request(`/requisitions/${id}`, {
    method: 'DELETE'
  });
}

export async function getHrRequisitionStatusSummary() {
  return request('/requisitions/status-summary', { method: 'GET' });
}

