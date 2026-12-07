const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const EMPLOYER_AUTH_PREFIX = `${API_BASE_URL}/api/v1/employer`;

export const EMPLOYER_TOKEN_KEY = 'traceu_employer_token';
export const EMPLOYER_EXPIRES_KEY = 'traceu_employer_expires_at';
export const EMPLOYER_USER_KEY = 'traceu_employer_user';

export function getEmployerToken() {
  try {
    return localStorage.getItem(EMPLOYER_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredEmployer() {
  try {
    const raw = localStorage.getItem(EMPLOYER_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveEmployerSession(loginData) {
  if (!loginData?.token) return;
  const { token, expires_at: expiresAt, employer } = loginData;
  localStorage.setItem(EMPLOYER_TOKEN_KEY, token);
  if (expiresAt) {
    localStorage.setItem(EMPLOYER_EXPIRES_KEY, String(expiresAt));
  }
  if (employer) {
    localStorage.setItem(EMPLOYER_USER_KEY, JSON.stringify(employer));
    localStorage.setItem(
      'traceu_auth_user',
      JSON.stringify({
        name: employer.name || 'HR Manager',
        email: employer.email || '',
        company_name: employer.company_name || '',
        role: 'hr'
      })
    );
  }
  localStorage.setItem('traceu_current_portal', 'hr');
}

export function clearEmployerSession() {
  try {
    localStorage.removeItem(EMPLOYER_TOKEN_KEY);
    localStorage.removeItem(EMPLOYER_EXPIRES_KEY);
    localStorage.removeItem(EMPLOYER_USER_KEY);
    if (localStorage.getItem('traceu_current_portal') === 'hr') {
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
  const token = getEmployerToken();
  const { headers: customHeaders, ...restOptions } = options;

  const response = await fetch(`${EMPLOYER_AUTH_PREFIX}${path}`, {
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

export async function employerLogin({ email, password, keepSignedIn = true }) {
  const payload = await request('/login', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      password,
      keep_signed_in: keepSignedIn
    })
  });
  saveEmployerSession(payload.data);
  return payload;
}

export async function employerRegister({ name, email, password, companyName, role }) {
  const payload = await request('/register', {
    method: 'POST',
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim(),
      password,
      company_name: companyName?.trim() || '',
      role: role?.trim() || ''
    })
  });
  saveEmployerSession(payload.data);
  return payload;
}

export async function employerOAuthLogin(provider, { email, avatarUrl = '', keepSignedIn = true }) {
  const payload = await request(`/oauth/${encodeURIComponent(provider.toLowerCase())}`, {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      avatar_url: avatarUrl,
      keep_signed_in: keepSignedIn
    })
  });
  saveEmployerSession(payload.data);
  return payload;
}

export async function employerForgotPassword(email) {
  return request('/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim() })
  });
}

export async function employerLogout() {
  try {
    await request('/logout', { method: 'POST' });
  } catch {
    // best-effort logout
  } finally {
    clearEmployerSession();
  }
}

