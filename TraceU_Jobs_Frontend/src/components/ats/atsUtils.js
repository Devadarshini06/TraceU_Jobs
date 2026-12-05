export const PIPELINE_STAGES = [
  { value: 'applied', label: 'Applied', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.12)' },
  { value: 'screening', label: 'Screening', color: '#0EA5E9', bg: 'rgba(14, 165, 233, 0.12)' },
  { value: 'shortlisted', label: 'Shortlisted', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.14)' },
  { value: 'interview', label: 'Interview', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.14)' },
  { value: 'selected', label: 'Selected', color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  { value: 'offered', label: 'Offered', color: '#059669', bg: 'rgba(5, 150, 105, 0.14)' },
  { value: 'hired', label: 'Hired', color: '#16A34A', bg: 'rgba(22, 163, 74, 0.16)' },
  { value: 'on_hold', label: 'On Hold', color: '#64748B', bg: 'rgba(100, 116, 139, 0.14)' },
  { value: 'withdrawn', label: 'Withdrawn', color: '#9CA3AF', bg: 'rgba(156, 163, 175, 0.14)' },
  { value: 'rejected', label: 'Rejected', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.14)' }
];

export const CANDIDATE_STATUSES = [
  { value: 'active', label: 'Active', color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  { value: 'passive', label: 'Passive', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.14)' },
  { value: 'not_contacted', label: 'Not Contacted', color: '#64748B', bg: 'rgba(100, 116, 139, 0.14)' },
  { value: 'hired', label: 'Hired', color: '#530EF0', bg: 'rgba(83, 14, 240, 0.14)' }
];

export const RECRUITER_OPTIONS = [
  'Unassigned',
  'HR Manager',
  'Priya Nair',
  'Arjun Mehta',
  'Sneha Kapoor',
  'Admin Recruiter'
];

export function getStageMeta(stage) {
  const norm = String(stage || 'applied').toLowerCase().trim();
  return PIPELINE_STAGES.find((s) => s.value === norm) || PIPELINE_STAGES[0];
}

export function getCandidateStatusMeta(status) {
  const norm = String(status || 'active').toLowerCase().trim();
  return CANDIDATE_STATUSES.find((s) => s.value === norm) || CANDIDATE_STATUSES[0];
}

export function getNextStage(currentStage) {
  const order = ['applied', 'screening', 'shortlisted', 'interview', 'selected', 'offered', 'hired'];
  const idx = order.indexOf(String(currentStage || '').toLowerCase());
  if (idx >= 0 && idx < order.length - 1) return order[idx + 1];
  return null;
}

export function parseSkills(raw) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return String(raw || '')
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseYearsOfExp(expStr) {
  const m = String(expStr || '').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : 0;
}

export function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function computeSkillComparison(candidateSkillsRaw, jobRequirementsRaw) {
  const candSkills = parseSkills(candidateSkillsRaw);
  const reqText = String(jobRequirementsRaw || '').toLowerCase();
  const matched = [];
  const other = [];
  candSkills.forEach((sk) => {
    if (reqText && reqText.includes(sk.toLowerCase())) matched.push(sk);
    else other.push(sk);
  });
  return { matched, other };
}

export function findDuplicateEmails(candidates = []) {
  const counts = {};
  candidates.forEach((c) => {
    const key = String(c.email || '').trim().toLowerCase();
    if (key) counts[key] = (counts[key] || 0) + 1;
  });
  return new Set(Object.keys(counts).filter((k) => counts[k] > 1));
}

export function exportRowsToCsv(filename, headers, rows) {
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(escapeCell).join(',')];
  rows.forEach((row) => lines.push(row.map(escapeCell).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

