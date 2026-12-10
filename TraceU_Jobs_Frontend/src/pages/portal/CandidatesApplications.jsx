import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Collapse,
  Grid,
  IconButton,
  InputAdornment,
  LinearProgress,
  Menu,
  MenuItem,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';

// icons
import PlusOutlined from '@ant-design/icons/PlusOutlined';
import DownloadOutlined from '@ant-design/icons/DownloadOutlined';
import SearchOutlined from '@ant-design/icons/SearchOutlined';
import FilterOutlined from '@ant-design/icons/FilterOutlined';
import TeamOutlined from '@ant-design/icons/TeamOutlined';
import SolutionOutlined from '@ant-design/icons/SolutionOutlined';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import CalendarOutlined from '@ant-design/icons/CalendarOutlined';
import TrophyOutlined from '@ant-design/icons/TrophyOutlined';
import ThunderboltOutlined from '@ant-design/icons/ThunderboltOutlined';
import EyeOutlined from '@ant-design/icons/EyeOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import MoreOutlined from '@ant-design/icons/MoreOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import StarOutlined from '@ant-design/icons/StarOutlined';
import StarFilled from '@ant-design/icons/StarFilled';
import WarningOutlined from '@ant-design/icons/WarningOutlined';
import CloseCircleOutlined from '@ant-design/icons/CloseCircleOutlined';
import DeleteOutlined from '@ant-design/icons/DeleteOutlined';
import ClearOutlined from '@ant-design/icons/ClearOutlined';
import ArrowRightOutlined from '@ant-design/icons/ArrowRightOutlined';

import ArrowLeftOutlined from '@ant-design/icons/ArrowLeftOutlined';
import BankOutlined from '@ant-design/icons/BankOutlined';

// APIs & shared components
import {
  createCandidate,
  deleteCandidate,
  getCandidates,
  updateCandidate,
  updateCandidateStatus,
  uploadCandidateResume
} from 'api/adminCandidates';
import {
  createApplication,
  deleteApplication,
  getApplications,
  moveApplicationToTalentPool,
  scheduleInterview,
  updateApplicationDetails,
  updateApplicationStage,
  uploadApplicationResume
} from 'api/adminApplications';
import { getJobs } from 'api/adminJobs';
import { getOrganizations } from 'api/adminOrganizations';
import { getSettings } from 'api/adminSettings';
import FullScreenResumeDialog from 'components/FullScreenResumeDialog';

// Modular sub-components
import CandidateProfileDrawer from './candidates-applications/CandidateProfileDrawer';
import ApplicationDetailsDrawer from './candidates-applications/ApplicationDetailsDrawer';
import CandidateFormDialog from './candidates-applications/CandidateFormDialog';
import {
  ConfirmActionDialog,
  CreateApplicationDialog,
  ScheduleInterviewDialog
} from './candidates-applications/ActionDialogs';
import {
  ALL_APPLICATION_STAGES,
  CANDIDATE_STATUSES,
  CANDIDATE_STATUS_COLORS,
  PRIMARY_PURPLE,
  STAGE_COLORS,
  detectDuplicateCandidateMap,
  exportToCSV,
  formatDate,
  getCandidateStatusLabel,
  getInitials,
  getNextStage,
  getStageLabel,
  parseExperienceYears,
  parseSkillsList
} from './candidates-applications/constants';

const normalizeOrgKey = (name) => {
  const norm = String(name || '').trim().toLowerCase();
  if (norm === 'traceu' || norm === 'traceu technologies') {
    return 'traceu technologies';
  }
  return norm;
};

const orgMatches = (a, b) => normalizeOrgKey(a) !== '' && normalizeOrgKey(a) === normalizeOrgKey(b);

export default function CandidatesApplications({ defaultTab, mode }) {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSingleMode = mode === 'candidates' || mode === 'applications';
  const isHrPortal =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/hr') || window.location.pathname.startsWith('/employer'));

  // Determine initial active tab from mode, prop, query param, or URL path
  const resolveInitialTab = () => {
    if (isSingleMode) return mode;
    const qTab = searchParams.get('tab');
    if (qTab === 'applications' || qTab === 'candidates') return qTab;
    if (defaultTab === 'applications' || defaultTab === 'candidates') return defaultTab;
    if (location.pathname.includes('/applications')) return 'applications';
    return 'candidates';
  };

  const [activeTab, setActiveTab] = useState(resolveInitialTab);

  useEffect(() => {
    if (isSingleMode) {
      setActiveTab(mode);
      return;
    }
    const qTab = searchParams.get('tab');
    if (qTab === 'applications' || qTab === 'candidates') {
      setActiveTab(qTab);
    } else if (defaultTab) {
      setActiveTab(defaultTab);
    } else if (location.pathname.includes('/applications')) {
      setActiveTab('applications');
    } else if (location.pathname.includes('/candidates')) {
      setActiveTab('candidates');
    }
  }, [location.pathname, defaultTab, searchParams, mode, isSingleMode]);

  // Core data state (100% backend-driven)
  const [candidates, setCandidates] = useState([]);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [orgCompanies, setOrgCompanies] = useState([]);
  const [selectedOrg, setSelectedOrg] = useState(() => {
    const qOrg = searchParams.get('org');
    return qOrg ? qOrg.trim() : null;
  });
  const [viewAllOrgs, setViewAllOrgs] = useState(false);
  const [filterOrganization, setFilterOrganization] = useState('ALL');

  useEffect(() => {
    if (isHrPortal) return;
    const qOrg = searchParams.get('org');
    if (qOrg && qOrg.trim()) {
      setSelectedOrg(qOrg.trim());
      setViewAllOrgs(false);
    }
  }, [searchParams, isHrPortal]);
  const [recruiters, setRecruiters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Global search & advanced filters
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Shared & tab-specific filters
  const [filterSkill, setFilterSkill] = useState('');
  const [filterExperience, setFilterExperience] = useState('ALL');
  const [filterEducation, setFilterEducation] = useState('');
  const [filterLocation, setFilterLocation] = useState('ALL');
  const [filterCandidateStatus, setFilterCandidateStatus] = useState('ALL');
  const [filterDuplicatesOnly, setFilterDuplicatesOnly] = useState(false);

  // Applications-specific filters
  const [filterJob, setFilterJob] = useState('ALL');
  const [filterDepartment, setFilterDepartment] = useState('ALL');
  const [filterAppStatus, setFilterAppStatus] = useState('ALL');
  const [filterRecruiter, setFilterRecruiter] = useState('ALL');
  const [filterDateRange, setFilterDateRange] = useState('ALL');
  const [filterMinMatch, setFilterMinMatch] = useState('ALL');

  // Pagination state
  const [candPage, setCandPage] = useState(0);
  const [candRowsPerPage, setCandRowsPerPage] = useState(10);
  const [appPage, setAppPage] = useState(0);
  const [appRowsPerPage, setAppRowsPerPage] = useState(10);

  // Drawers & dialogs state
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [candidateFormOpen, setCandidateFormOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [savingCandidate, setSavingCandidate] = useState(false);

  const [resumePreviewCandidate, setResumePreviewCandidate] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [savingAppDetails, setSavingAppDetails] = useState(false);

  const [interviewApp, setInterviewApp] = useState(null);
  const [schedulingInterview, setSchedulingInterview] = useState(false);

  const [createAppCandidate, setCreateAppCandidate] = useState(null);
  const [creatingApp, setCreatingApp] = useState(false);

  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null, confirmLabel: 'Confirm', confirmColor: 'error' });
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Row action menus
  const [candMenuAnchor, setCandMenuAnchor] = useState(null);
  const [candMenuTarget, setCandMenuTarget] = useState(null);
  const [appMenuAnchor, setAppMenuAnchor] = useState(null);
  const [appMenuTarget, setAppMenuTarget] = useState(null);

  // Hidden file input for quick row resume upload
  const rowResumeInputRef = useRef(null);
  const [rowResumeTarget, setRowResumeTarget] = useState(null);

  // Snackbar notifications
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });
  const showToast = useCallback((message, severity = 'success') => {
    setToast({ open: true, severity, message });
  }, []);

  // Fetch all data from backend
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [candRes, appRes, jobRes, settingsRes, orgRes] = await Promise.all([
        getCandidates(),
        getApplications(),
        getJobs().catch(() => ({ data: [] })),
        getSettings().catch(() => ({ data: {} })),
        !isHrPortal ? getOrganizations().catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
      ]);

      const candList = Array.isArray(candRes?.data) ? candRes.data : [];
      const appList = Array.isArray(appRes?.data) ? appRes.data : [];
      const jobList = Array.isArray(jobRes?.data) ? jobRes.data : [];
      const orgList = Array.isArray(orgRes?.data) ? orgRes.data : [];

      setCandidates(candList);
      setApplications(appList);
      setJobs(jobList);
      setOrgCompanies(Array.from(new Set(orgList.map((o) => String(o.company_name || '').trim()).filter(Boolean))).sort());

      // Extract recruiter names from workspace members if available
      const members = settingsRes?.data?.members || settingsRes?.data?.users || [];
      const memberNames = Array.isArray(members)
        ? members.map((m) => m.name).filter(Boolean)
        : [];
      const existingRecruiters = appList.map((a) => a.assigned_recruiter).filter(Boolean);
      const uniqueRecruiters = Array.from(new Set([...memberNames, ...existingRecruiters]));
      setRecruiters(uniqueRecruiters);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load candidates and applications from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Keep Candidates & Applications synced on window focus / periodic poll
  useEffect(() => {
    const syncLists = () => {
      Promise.all([getCandidates(), getApplications()])
        .then(([candRes, appRes]) => {
          if (Array.isArray(candRes?.data)) setCandidates(candRes.data);
          if (Array.isArray(appRes?.data)) setApplications(appRes.data);
        })
        .catch(() => {});
    };
    window.addEventListener('focus', syncLists);
    const timer = setInterval(syncLists, 15000);
    return () => {
      window.removeEventListener('focus', syncLists);
      clearInterval(timer);
    };
  }, []);

  // Derived centralized lookups
  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedCandidateId) || null,
    [candidates, selectedCandidateId]
  );

  const selectedApplication = useMemo(
    () => applications.find((a) => a.id === selectedApplicationId) || null,
    [applications, selectedApplicationId]
  );

  const duplicateMap = useMemo(() => detectDuplicateCandidateMap(candidates), [candidates]);

  const applicationsByCandidate = useMemo(() => {
    const map = new Map();
    applications.forEach((app) => {
      const list = map.get(app.candidate_id) || [];
      list.push(app);
      map.set(app.candidate_id, list);
    });
    return map;
  }, [applications]);

  // Dynamic Dashboard Statistics (from real backend data)
  const stats = useMemo(() => {
    if (mode === 'candidates') {
      const totalCandidates = candidates.length;
      const activeCands = candidates.filter((c) => String(c.status).toLowerCase() === 'active').length;
      const inProcess = candidates.filter((c) => String(c.status).toLowerCase() === 'in_process').length;
      const shortlisted = candidates.filter((c) => String(c.status).toLowerCase() === 'shortlisted').length;
      const inTalentPool = candidates.filter((c) => Boolean(c.in_talent_pool)).length;
      const hired = candidates.filter((c) => String(c.status).toLowerCase() === 'hired').length;

      return [
        {
          label: 'Total Candidates',
          value: totalCandidates,
          icon: <TeamOutlined />,
          color: PRIMARY_PURPLE,
          bg: 'rgba(83, 14, 240, 0.1)',
          onClick: () => setFilterCandidateStatus('ALL')
        },
        {
          label: 'Active Profiles',
          value: activeCands,
          icon: <CheckCircleOutlined />,
          color: '#059669',
          bg: 'rgba(5, 150, 105, 0.1)',
          onClick: () => setFilterCandidateStatus('active')
        },
        {
          label: 'In Process',
          value: inProcess,
          icon: <ThunderboltOutlined />,
          color: '#2563EB',
          bg: 'rgba(37, 99, 235, 0.1)',
          onClick: () => setFilterCandidateStatus('in_process')
        },
        {
          label: 'Shortlisted',
          value: shortlisted,
          icon: <SolutionOutlined />,
          color: '#7C3AED',
          bg: 'rgba(124, 58, 237, 0.1)',
          onClick: () => setFilterCandidateStatus('shortlisted')
        },
        {
          label: 'In Talent Pool',
          value: inTalentPool,
          icon: <StarFilled />,
          color: '#D97706',
          bg: 'rgba(217, 119, 6, 0.1)',
          onClick: () => setFilterCandidateStatus('ALL')
        },
        {
          label: 'Hired',
          value: hired,
          icon: <TrophyOutlined />,
          color: '#15803D',
          bg: 'rgba(21, 128, 61, 0.1)',
          onClick: () => setFilterCandidateStatus('hired')
        }
      ];
    }

    if (mode === 'applications') {
      const scopedApps =
        !isHrPortal && selectedOrg ? applications.filter((a) => orgMatches(a.job?.company, selectedOrg)) : applications;
      const totalApplications = scopedApps.length;
      const newApplications = scopedApps.filter((a) => String(a.stage).toLowerCase() === 'applied').length;
      const screening = scopedApps.filter((a) => String(a.stage).toLowerCase() === 'screening').length;
      const shortlisted = scopedApps.filter((a) => String(a.stage).toLowerCase() === 'shortlisted').length;
      const inInterview = scopedApps.filter((a) => String(a.stage).toLowerCase() === 'interview').length;
      const selected = scopedApps.filter((a) => ['selected', 'offered', 'hired'].includes(String(a.stage).toLowerCase())).length;

      return [
        {
          label: 'Total Applications',
          value: totalApplications,
          icon: <SolutionOutlined />,
          color: PRIMARY_PURPLE,
          bg: 'rgba(83, 14, 240, 0.1)',
          onClick: () => setFilterAppStatus('ALL')
        },
        {
          label: 'New Applications',
          value: newApplications,
          icon: <ThunderboltOutlined />,
          color: '#4F46E5',
          bg: 'rgba(79, 70, 229, 0.1)',
          onClick: () => setFilterAppStatus('applied')
        },
        {
          label: 'Screening',
          value: screening,
          icon: <TeamOutlined />,
          color: '#0369A1',
          bg: 'rgba(3, 105, 161, 0.1)',
          onClick: () => setFilterAppStatus('screening')
        },
        {
          label: 'Shortlisted',
          value: shortlisted,
          icon: <CheckCircleOutlined />,
          color: '#7C3AED',
          bg: 'rgba(124, 58, 237, 0.1)',
          onClick: () => setFilterAppStatus('shortlisted')
        },
        {
          label: 'In Interview',
          value: inInterview,
          icon: <CalendarOutlined />,
          color: '#D97706',
          bg: 'rgba(217, 119, 6, 0.1)',
          onClick: () => setFilterAppStatus('interview')
        },
        {
          label: 'Selected / Hired',
          value: selected,
          icon: <TrophyOutlined />,
          color: '#059669',
          bg: 'rgba(5, 150, 105, 0.1)',
          onClick: () => setFilterAppStatus('selected')
        }
      ];
    }

    const totalCandidates = candidates.length;
    const totalApplications = applications.length;
    const newApplications = applications.filter((a) => String(a.stage).toLowerCase() === 'applied').length;
    const shortlistedCandidates = applications.filter((a) => String(a.stage).toLowerCase() === 'shortlisted').length;
    const inInterview = applications.filter((a) => String(a.stage).toLowerCase() === 'interview').length;
    const selectedCandidates = applications.filter((a) =>
      ['selected', 'offered', 'hired'].includes(String(a.stage).toLowerCase())
    ).length;

    return [
      {
        label: 'Total Candidates',
        value: totalCandidates,
        icon: <TeamOutlined />,
        color: PRIMARY_PURPLE,
        bg: 'rgba(83, 14, 240, 0.1)',
        onClick: () => {
          setActiveTab('candidates');
          setFilterCandidateStatus('ALL');
        }
      },
      {
        label: 'Total Applications',
        value: totalApplications,
        icon: <SolutionOutlined />,
        color: '#2563EB',
        bg: 'rgba(37, 99, 235, 0.1)',
        onClick: () => {
          setActiveTab('applications');
          setFilterAppStatus('ALL');
        }
      },
      {
        label: 'New Applications',
        value: newApplications,
        icon: <ThunderboltOutlined />,
        color: '#4F46E5',
        bg: 'rgba(79, 70, 229, 0.1)',
        onClick: () => {
          setActiveTab('applications');
          setFilterAppStatus('applied');
        }
      },
      {
        label: 'Shortlisted Candidates',
        value: shortlistedCandidates,
        icon: <CheckCircleOutlined />,
        color: '#7C3AED',
        bg: 'rgba(124, 58, 237, 0.1)',
        onClick: () => {
          setActiveTab('applications');
          setFilterAppStatus('shortlisted');
        }
      },
      {
        label: 'Candidates in Interview',
        value: inInterview,
        icon: <CalendarOutlined />,
        color: '#D97706',
        bg: 'rgba(217, 119, 6, 0.1)',
        onClick: () => {
          setActiveTab('applications');
          setFilterAppStatus('interview');
        }
      },
      {
        label: 'Selected Candidates',
        value: selectedCandidates,
        icon: <TrophyOutlined />,
        color: '#059669',
        bg: 'rgba(5, 150, 105, 0.1)',
        onClick: () => {
          setActiveTab('applications');
          setFilterAppStatus('selected');
        }
      }
    ];
  }, [candidates, applications, mode]);

  // Dynamic filter dropdown options
  const locationOptions = useMemo(() => {
    const locs = new Set(candidates.map((c) => c.location).filter(Boolean));
    return Array.from(locs).sort();
  }, [candidates]);

  const departmentOptions = useMemo(() => {
    const depts = new Set([
      ...jobs.map((j) => j.department).filter(Boolean),
      ...applications.map((a) => a.job?.department).filter(Boolean)
    ]);
    return Array.from(depts).sort();
  }, [jobs, applications]);

  const jobOptions = useMemo(() => {
    const map = new Map();
    jobs.forEach((j) => map.set(j.id, j.title));
    applications.forEach((a) => {
      if (a.job?.id && a.job?.title) map.set(a.job.id, a.job.title);
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [jobs, applications]);

  const matchExperienceRange = (expStr, range) => {
    if (range === 'ALL') return true;
    const yrs = parseExperienceYears(expStr);
    if (range === '0-1') return yrs <= 1;
    if (range === '1-3') return yrs > 1 && yrs <= 3;
    if (range === '3-5') return yrs > 3 && yrs <= 5;
    if (range === '5+') return yrs > 5;
    return true;
  };

  // Filtered Candidates
  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const skillQ = filterSkill.trim().toLowerCase();
    const eduQ = filterEducation.trim().toLowerCase();

    return candidates.filter((c) => {
      if (q) {
        const candApps = applicationsByCandidate.get(c.id) || [];
        const appJobTitles = candApps.map((a) => a.job?.title || '').join(' ').toLowerCase();
        const haystack = `${c.name || ''} ${c.email || ''} ${c.skills || ''} ${c.current_role || ''} ${c.location || ''} ${appJobTitles}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (skillQ && !String(c.skills || '').toLowerCase().includes(skillQ)) return false;
      if (eduQ && !`${c.education_degree || ''} ${c.education_school || ''}`.toLowerCase().includes(eduQ)) return false;
      if (filterLocation !== 'ALL' && c.location !== filterLocation) return false;
      if (filterCandidateStatus !== 'ALL' && String(c.status || '').toLowerCase() !== filterCandidateStatus) return false;
      if (!matchExperienceRange(c.experience, filterExperience)) return false;
      if (filterDuplicatesOnly && !duplicateMap.has(c.id)) return false;
      return true;
    });
  }, [
    candidates,
    applicationsByCandidate,
    searchQuery,
    filterSkill,
    filterEducation,
    filterLocation,
    filterCandidateStatus,
    filterExperience,
    filterDuplicatesOnly,
    duplicateMap
  ]);

  // Organization summaries for Admin Applications
  const appOrgSummaries = useMemo(() => {
    const orgNameByKey = new Map();
    [...orgCompanies, ...applications.map((a) => String(a.job?.company || '').trim()).filter(Boolean)].forEach((rawName) => {
      const key = normalizeOrgKey(rawName);
      if (!key) return;
      const existing = orgNameByKey.get(key);
      if (!existing || (key === 'traceu technologies' && rawName.toLowerCase() === 'traceu technologies')) {
        orgNameByKey.set(key, key === 'traceu technologies' ? 'TraceU Technologies' : rawName);
      }
    });

    return Array.from(orgNameByKey.entries())
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([key, orgName]) => {
        const orgApps = applications.filter((a) => normalizeOrgKey(a.job?.company) === key);
        const inPipeline = orgApps.filter((a) =>
          ['shortlisted', 'interview', 'selected', 'offered', 'hired'].includes(String(a.stage || '').toLowerCase())
        ).length;
        const newCount = orgApps.filter((a) => String(a.stage || '').toLowerCase() === 'applied').length;
        const internshipAppsCount = orgApps.filter((a) => String(a.job?.job_type || '').toLowerCase() === 'internship').length;
        const jobAppsCount = orgApps.length - internshipAppsCount;
        return {
          name: orgName,
          totalApplications: orgApps.length,
          inPipeline,
          newCount,
          jobAppsCount,
          internshipAppsCount
        };
      });
  }, [orgCompanies, applications]);

  // Filtered Applications
  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const skillQ = filterSkill.trim().toLowerCase();
    const eduQ = filterEducation.trim().toLowerCase();
    const now = Date.now();

    return applications.filter((a) => {
      const c = a.candidate || {};
      const j = a.job || {};
      if (!isHrPortal && selectedOrg && !orgMatches(j.company, selectedOrg)) {
        return false;
      }
      if (!isHrPortal && filterOrganization !== 'ALL' && !orgMatches(j.company, filterOrganization)) {
        return false;
      }
      if (q) {
        const haystack = `${c.name || ''} ${c.email || ''} ${c.skills || ''} ${j.title || ''} ${j.department || ''} ${j.company || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (skillQ && !String(c.skills || '').toLowerCase().includes(skillQ)) return false;
      if (eduQ && !`${c.education_degree || ''} ${c.education_school || ''}`.toLowerCase().includes(eduQ)) return false;
      if (filterLocation !== 'ALL' && c.location !== filterLocation) return false;
      if (!matchExperienceRange(c.experience, filterExperience)) return false;
      if (filterJob !== 'ALL' && Number(a.job_id) !== Number(filterJob)) return false;
      if (filterDepartment !== 'ALL' && j.department !== filterDepartment) return false;
      if (filterAppStatus !== 'ALL' && String(a.stage || '').toLowerCase() !== filterAppStatus) return false;
      if (filterRecruiter !== 'ALL') {
        if (filterRecruiter === 'UNASSIGNED' && a.assigned_recruiter) return false;
        if (filterRecruiter !== 'UNASSIGNED' && a.assigned_recruiter !== filterRecruiter) return false;
      }
      if (filterMinMatch !== 'ALL' && Number(a.match_score ?? 0) < Number(filterMinMatch)) return false;
      if (filterDateRange !== 'ALL' && a.applied_at) {
        const days = Number(filterDateRange);
        const appliedMs = new Date(a.applied_at).getTime();
        if (!Number.isNaN(appliedMs) && now - appliedMs > days * 24 * 60 * 60 * 1000) return false;
      }
      return true;
    });
  }, [
    applications,
    isHrPortal,
    selectedOrg,
    filterOrganization,
    searchQuery,
    filterSkill,
    filterEducation,
    filterLocation,
    filterExperience,
    filterJob,
    filterDepartment,
    filterAppStatus,
    filterRecruiter,
    filterMinMatch,
    filterDateRange
  ]);

  // Reset pagination when filters change
  useEffect(() => {
    setCandPage(0);
  }, [searchQuery, filterSkill, filterEducation, filterLocation, filterCandidateStatus, filterExperience, filterDuplicatesOnly]);

  useEffect(() => {
    setAppPage(0);
  }, [searchQuery, filterSkill, filterEducation, filterLocation, filterExperience, filterJob, filterDepartment, filterAppStatus, filterRecruiter, filterMinMatch, filterDateRange]);

  const paginatedCandidates = useMemo(() => {
    const start = candPage * candRowsPerPage;
    return filteredCandidates.slice(start, start + candRowsPerPage);
  }, [filteredCandidates, candPage, candRowsPerPage]);

  const paginatedApplications = useMemo(() => {
    const start = appPage * appRowsPerPage;
    return filteredApplications.slice(start, start + appRowsPerPage);
  }, [filteredApplications, appPage, appRowsPerPage]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilterSkill('');
    setFilterExperience('ALL');
    setFilterEducation('');
    setFilterLocation('ALL');
    setFilterCandidateStatus('ALL');
    setFilterDuplicatesOnly(false);
    setFilterJob('ALL');
    setFilterDepartment('ALL');
    setFilterOrganization('ALL');
    setFilterAppStatus('ALL');
    setFilterRecruiter('ALL');
    setFilterDateRange('ALL');
    setFilterMinMatch('ALL');
  };

  // Handlers
  const handleTabChange = (_, nextTab) => {
    setActiveTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleSaveCandidate = async (formData, resumeFile) => {
    setSavingCandidate(true);
    try {
      let savedCand;
      if (editingCandidate?.id) {
        const res = await updateCandidate(editingCandidate.id, formData);
        savedCand = res.data;
        if (resumeFile) {
          const upRes = await uploadCandidateResume(savedCand.id, resumeFile);
          savedCand = upRes.data || savedCand;
        }
        // Sync centralized candidate profile across both candidates & applications state
        setCandidates((prev) => prev.map((c) => (c.id === savedCand.id ? savedCand : c)));
        setApplications((prev) =>
          prev.map((a) => (a.candidate_id === savedCand.id ? { ...a, candidate: savedCand } : a))
        );
        showToast('Candidate profile updated successfully.');
      } else {
        const res = await createCandidate(formData);
        savedCand = res.data;
        if (resumeFile && savedCand?.id) {
          const upRes = await uploadCandidateResume(savedCand.id, resumeFile);
          savedCand = upRes.data || savedCand;
        }
        setCandidates((prev) => [savedCand, ...prev]);
        showToast('Candidate added successfully.');
      }
      setCandidateFormOpen(false);
      setEditingCandidate(null);
    } catch (err) {
      showToast(err?.message || 'Failed to save candidate.', 'error');
    } finally {
      setSavingCandidate(false);
    }
  };

  const handleUploadCandidateResume = async (candidate, file) => {
    setUploadingResume(true);
    try {
      const res = await uploadCandidateResume(candidate.id, file);
      const updated = res.data;
      if (updated) {
        setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setApplications((prev) =>
          prev.map((a) => (a.candidate_id === updated.id ? { ...a, candidate: updated } : a))
        );
      }
      showToast('Resume uploaded successfully.');
    } catch (err) {
      showToast(err?.message || 'Failed to upload resume.', 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleUploadAppResume = async (application, file) => {
    setUploadingResume(true);
    try {
      const res = await uploadApplicationResume(application.id, file);
      const updatedApp = res.data;
      if (updatedApp) {
        setApplications((prev) => prev.map((a) => (a.id === updatedApp.id ? updatedApp : a)));
        if (updatedApp.candidate) {
          setCandidates((prev) => prev.map((c) => (c.id === updatedApp.candidate.id ? updatedApp.candidate : c)));
        }
      }
      showToast('Resume uploaded successfully.');
    } catch (err) {
      showToast(err?.message || 'Failed to upload resume.', 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleToggleTalentPool = async (candidate) => {
    if (!candidate?.id) return;
    const nextVal = !candidate.in_talent_pool;
    try {
      const res = await updateCandidateStatus(candidate.id, { inTalentPool: nextVal });
      const updated = res.data;
      setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setApplications((prev) =>
        prev.map((a) => (a.candidate_id === updated.id ? { ...a, candidate: updated } : a))
      );
      showToast(nextVal ? `${candidate.name} added to Talent Pool.` : `${candidate.name} removed from Talent Pool.`);
    } catch (err) {
      showToast(err?.message || 'Failed to update Talent Pool status.', 'error');
    }
  };

  const handleMoveAppToTalentPool = async (app) => {
    if (!app?.id) return;
    if (app.candidate?.in_talent_pool) {
      await handleToggleTalentPool(app.candidate);
      return;
    }
    try {
      const res = await moveApplicationToTalentPool(app.id);
      const updatedApp = res.data;
      if (updatedApp?.candidate) {
        setCandidates((prev) => prev.map((c) => (c.id === updatedApp.candidate.id ? updatedApp.candidate : c)));
        setApplications((prev) =>
          prev.map((a) =>
            a.candidate_id === updatedApp.candidate.id ? { ...a, candidate: updatedApp.candidate } : a
          )
        );
      }
      showToast(`${app.candidate?.name || 'Candidate'} moved to Talent Pool.`);
    } catch (err) {
      showToast(err?.message || 'Failed to move candidate to Talent Pool.', 'error');
    }
  };

  const handleApplicationStageChange = async (app, nextStage) => {
    const performUpdate = async () => {
      try {
        const res = await updateApplicationStage(app.id, nextStage);
        const updated = res.data;
        setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        showToast(`Application moved to ${getStageLabel(nextStage)}.`);
      } catch (err) {
        showToast(err?.message || 'Failed to update stage.', 'error');
      }
    };

    if (nextStage === 'rejected') {
      setConfirmState({
        open: true,
        title: 'Reject Application',
        message: `Are you sure you want to reject ${app.candidate?.name || 'this candidate'} for ${app.job?.title || 'this job'}?`,
        confirmLabel: 'Reject Application',
        confirmColor: 'error',
        onConfirm: async () => {
          setConfirmLoading(true);
          await performUpdate();
          setConfirmLoading(false);
          setConfirmState((s) => ({ ...s, open: false }));
        }
      });
      return;
    }

    await performUpdate();
  };

  const handleSaveApplicationDetails = async (appId, payload) => {
    setSavingAppDetails(true);
    try {
      const res = await updateApplicationDetails(appId, payload);
      const updated = res.data;
      setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      showToast('Application details updated.');
    } catch (err) {
      showToast(err?.message || 'Failed to save application details.', 'error');
    } finally {
      setSavingAppDetails(false);
    }
  };

  const handleScheduleInterviewSubmit = async (payload) => {
    setSchedulingInterview(true);
    try {
      await scheduleInterview(payload);
      const stageRes = await updateApplicationStage(payload.applicationId, 'interview');
      const updated = stageRes.data;
      setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setInterviewApp(null);
      showToast('Interview scheduled and application moved to Interview stage.');
    } catch (err) {
      showToast(err?.message || 'Failed to schedule interview.', 'error');
    } finally {
      setSchedulingInterview(false);
    }
  };

  const handleCreateApplicationSubmit = async (payload) => {
    setCreatingApp(true);
    try {
      const res = await createApplication(payload);
      const created = res.data;
      setApplications((prev) => [created, ...prev]);
      setCreateAppCandidate(null);
      showToast('Application created and linked to candidate profile.');
    } catch (err) {
      showToast(err?.message || 'Failed to create application.', 'error');
    } finally {
      setCreatingApp(false);
    }
  };

  const handleDeleteCandidate = (candidate) => {
    setConfirmState({
      open: true,
      title: 'Delete Candidate',
      message: `Are you sure you want to delete ${candidate.name}? This will also remove their associated applications.`,
      confirmLabel: 'Delete Candidate',
      confirmColor: 'error',
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await deleteCandidate(candidate.id);
          setCandidates((prev) => prev.filter((c) => c.id !== candidate.id));
          setApplications((prev) => prev.filter((a) => a.candidate_id !== candidate.id));
          if (selectedCandidateId === candidate.id) setSelectedCandidateId(null);
          showToast('Candidate deleted.');
        } catch (err) {
          showToast(err?.message || 'Failed to delete candidate.', 'error');
        } finally {
          setConfirmLoading(false);
          setConfirmState((s) => ({ ...s, open: false }));
        }
      }
    });
  };

  const handleDeleteApplication = (app) => {
    setConfirmState({
      open: true,
      title: 'Delete Application',
      message: `Are you sure you want to delete the application from ${app.candidate?.name || 'this candidate'} for ${app.job?.title || 'this job'}?`,
      confirmLabel: 'Delete Application',
      confirmColor: 'error',
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await deleteApplication(app.id);
          setApplications((prev) => prev.filter((a) => a.id !== app.id));
          if (selectedApplicationId === app.id) setSelectedApplicationId(null);
          showToast('Application deleted.');
        } catch (err) {
          showToast(err?.message || 'Failed to delete application.', 'error');
        } finally {
          setConfirmLoading(false);
          setConfirmState((s) => ({ ...s, open: false }));
        }
      }
    });
  };

  const handleExport = () => {
    if (activeTab === 'candidates') {
      exportToCSV(
        `candidates-export-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Name', 'Email', 'Phone', 'Role', 'Skills', 'Qualification', 'Experience', 'Location', 'Status', 'Talent Pool'],
        filteredCandidates.map((c) => [
          c.id,
          c.name,
          c.email,
          c.phone,
          c.current_role,
          c.skills,
          c.education_degree,
          c.experience,
          c.location,
          getCandidateStatusLabel(c.status),
          c.in_talent_pool ? 'Yes' : 'No'
        ])
      );
      showToast(`Exported ${filteredCandidates.length} candidates to CSV.`);
    } else {
      exportToCSV(
        `applications-export-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Candidate Name', 'Email', 'Applied Job', 'Department', 'Experience', 'Applied Date', 'AI Match %', 'Stage', 'Assigned Recruiter'],
        filteredApplications.map((a) => [
          a.id,
          a.candidate?.name || '',
          a.candidate?.email || '',
          a.job?.title || '',
          a.job?.department || '',
          a.candidate?.experience || '',
          formatDate(a.applied_at),
          a.match_score ?? 0,
          getStageLabel(a.stage),
          a.assigned_recruiter || 'Unassigned'
        ])
      );
      showToast(`Exported ${filteredApplications.length} applications to CSV.`);
    }
  };

  const duplicateCount = duplicateMap.size;

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, maxWidth: '1600px', mx: 'auto' }}>
      {/* 1. Page Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            {mode === 'candidates' ? 'Candidates' : mode === 'applications' ? 'Applications' : 'Candidates & Applications'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {mode === 'candidates'
              ? 'Stores and manages all candidate profiles registered in TraceU Jobs, regardless of whether they have applied for a particular job.'
              : mode === 'applications'
                ? 'Manages candidates who have actually applied for specific job openings and tracks their recruitment stages.'
                : 'Manage candidate profiles, review job applications and track the recruitment process.'}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
          <Button
            variant="outlined"
            startIcon={<DownloadOutlined />}
            onClick={handleExport}
            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
          >
            Export
          </Button>
          {mode !== 'applications' && (
            <Button
              variant="contained"
              startIcon={<PlusOutlined />}
              onClick={() => {
                setEditingCandidate(null);
                setCandidateFormOpen(true);
              }}
              sx={{
                bgcolor: PRIMARY_PURPLE,
                '&:hover': { bgcolor: '#4309C7' },
                textTransform: 'none',
                borderRadius: '10px',
                fontWeight: 600,
                px: 2.25
              }}
            >
              Add Candidate
            </Button>
          )}
        </Stack>
      </Stack>

      {loadError && (
        <Alert
          severity="error"
          sx={{ mb: 2.5, borderRadius: '10px' }}
          action={
            <Button color="inherit" size="small" onClick={fetchAllData}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {/* 2. Dashboard Statistics */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {stats.map((item) => (
          <Grid key={item.label} size={{ xs: 6, sm: 4, lg: 2 }}>
            <Card
              variant="outlined"
              onClick={item.onClick}
              sx={{
                p: 2,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                borderRadius: '14px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': { borderColor: item.color, transform: 'translateY(-2px)', boxShadow: 2 }
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '10px',
                    bgcolor: item.bg,
                    color: item.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 17
                  }}
                >
                  {item.icon}
                </Box>
              </Stack>
              {loading ? (
                <Skeleton width={48} height={32} />
              ) : (
                <Typography variant="h4" sx={{ fontWeight: 800 }}>
                  {item.value}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mt: 0.25 }}>
                {item.label}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Organization-wise Summary Boxes for Admin Applications */}
      {activeTab === 'applications' && !isHrPortal && !selectedOrg && !viewAllOrgs ? (
        <Box>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1.5}
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                Applications by Organization ({appOrgSummaries.length})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Select an organization to view applicants for its jobs &amp; internships, or view all companies together.
              </Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={() => setViewAllOrgs(true)}
              sx={{
                textTransform: 'none',
                borderRadius: '10px',
                fontWeight: 600,
                borderColor: PRIMARY_PURPLE,
                color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE)
              }}
            >
              View All Companies ({applications.length})
            </Button>
          </Stack>

          <Grid container spacing={2.25}>
            {appOrgSummaries.map((org) => (
              <Grid key={org.name} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Card
                  variant="outlined"
                  onClick={() => {
                    setSelectedOrg(org.name);
                    setAppPage(0);
                  }}
                  sx={{
                    p: 2.5,
                    height: '100%',
                    borderRadius: '16px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: PRIMARY_PURPLE,
                      transform: 'translateY(-2px)',
                      boxShadow: '0 8px 24px rgba(83, 14, 240, 0.1)'
                    }
                  }}
                >
                  <Box>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: '12px',
                          bgcolor: 'rgba(83, 14, 240, 0.1)',
                          color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          flexShrink: 0
                        }}
                      >
                        <BankOutlined />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                          {org.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {org.newCount} new application{org.newCount === 1 ? '' : 's'}
                        </Typography>
                      </Box>
                    </Stack>

                    <Grid container spacing={1.5}>
                      <Grid size={{ xs: 6 }}>
                        <Box sx={{ p: 1.25, borderRadius: '10px', bgcolor: 'action.hover' }}>
                          <Typography variant="h5" sx={{ fontWeight: 800, color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE) }}>
                            {org.totalApplications}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                            Applications
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 6 }}>
                        <Box sx={{ p: 1.25, borderRadius: '10px', bgcolor: 'action.hover' }}>
                          <Typography variant="h5" sx={{ fontWeight: 800, color: (t) => (t.palette.mode === 'dark' ? '#34D399' : '#059669') }}>
                            {org.inPipeline}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                            In Pipeline
                          </Typography>
                        </Box>
                      </Grid>
                    </Grid>
                    <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                      <Chip size="small" label={`${org.jobAppsCount} Jobs`} sx={{ height: 22, fontSize: 11, fontWeight: 600 }} />
                      <Chip size="small" label={`${org.internshipAppsCount} Internships`} sx={{ height: 22, fontSize: 11, fontWeight: 600 }} />
                    </Stack>
                  </Box>

                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700, color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE) }}>
                      View Applications
                    </Typography>
                    <ArrowRightOutlined style={{ fontSize: 12, color: PRIMARY_PURPLE }} />
                  </Stack>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      ) : (
        <>
          {activeTab === 'applications' && !isHrPortal && (selectedOrg || viewAllOrgs) && (
            <Card
              variant="outlined"
              sx={{
                p: 2,
                mb: 2,
                borderRadius: '14px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ArrowLeftOutlined />}
                  onClick={() => {
                    setSelectedOrg(null);
                    setViewAllOrgs(false);
                    setFilterOrganization('ALL');
                    if (searchParams.get('org')) {
                      const next = new URLSearchParams(searchParams);
                      next.delete('org');
                      setSearchParams(next, { replace: true });
                    }
                  }}
                  sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                >
                  All Organizations
                </Button>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {selectedOrg || 'All Companies — Overall Applications'}
                </Typography>
              </Stack>
              <Chip
                size="small"
                label={`${filteredApplications.length} Applications`}
                sx={{ fontWeight: 700, bgcolor: 'rgba(83, 14, 240, 0.1)', color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE) }}
              />
            </Card>
          )}

          {/* Main Card: Tabs, Search, Filters & Table */}
          <Card variant="outlined" sx={{ borderRadius: '16px', overflow: 'hidden' }}>
        {/* Tabs + Search + Filter Toggle Bar */}
        <Box sx={{ px: 2.5, pt: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', lg: 'center' }}
            spacing={2}
            sx={{ pb: 1.5 }}
          >
            {isSingleMode ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {mode === 'candidates' ? 'All Registered Candidates' : 'Job Applications Pipeline'}
                </Typography>
                <Chip
                  size="small"
                  label={mode === 'candidates' ? filteredCandidates.length : filteredApplications.length}
                  sx={{ height: 22, fontSize: 11.5, fontWeight: 700, bgcolor: 'rgba(83, 14, 240, 0.1)', color: PRIMARY_PURPLE }}
                />
              </Stack>
            ) : (
              <Tabs
                value={activeTab}
                onChange={handleTabChange}
                sx={{
                  minHeight: 44,
                  '& .MuiTabs-indicator': { bgcolor: PRIMARY_PURPLE, height: 3, borderRadius: '3px 3px 0 0' },
                  '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: 14, minHeight: 44 }
                }}
              >
                <Tab
                  value="candidates"
                  label={
                    <Stack direction="row" spacing={1} alignItems="center">
                      <span>Candidates</span>
                      <Chip size="small" label={candidates.length} sx={{ height: 20, fontSize: 11, fontWeight: 700 }} />
                    </Stack>
                  }
                />
                <Tab
                  value="applications"
                  label={
                    <Stack direction="row" spacing={1} alignItems="center">
                      <span>Applications</span>
                      <Chip size="small" label={applications.length} sx={{ height: 20, fontSize: 11, fontWeight: 700 }} />
                    </Stack>
                  }
                />
              </Tabs>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
              <TextField
                size="small"
                placeholder="Search by name, email, skills or job title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ minWidth: { xs: '100%', sm: 310 }, '& .MuiOutlinedInput-root': { borderRadius: '10px', height: 40 } }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlined style={{ color: '#94A3B8' }} />
                    </InputAdornment>
                  )
                }}
              />
              <Button
                variant={showFilters ? 'contained' : 'outlined'}
                startIcon={<FilterOutlined />}
                onClick={() => setShowFilters((v) => !v)}
                sx={{
                  height: 40,
                  textTransform: 'none',
                  borderRadius: '10px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  ...(showFilters ? { bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' } } : {})
                }}
              >
                Filters
              </Button>
              {activeTab === 'candidates' && duplicateCount > 0 && (
                <Chip
                  icon={<WarningOutlined />}
                  label={`${duplicateCount} Duplicate${duplicateCount > 1 ? 's' : ''}`}
                  color={filterDuplicatesOnly ? 'warning' : 'default'}
                  variant={filterDuplicatesOnly ? 'filled' : 'outlined'}
                  onClick={() => setFilterDuplicatesOnly((v) => !v)}
                  sx={{ fontWeight: 600, cursor: 'pointer' }}
                />
              )}
            </Stack>
          </Stack>

          {/* 6. Advanced Filters Panel */}
          <Collapse in={showFilters}>
            <Box sx={{ py: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
              <Grid container spacing={1.5} alignItems="center">
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Skills"
                    placeholder="e.g. React, Python"
                    value={filterSkill}
                    onChange={(e) => setFilterSkill(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Select
                    fullWidth
                    size="small"
                    value={filterExperience}
                    onChange={(e) => setFilterExperience(e.target.value)}
                  >
                    <MenuItem value="ALL">All Experience</MenuItem>
                    <MenuItem value="0-1">0 – 1 yr</MenuItem>
                    <MenuItem value="1-3">1 – 3 yrs</MenuItem>
                    <MenuItem value="3-5">3 – 5 yrs</MenuItem>
                    <MenuItem value="5+">5+ yrs</MenuItem>
                  </Select>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Education"
                    placeholder="e.g. B.Tech, MBA"
                    value={filterEducation}
                    onChange={(e) => setFilterEducation(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Select fullWidth size="small" value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)}>
                    <MenuItem value="ALL">All Locations</MenuItem>
                    {locationOptions.map((loc) => (
                      <MenuItem key={loc} value={loc}>
                        {loc}
                      </MenuItem>
                    ))}
                  </Select>
                </Grid>

                {activeTab === 'candidates' ? (
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Select
                      fullWidth
                      size="small"
                      value={filterCandidateStatus}
                      onChange={(e) => setFilterCandidateStatus(e.target.value)}
                    >
                      <MenuItem value="ALL">All Candidate Statuses</MenuItem>
                      {CANDIDATE_STATUSES.map((s) => (
                        <MenuItem key={s.value} value={s.value}>
                          {s.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </Grid>
                ) : (
                  <>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select fullWidth size="small" value={filterAppStatus} onChange={(e) => setFilterAppStatus(e.target.value)}>
                        <MenuItem value="ALL">All Application Statuses</MenuItem>
                        {ALL_APPLICATION_STAGES.map((s) => (
                          <MenuItem key={s.value} value={s.value}>
                            {s.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    {!isHrPortal && !selectedOrg && (
                      <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                        <Select fullWidth size="small" value={filterOrganization} onChange={(e) => setFilterOrganization(e.target.value)}>
                          <MenuItem value="ALL">All Organizations</MenuItem>
                          {appOrgSummaries.map((o) => (
                            <MenuItem key={o.name} value={o.name}>
                              {o.name}
                            </MenuItem>
                          ))}
                        </Select>
                      </Grid>
                    )}
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select fullWidth size="small" value={filterJob} onChange={(e) => setFilterJob(e.target.value)}>
                        <MenuItem value="ALL">All Job Titles</MenuItem>
                        {jobOptions.map((j) => (
                          <MenuItem key={j.id} value={j.id}>
                            {j.title}
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select
                        fullWidth
                        size="small"
                        value={filterDepartment}
                        onChange={(e) => setFilterDepartment(e.target.value)}
                      >
                        <MenuItem value="ALL">All Departments</MenuItem>
                        {departmentOptions.map((d) => (
                          <MenuItem key={d} value={d}>
                            {d}
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select
                        fullWidth
                        size="small"
                        value={filterRecruiter}
                        onChange={(e) => setFilterRecruiter(e.target.value)}
                      >
                        <MenuItem value="ALL">All Recruiters</MenuItem>
                        <MenuItem value="UNASSIGNED">Unassigned</MenuItem>
                        {recruiters.map((r) => (
                          <MenuItem key={r} value={r}>
                            {r}
                          </MenuItem>
                        ))}
                      </Select>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select
                        fullWidth
                        size="small"
                        value={filterDateRange}
                        onChange={(e) => setFilterDateRange(e.target.value)}
                      >
                        <MenuItem value="ALL">All Application Dates</MenuItem>
                        <MenuItem value="7">Last 7 Days</MenuItem>
                        <MenuItem value="30">Last 30 Days</MenuItem>
                        <MenuItem value="90">Last 90 Days</MenuItem>
                      </Select>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Select
                        fullWidth
                        size="small"
                        value={filterMinMatch}
                        onChange={(e) => setFilterMinMatch(e.target.value)}
                      >
                        <MenuItem value="ALL">Any AI Match Score</MenuItem>
                        <MenuItem value="85">AI Match ≥ 85%</MenuItem>
                        <MenuItem value="70">AI Match ≥ 70%</MenuItem>
                        <MenuItem value="50">AI Match ≥ 50%</MenuItem>
                      </Select>
                    </Grid>
                  </>
                )}

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<ClearOutlined />}
                    onClick={clearAllFilters}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    Reset Filters
                  </Button>
                </Grid>
              </Grid>
            </Box>
          </Collapse>
        </Box>

        {/* Hidden input for quick row resume upload */}
        <input
          ref={rowResumeInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && rowResumeTarget) {
              handleUploadCandidateResume(rowResumeTarget, file);
            }
            e.target.value = '';
            setRowResumeTarget(null);
          }}
        />

        {/* 3. CANDIDATES TAB */}
        {activeTab === 'candidates' && (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="medium" sx={{ width: '100%', minWidth: 960, '& th, & td': { px: 1.25 } }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover', '& th': { fontWeight: 700, fontSize: 12.5 } }}>
                    <TableCell>Candidate</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Skills</TableCell>
                    <TableCell>Qualification &amp; Exp</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>Resume</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell colSpan={8}>
                          <Skeleton height={44} />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : paginatedCandidates.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 7 }}>
                        <TeamOutlined style={{ fontSize: 36, color: '#94A3B8', marginBottom: 8 }} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          No candidates found
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                          Try adjusting your search or filters, or add a new candidate profile.
                        </Typography>
                        <Button
                          variant="contained"
                          size="small"
                          startIcon={<PlusOutlined />}
                          onClick={() => {
                            setEditingCandidate(null);
                            setCandidateFormOpen(true);
                          }}
                          sx={{ bgcolor: PRIMARY_PURPLE, textTransform: 'none', borderRadius: '8px' }}
                        >
                          Add Candidate
                        </Button>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedCandidates.map((cand) => {
                      const skills = parseSkillsList(cand.skills);
                      const dups = duplicateMap.get(cand.id) || [];
                      const appCount = (applicationsByCandidate.get(cand.id) || []).length;
                      const st = String(cand.status || 'active').toLowerCase();
                      const stColor = CANDIDATE_STATUS_COLORS[st] || CANDIDATE_STATUS_COLORS.active;

                      return (
                        <TableRow
                          key={cand.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          onClick={() => setSelectedCandidateId(cand.id)}
                        >
                          <TableCell>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Avatar
                                src={cand.photo_url || undefined}
                                sx={{ width: 38, height: 38, bgcolor: PRIMARY_PURPLE, color: '#fff', fontSize: 13, fontWeight: 700 }}
                              >
                                {getInitials(cand.name)}
                              </Avatar>
                              <Box sx={{ minWidth: 0 }}>
                                <Stack direction="row" spacing={0.5} alignItems="center">
                                  <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                                    {cand.name}
                                  </Typography>
                                  {cand.in_talent_pool && (
                                    <Tooltip title="In Talent Pool">
                                      <StarFilled style={{ color: '#D97706', fontSize: 12 }} />
                                    </Tooltip>
                                  )}
                                  {dups.length > 0 && (
                                    <Tooltip title={`Potential duplicate (${dups.length})`}>
                                      <WarningOutlined style={{ color: '#EA580C', fontSize: 13 }} />
                                    </Tooltip>
                                  )}
                                </Stack>
                                <Typography variant="caption" color="text.secondary" noWrap>
                                  {cand.current_role || 'Candidate'} {appCount > 0 ? `• ${appCount} app${appCount > 1 ? 's' : ''}` : ''}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ minWidth: 0, maxWidth: 185 }}>
                              <Typography variant="body2" noWrap>
                                {cand.email}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                {cand.phone || '—'}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ maxWidth: 170 }}>
                              {skills.slice(0, 2).map((s) => (
                                <Chip key={s} size="small" label={s} sx={{ height: 22, fontSize: 11 }} />
                              ))}
                              {skills.length > 2 && (
                                <Chip size="small" variant="outlined" label={`+${skills.length - 2}`} sx={{ height: 22, fontSize: 11 }} />
                              )}
                              {skills.length === 0 && (
                                <Typography variant="caption" color="text.secondary">
                                  —
                                </Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ minWidth: 0, maxWidth: 155 }}>
                              <Typography variant="body2" noWrap>
                                {cand.education_degree || '—'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                {cand.experience || '—'}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" noWrap>
                              {cand.location || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            {cand.resume_name || cand.resume_url ? (
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <Tooltip title="Preview Resume">
                                  <IconButton size="small" onClick={() => setResumePreviewCandidate(cand)}>
                                    <FilePdfOutlined style={{ color: '#EF4444' }} />
                                  </IconButton>
                                </Tooltip>
                                {cand.resume_url && (
                                  <Tooltip title="Download Resume">
                                    <IconButton
                                      size="small"
                                      component="a"
                                      href={cand.resume_url}
                                      download={cand.resume_name || 'resume.pdf'}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <DownloadOutlined />
                                    </IconButton>
                                  </Tooltip>
                                )}
                              </Stack>
                            ) : (
                              <Tooltip title="Upload Resume">
                                <Button
                                  size="small"
                                  variant="text"
                                  startIcon={<UploadOutlined />}
                                  onClick={() => {
                                    setRowResumeTarget(cand);
                                    rowResumeInputRef.current?.click();
                                  }}
                                  sx={{ textTransform: 'none', fontSize: 11.5 }}
                                >
                                  Upload
                                </Button>
                              </Tooltip>
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={getCandidateStatusLabel(st)}
                              sx={{
                                height: 24,
                                fontSize: 11.5,
                                fontWeight: 600,
                                bgcolor: (t) => (t.palette.mode === 'dark' ? stColor.darkBg : stColor.bg),
                                color: (t) => (t.palette.mode === 'dark' ? stColor.darkColor : stColor.color),
                                border: '1px solid',
                                borderColor: (t) => (t.palette.mode === 'dark' ? 'transparent' : stColor.border)
                              }}
                            />
                          </TableCell>
                          <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                            <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                              <Tooltip title="View Profile">
                                <IconButton size="small" onClick={() => setSelectedCandidateId(cand.id)}>
                                  <EyeOutlined />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Edit Candidate">
                                <IconButton
                                  size="small"
                                  onClick={() => {
                                    setEditingCandidate(cand);
                                    setCandidateFormOpen(true);
                                  }}
                                >
                                  <EditOutlined />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title={cand.in_talent_pool ? 'Remove from Talent Pool' : 'Move to Talent Pool'}>
                                <IconButton
                                  size="small"
                                  color={cand.in_talent_pool ? 'warning' : 'default'}
                                  onClick={() => handleToggleTalentPool(cand)}
                                >
                                  {cand.in_talent_pool ? <StarFilled /> : <StarOutlined />}
                                </IconButton>
                              </Tooltip>
                              <IconButton
                                size="small"
                                onClick={(e) => {
                                  setCandMenuAnchor(e.currentTarget);
                                  setCandMenuTarget(cand);
                                }}
                              >
                                <MoreOutlined />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={filteredCandidates.length}
              page={candPage}
              onPageChange={(_, p) => setCandPage(p)}
              rowsPerPage={candRowsPerPage}
              onRowsPerPageChange={(e) => {
                setCandRowsPerPage(parseInt(e.target.value, 10));
                setCandPage(0);
              }}
              rowsPerPageOptions={[10, 25, 50, 100]}
            />
          </>
        )}

        {/* 4. APPLICATIONS TAB */}
        {activeTab === 'applications' && (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="medium" sx={{ width: '100%', minWidth: 960, '& th, & td': { px: 1.25 } }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover', '& th': { fontWeight: 700, fontSize: 12.5 } }}>
                    <TableCell>Candidate</TableCell>
                    <TableCell>Applied Job &amp; Dept</TableCell>
                    <TableCell>Experience</TableCell>
                    <TableCell>Applied Date</TableCell>
                    <TableCell>AI Match</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Recruiter</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell colSpan={8}>
                          <Skeleton height={44} />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : paginatedApplications.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 7 }}>
                        <SolutionOutlined style={{ fontSize: 36, color: '#94A3B8', marginBottom: 8 }} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          No applications found
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          No job applications match your current search or filter criteria.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedApplications.map((app) => {
                      const cand = app.candidate || {};
                      const job = app.job || {};
                      const stage = String(app.stage || 'applied').toLowerCase();
                      const stColor = STAGE_COLORS[stage] || STAGE_COLORS.applied;
                      const matchScore = Number(app.match_score ?? 0);

                      return (
                        <TableRow
                          key={app.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          onClick={() => setSelectedApplicationId(app.id)}
                        >
                          <TableCell>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Avatar
                                src={cand.photo_url || undefined}
                                sx={{ width: 36, height: 36, bgcolor: PRIMARY_PURPLE, color: '#fff', fontSize: 12.5, fontWeight: 700 }}
                              >
                                {getInitials(cand.name)}
                              </Avatar>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                                  {cand.name || 'Candidate'}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap>
                                  {cand.email || '—'}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ minWidth: 0, maxWidth: 210 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                {job.title || `Job #${app.job_id}`}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                {job.company ? `${job.company} • ` : ''}
                                {job.job_type === 'internship' ? 'Internship' : job.department || 'Job'}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" noWrap>
                              {cand.experience || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" noWrap>
                              {formatDate(app.applied_at)}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 110 }}>
                              <LinearProgress
                                variant="determinate"
                                value={Math.min(100, Math.max(0, matchScore))}
                                sx={{
                                  flex: 1,
                                  height: 6,
                                  borderRadius: 3,
                                  bgcolor: 'action.hover',
                                  '& .MuiLinearProgress-bar': {
                                    bgcolor: matchScore >= 80 ? '#10B981' : matchScore >= 60 ? '#F59E0B' : '#EF4444',
                                    borderRadius: 3
                                  }
                                }}
                              />
                              <Typography variant="caption" sx={{ fontWeight: 700, minWidth: 32 }}>
                                {matchScore}%
                              </Typography>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={getStageLabel(stage)}
                              sx={{
                                height: 24,
                                fontSize: 11.5,
                                fontWeight: 600,
                                bgcolor: (t) => (t.palette.mode === 'dark' ? stColor.darkBg : stColor.bg),
                                color: (t) => (t.palette.mode === 'dark' ? stColor.darkColor : stColor.color),
                                border: '1px solid',
                                borderColor: (t) => (t.palette.mode === 'dark' ? 'transparent' : stColor.border)
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" color={app.assigned_recruiter ? 'text.primary' : 'text.secondary'} noWrap>
                              {app.assigned_recruiter || 'Unassigned'}
                            </Typography>
                          </TableCell>
                          <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                            <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                              <Tooltip title="View Application Details">
                                <IconButton size="small" onClick={() => setSelectedApplicationId(app.id)}>
                                  <EyeOutlined />
                                </IconButton>
                              </Tooltip>
                              {stage !== 'shortlisted' && stage !== 'rejected' && (
                                <Tooltip title="Shortlist">
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => handleApplicationStageChange(app, 'shortlisted')}
                                  >
                                    <CheckCircleOutlined />
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title={cand.in_talent_pool ? 'Remove from Talent Pool' : 'Move to Talent Pool'}>
                                <IconButton
                                  size="small"
                                  color={cand.in_talent_pool ? 'warning' : 'default'}
                                  onClick={() => handleMoveAppToTalentPool(app)}
                                >
                                  {cand.in_talent_pool ? <StarFilled /> : <StarOutlined />}
                                </IconButton>
                              </Tooltip>
                              <IconButton
                                size="small"
                                onClick={(e) => {
                                  setAppMenuAnchor(e.currentTarget);
                                  setAppMenuTarget(app);
                                }}
                              >
                                <MoreOutlined />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={filteredApplications.length}
              page={appPage}
              onPageChange={(_, p) => setAppPage(p)}
              rowsPerPage={appRowsPerPage}
              onRowsPerPageChange={(e) => {
                setAppRowsPerPage(parseInt(e.target.value, 10));
                setAppPage(0);
              }}
              rowsPerPageOptions={[10, 25, 50, 100]}
            />
          </>
        )}
      </Card>
        </>
      )}

      {/* Candidate Row Context Menu */}
      <Menu anchorEl={candMenuAnchor} open={Boolean(candMenuAnchor)} onClose={() => setCandMenuAnchor(null)}>
        <MenuItem
          onClick={() => {
            setSelectedCandidateId(candMenuTarget?.id);
            setCandMenuAnchor(null);
          }}
        >
          <EyeOutlined style={{ marginRight: 8 }} /> View Full Profile
        </MenuItem>
        <MenuItem
          onClick={() => {
            setEditingCandidate(candMenuTarget);
            setCandidateFormOpen(true);
            setCandMenuAnchor(null);
          }}
        >
          <EditOutlined style={{ marginRight: 8 }} /> Edit Information
        </MenuItem>
        <MenuItem
          onClick={() => {
            setRowResumeTarget(candMenuTarget);
            rowResumeInputRef.current?.click();
            setCandMenuAnchor(null);
          }}
        >
          <UploadOutlined style={{ marginRight: 8 }} /> Upload Resume
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleToggleTalentPool(candMenuTarget);
            setCandMenuAnchor(null);
          }}
        >
          <StarOutlined style={{ marginRight: 8 }} />
          {candMenuTarget?.in_talent_pool ? 'Remove from Talent Pool' : 'Add to Talent Pool'}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setCreateAppCandidate(candMenuTarget);
            setCandMenuAnchor(null);
          }}
        >
          <PlusOutlined style={{ marginRight: 8 }} /> Apply to Job
        </MenuItem>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            handleDeleteCandidate(candMenuTarget);
            setCandMenuAnchor(null);
          }}
        >
          <DeleteOutlined style={{ marginRight: 8 }} /> Delete Candidate
        </MenuItem>
      </Menu>

      {/* Application Row Context Menu */}
      <Menu anchorEl={appMenuAnchor} open={Boolean(appMenuAnchor)} onClose={() => setAppMenuAnchor(null)}>
        <MenuItem
          onClick={() => {
            setSelectedApplicationId(appMenuTarget?.id);
            setAppMenuAnchor(null);
          }}
        >
          <EyeOutlined style={{ marginRight: 8 }} /> Edit &amp; View Details
        </MenuItem>
        {appMenuTarget && getNextStage(appMenuTarget.stage) && (
          <MenuItem
            onClick={() => {
              handleApplicationStageChange(appMenuTarget, getNextStage(appMenuTarget.stage));
              setAppMenuAnchor(null);
            }}
          >
            <ArrowRightOutlined style={{ marginRight: 8 }} /> Move to {getStageLabel(getNextStage(appMenuTarget.stage))}
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setInterviewApp(appMenuTarget);
            setAppMenuAnchor(null);
          }}
        >
          <CalendarOutlined style={{ marginRight: 8 }} /> Schedule Interview
        </MenuItem>
        {appMenuTarget?.candidate?.id && (
          <MenuItem
            onClick={() => {
              handleToggleTalentPool(appMenuTarget.candidate);
              setAppMenuAnchor(null);
            }}
          >
            <StarOutlined style={{ marginRight: 8 }} />
            {appMenuTarget.candidate.in_talent_pool ? 'Remove from Talent Pool' : 'Add to Talent Pool'}
          </MenuItem>
        )}
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            handleApplicationStageChange(appMenuTarget, 'rejected');
            setAppMenuAnchor(null);
          }}
        >
          <CloseCircleOutlined style={{ marginRight: 8 }} /> Reject Application
        </MenuItem>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            handleDeleteApplication(appMenuTarget);
            setAppMenuAnchor(null);
          }}
        >
          <DeleteOutlined style={{ marginRight: 8 }} /> Delete Application
        </MenuItem>
      </Menu>

      {/* Side Drawers */}
      <CandidateProfileDrawer
        open={Boolean(selectedCandidate)}
        onClose={() => setSelectedCandidateId(null)}
        candidate={selectedCandidate}
        applications={selectedCandidate ? applicationsByCandidate.get(selectedCandidate.id) || [] : []}
        duplicates={selectedCandidate ? duplicateMap.get(selectedCandidate.id) || [] : []}
        onEdit={(c) => {
          setEditingCandidate(c);
          setCandidateFormOpen(true);
        }}
        onUploadResume={handleUploadCandidateResume}
        onViewResume={(c) => setResumePreviewCandidate(c)}
        onToggleTalentPool={handleToggleTalentPool}
        onCreateApplication={(c) => setCreateAppCandidate(c)}
        onSelectApplication={(app) => {
          setSelectedCandidateId(null);
          setSelectedApplicationId(app.id);
        }}
        onSelectCandidate={(c) => setSelectedCandidateId(c.id)}
        uploadingResume={uploadingResume}
      />

      <ApplicationDetailsDrawer
        open={Boolean(selectedApplication)}
        onClose={() => setSelectedApplicationId(null)}
        application={selectedApplication}
        jobs={jobs}
        recruiters={recruiters}
        onStageChange={handleApplicationStageChange}
        onSaveDetails={handleSaveApplicationDetails}
        onScheduleInterview={(app) => setInterviewApp(app)}
        onToggleTalentPool={handleToggleTalentPool}
        onViewResume={(c) => setResumePreviewCandidate(c)}
        onUploadResume={handleUploadAppResume}
        onViewCandidateProfile={(c) => {
          setSelectedApplicationId(null);
          setSelectedCandidateId(c.id);
        }}
        savingDetails={savingAppDetails}
        uploadingResume={uploadingResume}
      />

      {/* Dialogs */}
      <CandidateFormDialog
        open={candidateFormOpen}
        onClose={() => {
          setCandidateFormOpen(false);
          setEditingCandidate(null);
        }}
        candidate={editingCandidate}
        existingCandidates={candidates}
        onSave={handleSaveCandidate}
        saving={savingCandidate}
      />

      <ScheduleInterviewDialog
        open={Boolean(interviewApp)}
        onClose={() => setInterviewApp(null)}
        application={interviewApp}
        onSubmit={handleScheduleInterviewSubmit}
        loading={schedulingInterview}
      />

      <CreateApplicationDialog
        open={Boolean(createAppCandidate)}
        onClose={() => setCreateAppCandidate(null)}
        candidate={createAppCandidate}
        jobs={jobs}
        onSubmit={handleCreateApplicationSubmit}
        loading={creatingApp}
      />

      <ConfirmActionDialog
        open={confirmState.open}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        confirmColor={confirmState.confirmColor}
        onConfirm={confirmState.onConfirm}
        loading={confirmLoading}
      />

      <FullScreenResumeDialog
        open={Boolean(resumePreviewCandidate)}
        onClose={() => setResumePreviewCandidate(null)}
        candidate={resumePreviewCandidate}
      />

      {/* Toast Snackbar */}
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ borderRadius: '10px' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

