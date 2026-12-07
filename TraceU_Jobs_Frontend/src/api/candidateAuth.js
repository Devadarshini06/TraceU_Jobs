const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const CANDIDATE_PREFIX = `${API_BASE_URL}/api/v1/candidate`;

export const CANDIDATE_TOKEN_KEY = 'traceu_candidate_token';
export const CANDIDATE_EXPIRES_KEY = 'traceu_candidate_expires_at';
export const CANDIDATE_USER_KEY = 'traceu_candidate_user';

export function getCandidateToken() {
  try {
    return localStorage.getItem(CANDIDATE_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredCandidate() {
  try {
    const raw = localStorage.getItem(CANDIDATE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCandidateSession(loginData) {
  if (!loginData?.token) return;
  const { token, expires_at: expiresAt, candidate } = loginData;
  localStorage.setItem(CANDIDATE_TOKEN_KEY, token);
  if (expiresAt) {
    localStorage.setItem(CANDIDATE_EXPIRES_KEY, String(expiresAt));
  }
  if (candidate) {
    localStorage.setItem(CANDIDATE_USER_KEY, JSON.stringify(candidate));
    localStorage.setItem(
      'traceu_auth_user',
      JSON.stringify({
        name: candidate.name || 'Candidate',
        email: candidate.email || '',
        role: 'candidate'
      })
    );
  }
  localStorage.setItem('traceu_current_portal', 'candidate');
}

export function clearCandidateSession() {
  try {
    localStorage.removeItem(CANDIDATE_TOKEN_KEY);
    localStorage.removeItem(CANDIDATE_EXPIRES_KEY);
    localStorage.removeItem(CANDIDATE_USER_KEY);
    if (localStorage.getItem('traceu_current_portal') === 'candidate') {
      localStorage.removeItem('traceu_current_portal');
      localStorage.removeItem('traceu_auth_user');
    }
    localStorage.setItem('traceu_theme_mode', 'light');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('traceu_brand_updated', { detail: { themeMode: 'light' } }));
    }
  } catch {
    // ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getCandidateToken();
  const { headers: customHeaders, ...restOptions } = options;

  const response = await fetch(`${CANDIDATE_PREFIX}${path}`, {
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

  if (!response.ok || !payload?.success) {
    const message = payload?.message || payload?.error || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function candidateLogin({ email, password, keepSignedIn = true }) {
  const payload = await request('/login', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      password,
      keep_signed_in: keepSignedIn
    })
  });
  saveCandidateSession(payload.data);
  return payload;
}

export async function candidateRegister({ name, email, password, phone, location, company }) {
  const payload = await request('/register', {
    method: 'POST',
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim(),
      password,
      phone: phone?.trim() || '',
      location: location?.trim() || '',
      company: company?.trim() || ''
    })
  });
  saveCandidateSession(payload.data);
  return payload;
}

export async function candidateOAuthLogin(provider, { email, avatarUrl = '', keepSignedIn = true }) {
  const payload = await request(`/oauth/${encodeURIComponent(provider.toLowerCase())}`, {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      avatar_url: avatarUrl,
      keep_signed_in: keepSignedIn
    })
  });
  saveCandidateSession(payload.data);
  return payload;
}

export async function candidateForgotPassword(email) {
  return request('/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim() })
  });
}

export async function candidateLogout() {
  try {
    await request('/logout', { method: 'POST' });
  } catch {
    // best-effort logout
  } finally {
    clearCandidateSession();
  }
}

export async function getCandidateJobs() {
  return request('/jobs', { method: 'GET' });
}

export async function getCandidateInternships() {
  return request('/internships', { method: 'GET' });
}

export async function submitCandidateApplication({ jobId, fullName, email, mobile, location, experience, skills }) {
  return request('/apply', {
    method: 'POST',
    body: JSON.stringify({
      job_id: Number(jobId),
      full_name: fullName,
      email,
      mobile,
      location,
      experience,
      skills
    })
  });
}

export async function getCandidateProfile() {
  return request('/me', { method: 'GET' });
}

export async function updateCandidateProfile(payload) {
  return request('/me', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export async function getCandidateApplications() {
  return request('/applications', { method: 'GET' });
}

export async function getCandidateSaved() {
  return request('/saved', { method: 'GET' });
}

export async function toggleCandidateSaved(jobId) {
  return request('/saved', {
    method: 'POST',
    body: JSON.stringify({ job_id: Number(jobId) })
  });
}

export async function removeCandidateSaved(jobId) {
  return request(`/saved/${Number(jobId)}`, { method: 'DELETE' });
}

export async function getCandidateCompanies() {
  return request('/companies', { method: 'GET' });
}

export async function getCandidateNotifications() {
  return request('/notifications', { method: 'GET' });
}

export async function markCandidateNotificationRead(id) {
  return request(`/notifications/${Number(id)}/read`, { method: 'PATCH' });
}

export async function markAllCandidateNotificationsRead() {
  return request('/notifications/read-all', { method: 'POST' });
}

