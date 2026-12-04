const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function resolvePortalThemeTarget() {
  if (typeof window === 'undefined') return null;
  const pathname = window.location.pathname || '';
  const storedPortal = localStorage.getItem('traceu_current_portal') || '';

  const candToken = localStorage.getItem('traceu_candidate_token') || '';
  const empToken = localStorage.getItem('traceu_employer_token') || '';
  const adminToken = localStorage.getItem('traceu_admin_token') || '';

  if (pathname.startsWith('/candidate') || (!pathname.startsWith('/admin') && !pathname.startsWith('/hr') && !pathname.startsWith('/employer') && storedPortal === 'candidate' && candToken)) {
    if (!candToken) return null;
    return { url: `${API_BASE_URL}/api/v1/candidate/theme`, token: candToken };
  }

  if (pathname.startsWith('/hr') || pathname.startsWith('/employer') || ((storedPortal === 'hr' || storedPortal === 'employer') && empToken)) {
    if (!empToken) return null;
    return { url: `${API_BASE_URL}/api/v1/hr/theme`, token: empToken };
  }

  if (pathname.startsWith('/admin') || (storedPortal === 'admin' && adminToken)) {
    if (!adminToken) return null;
    return { url: `${API_BASE_URL}/api/v1/admin/theme`, token: adminToken };
  }

  if (adminToken) return { url: `${API_BASE_URL}/api/v1/admin/theme`, token: adminToken };
  if (empToken) return { url: `${API_BASE_URL}/api/v1/hr/theme`, token: empToken };
  if (candToken) return { url: `${API_BASE_URL}/api/v1/candidate/theme`, token: candToken };
  return null;
}

export async function fetchUserTheme() {
  const target = resolvePortalThemeTarget();
  if (!target) return null;
  const res = await fetch(target.url, {
    headers: { Authorization: `Bearer ${target.token}` }
  });
  if (!res.ok) return null;
  const payload = await res.json();
  return payload?.data?.theme_mode || null;
}

export async function saveUserTheme(themeMode) {
  const target = resolvePortalThemeTarget();
  if (!target) return null;
  const res = await fetch(target.url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${target.token}`
    },
    body: JSON.stringify({ theme_mode: themeMode })
  });
  if (!res.ok) return null;
  const payload = await res.json();
  return payload?.data?.theme_mode || themeMode;
}

