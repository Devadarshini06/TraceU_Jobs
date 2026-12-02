import { clearAdminSession, getAdminToken, getPortalApiPrefix } from 'api/adminAuth';

export async function getAnalytics(range = '30d') {
  const token = getAdminToken();
  const qs = new URLSearchParams({ range }).toString();
  const response = await fetch(`${getPortalApiPrefix()}/analytics?${qs}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    clearAdminSession();
  }

  if (!response.ok || !payload?.success) {
    const message = payload?.message || payload?.error || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return payload;
}

