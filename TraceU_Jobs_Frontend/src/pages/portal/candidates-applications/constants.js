// Shared constants, stage metadata, status colors, and helper functions for Candidates & Applications

export const PRIMARY_PURPLE = '#530EF0';
export const PRIMARY_PURPLE_LIGHT = 'rgba(83, 14, 240, 0.08)';

export const PIPELINE_STAGES = [
  { value: 'applied', label: 'Applied' },
  { value: 'screening', label: 'Screening' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'selected', label: 'Selected' },
  { value: 'offered', label: 'Offered' },
  { value: 'hired', label: 'Hired' }
];

export const TERMINAL_STAGES = [
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'on_hold', label: 'On Hold' }
];

export const ALL_APPLICATION_STAGES = [...PIPELINE_STAGES, ...TERMINAL_STAGES];

export const CANDIDATE_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'in_process', label: 'In Process' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'hired', label: 'Hired' },
  { value: 'inactive', label: 'Inactive' }
];

export const STAGE_COLORS = {
  applied: { bg: '#EEF2FF', color: '#4338CA', border: '#C7D2FE', darkBg: 'rgba(99, 102, 241, 0.16)', darkColor: '#A5B4FC' },
  screening: { bg: '#F0F9FF', color: '#0369A1', border: '#BAE6FD', darkBg: 'rgba(14, 165, 233, 0.16)', darkColor: '#7DD3FC' },
  shortlisted: { bg: '#F5F3FF', color: '#530EF0', border: '#DDD6FE', darkBg: 'rgba(83, 14, 240, 0.2)', darkColor: '#C4B5FD' },
  interview: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A', darkBg: 'rgba(245, 158, 11, 0.16)', darkColor: '#FCD34D' },
  selected: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0', darkBg: 'rgba(16, 185, 129, 0.16)', darkColor: '#6EE7B7' },
  offered: { bg: '#F0FDFA', color: '#0F766E', border: '#99F6E4', darkBg: 'rgba(20, 184, 166, 0.16)', darkColor: '#5EEAD4' },
  hired: { bg: '#DCFCE7', color: '#15803D', border: '#86EFAC', darkBg: 'rgba(34, 197, 94, 0.18)', darkColor: '#86EFAC' },
  rejected: { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', darkBg: 'rgba(239, 68, 68, 0.16)', darkColor: '#FCA5A5' },
  withdrawn: { bg: '#F8FAFC', color: '#475569', border: '#CBD5E1', darkBg: 'rgba(148, 163, 184, 0.16)', darkColor: '#CBD5E1' },
  on_hold: { bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA', darkBg: 'rgba(249, 115, 22, 0.16)', darkColor: '#FDBA74' }
};

export const CANDIDATE_STATUS_COLORS = {
  active: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0', darkBg: 'rgba(16, 185, 129, 0.16)', darkColor: '#6EE7B7' },
  in_process: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', darkBg: 'rgba(59, 130, 246, 0.16)', darkColor: '#93C5FD' },
  shortlisted: { bg: '#F5F3FF', color: '#530EF0', border: '#DDD6FE', darkBg: 'rgba(83, 14, 240, 0.2)', darkColor: '#C4B5FD' },
  interview: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A', darkBg: 'rgba(245, 158, 11, 0.16)', darkColor: '#FCD34D' },
  hired: { bg: '#DCFCE7', color: '#15803D', border: '#86EFAC', darkBg: 'rgba(34, 197, 94, 0.18)', darkColor: '#86EFAC' },
  inactive: { bg: '#F1F5F9', color: '#475569', border: '#CBD5E1', darkBg: 'rgba(148, 163, 184, 0.16)', darkColor: '#CBD5E1' }
};

export function getStageLabel(stage) {
  const found = ALL_APPLICATION_STAGES.find((s) => s.value === String(stage || '').toLowerCase());
  return found ? found.label : (stage ? String(stage).replace(/_/g, ' ') : 'Applied');
}

export function getCandidateStatusLabel(status) {
  const found = CANDIDATE_STATUSES.find((s) => s.value === String(status || '').toLowerCase());
  return found ? found.label : (status ? String(status).replace(/_/g, ' ') : 'Active');
}

export function getNextStage(currentStage) {
  const idx = PIPELINE_STAGES.findIndex((s) => s.value === String(currentStage || '').toLowerCase());
  if (idx >= 0 && idx < PIPELINE_STAGES.length - 1) {
    return PIPELINE_STAGES[idx + 1].value;
  }
  return null;
}

export function parseSkillsList(raw) {
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean);
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseJSONSafe(raw, fallback = []) {
  if (!raw) return fallback;
  if (Array.isArray(raw) || typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function parseExperienceYears(expStr) {
  if (!expStr) return 0;
  const match = String(expStr).match(/(\d+(\.\d+)?)/);
  return match ? parseFloat(match[1]) : 0;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function getInitials(name) {
  if (!name) return 'C';
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function computeSkillComparison(candidateSkillsRaw, job) {
  const candSkills = parseSkillsList(candidateSkillsRaw);
  const jobSkillsRaw = job?.skills || job?.requirements || '';
  const jobTokens = parseSkillsList(jobSkillsRaw);

  if (jobTokens.length === 0) {
    return {
      matched: candSkills.slice(0, 8),
      missing: []
    };
  }

  const candLower = candSkills.map((s) => s.toLowerCase());
  const matched = [];
  const missing = [];

  jobTokens.forEach((reqSkill) => {
    const lower = reqSkill.toLowerCase();
    const isMatched = candLower.some((cs) => cs.includes(lower) || lower.includes(cs));
    if (isMatched) {
      matched.push(reqSkill);
    } else {
      missing.push(reqSkill);
    }
  });

  return { matched, missing };
}

/**
 * Identifies potential duplicate candidates by matching normalized phone numbers
 * or identical normalized names across different records.
 */
export function detectDuplicateCandidateMap(candidates) {
  const byPhone = new Map();
  const byName = new Map();
  const duplicatesMap = new Map();

  candidates.forEach((c) => {
    const phoneDigits = String(c.phone || '').replace(/\D/g, '').slice(-10);
    if (phoneDigits.length >= 8) {
      if (!byPhone.has(phoneDigits)) byPhone.set(phoneDigits, []);
      byPhone.get(phoneDigits).push(c);
    }
    const normName = String(c.name || '').trim().toLowerCase();
    if (normName.length >= 3) {
      if (!byName.has(normName)) byName.set(normName, []);
      byName.get(normName).push(c);
    }
  });

  candidates.forEach((c) => {
    const matches = new Map();
    const phoneDigits = String(c.phone || '').replace(/\D/g, '').slice(-10);
    if (phoneDigits.length >= 8) {
      (byPhone.get(phoneDigits) || []).forEach((other) => {
        if (other.id !== c.id) matches.set(other.id, { ...other, matchReason: 'Same Phone Number' });
      });
    }
    const normName = String(c.name || '').trim().toLowerCase();
    if (normName.length >= 3) {
      (byName.get(normName) || []).forEach((other) => {
        if (other.id !== c.id && !matches.has(other.id)) {
          matches.set(other.id, { ...other, matchReason: 'Same Full Name' });
        }
      });
    }
    if (matches.size > 0) {
      duplicatesMap.set(c.id, Array.from(matches.values()));
    }
  });

  return duplicatesMap;
}

export function exportToCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

