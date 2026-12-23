import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Filter, Bookmark, BookmarkCheck, X, MapPin,
  Users, Award, ChevronDown, CheckCircle2, RefreshCw,
  ClipboardList, BarChart2, GraduationCap,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { apiFetch, type ApiError } from '../lib/api';
import { FLAG_POSITIONS } from '../lib/positions';
import {
  UPDATED_COLLEGE_PROGRAMS,
  UPDATED_SCHOLARSHIPS,
  DIVISION_FILTERS,
  STATE_FILTERS,
  CONFERENCE_FILTERS,
} from '../data/collegePrograms';

const DEMO_PROGRAMS: Program[] = UPDATED_COLLEGE_PROGRAMS.map((p) => ({
  id: p.id,
  name: p.name,
  city: p.city,
  state: p.state,
  division: p.division,
  conference: p.conference,
  hasScholarships: p.hasScholarships,
  programSize: p.programSize,
  coachId: p.coachId,
  athletesRecruited: p.athletesRecruited,
  winRecord: p.winRecord,
  tuitionInState: p.tuitionInState,
}));

interface Program {
  id: number;
  name: string;
  city: string;
  state: string;
  division: string;
  conference: string;
  hasScholarships: boolean;
  programSize: 'Small' | 'Medium' | 'Large';
  coachId: number | null;
  athletesRecruited: number;
  winRecord: string;
  tuitionInState: number;
}

interface Coach {
  id: number;
  name: string;
  title: string;
  school: string;
  sport: string;
  email: string;
  bio: string;
  recruitedAthletes: string[];
}

interface Scholarship {
  id: number;
  name: string;
  amount: number | null;
  deadline: string | null;
  requirements: string | null;
  category: string | null;
}

interface Application {
  id: number;
  programId: number;
  programName: string | null;
  programDivision: string | null;
  programState: string | null;
  position: string;
  note: string | null;
  status: string;
  createdAt: string;
}

interface Insights {
  totalViewsLast30d: number;
  uniqueCoachesLast30d: number;
  recentViews: { viewerName: string | null; viewerType: string; viewedAt: string }[];
}

const divisions     = [...DIVISION_FILTERS];
const stateOptions  = [...STATE_FILTERS];
const conferences   = [...CONFERENCE_FILTERS];
const sizes         = ['All', 'Small', 'Medium', 'Large'];
const positions     = FLAG_POSITIONS;

function ProgramAvatar({ name }: { name: string }) {
  return (
    <div style={{
      width: 48, height: 48, borderRadius: 12, background: 'rgba(139, 59, 255,0.12)',
      border: '1px solid rgba(139, 59, 255,0.25)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', flexShrink: 0,
    }}>
      <span style={{ fontFamily: 'Barlow Condensed, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#8B3BFF' }}>
        {name.split(' ').map(w => w[0]).slice(0, 2).join('')}
      </span>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="k-card" style={{ padding: '18px 18px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(255,255,255,0.04)' }} />
        <div style={{ flex: 1 }}>
          <div style={{ height: 13, width: '65%', borderRadius: 4, background: 'rgba(255,255,255,0.05)', marginBottom: 8 }} />
          <div style={{ height: 10, width: '40%', borderRadius: 4, background: 'rgba(255,255,255,0.04)' }} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        <div style={{ height: 20, width: 64, borderRadius: 4, background: 'rgba(255,255,255,0.04)' }} />
        <div style={{ height: 20, width: 52, borderRadius: 4, background: 'rgba(255,255,255,0.04)' }} />
      </div>
      <div style={{ height: 52, borderRadius: 8, background: 'rgba(255,255,255,0.03)', marginBottom: 12 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ height: 32, flex: 1, borderRadius: 7, background: 'rgba(255,255,255,0.04)' }} />
        <div style={{ height: 32, flex: 1, borderRadius: 7, background: 'rgba(255,255,255,0.04)' }} />
      </div>
    </div>
  );
}

export const Recruiting = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showNotification } = useNotifications();
  const { user, isAuthenticated } = useAuth();

  const [search, setSearch]               = useState(searchParams.get('q') || '');
  const [filterDiv, setFilterDiv]         = useState(searchParams.get('division') || 'All');
  const [filterState, setFilterState]     = useState(searchParams.get('state') || 'All');
  const [filterConf, setFilterConf]       = useState(searchParams.get('conference') || 'All');
  const [filterScholarship, setFilterScholarship] = useState(searchParams.get('scholarship') || 'All');
  const [filterSize, setFilterSize]       = useState(searchParams.get('size') || 'All');
  const [showFilters, setShowFilters]     = useState(false);
  const [activeTab, setActiveTab]         = useState<'browse' | 'saved' | 'scholarships' | 'applications' | 'insights'>('browse');

  const [programs, setPrograms]   = useState<Program[]>([]);
  const [loading, setLoading]     = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [savedSchools, setSavedSchools]       = useState<Set<number>>(new Set());
  const [appliedPrograms, setAppliedPrograms] = useState<Set<number>>(new Set());

  const [coachModal, setCoachModal] = useState<{ open: boolean; coach: Coach | null; program: Program | null }>({
    open: false, coach: null, program: null,
  });
  const [coachLoading, setCoachLoading] = useState(false);

  const [applyModal, setApplyModal] = useState<{ open: boolean; program: Program | null }>({
    open: false, program: null,
  });
  const [profile, setProfile] = useState<{ name: string; gradYear: string }>({ name: '', gradYear: '' });
  const [applyForm, setApplyForm] = useState({ position: '', note: '' });
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applySubmitted, setApplySubmitted]   = useState(false);

  // Coach modal compose state — setters referenced in openCoachModal
  const [_showMessageCompose, setShowMessageCompose] = useState(false);
  const [_messageText, setMessageText]               = useState('');

  // Scholarships tab
  const [scholarships, setScholarships]         = useState<Scholarship[]>([]);
  const [savedScholarshipIds, setSavedScholarshipIds] = useState<Set<number>>(new Set());
  const [scholarshipsLoading, setScholarshipsLoading] = useState(false);

  // Applications tab
  const [applications, setApplications]   = useState<Application[]>([]);
  const [appsLoading, setAppsLoading]     = useState(false);

  // Insights tab
  const [insights, setInsights]         = useState<Insights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  // Sync filters → URL params
  useEffect(() => {
    const p: Record<string, string> = {};
    if (search) p.q = search;
    if (filterDiv !== 'All') p.division = filterDiv;
    if (filterState !== 'All') p.state = filterState;
    if (filterConf !== 'All') p.conference = filterConf;
    if (filterScholarship !== 'All') p.scholarship = filterScholarship;
    if (filterSize !== 'All') p.size = filterSize;
    setSearchParams(p, { replace: true });
  }, [search, filterDiv, filterState, filterConf, filterScholarship, filterSize, setSearchParams]);

  const fetchPrograms = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterDiv !== 'All') params.set('division', filterDiv);
      if (filterState !== 'All') params.set('state', filterState);
      if (filterConf !== 'All') params.set('conference', filterConf);
      if (filterScholarship !== 'All') params.set('scholarship', filterScholarship);
      if (filterSize !== 'All') params.set('size', filterSize);
      const qs = params.toString();
      const res = await apiFetch<{ data: Program[] }>(`/api/programs${qs ? `?${qs}` : ''}`);
      const hasUnfilteredFullCatalog = !qs && Array.isArray(res?.data) && res.data.length >= 25;
      const hasFilteredMatch = Boolean(qs) && Array.isArray(res?.data) && res.data.length > 0;
      if (hasUnfilteredFullCatalog || hasFilteredMatch) {
        setPrograms(res.data);
      } else {
        const filtered = DEMO_PROGRAMS.filter(p => {
          const matchDiv = filterDiv === 'All' || p.division === filterDiv;
          const matchState = filterState === 'All' || p.state === filterState;
          const matchConf = filterConf === 'All' || p.conference.toLowerCase().includes(filterConf.toLowerCase());
          const matchSch = filterScholarship === 'All' || (filterScholarship === 'Yes' ? p.hasScholarships : !p.hasScholarships);
          const matchSize = filterSize === 'All' || p.programSize === filterSize;
          const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.city.toLowerCase().includes(search.toLowerCase()) || p.conference.toLowerCase().includes(search.toLowerCase());
          return matchDiv && matchState && matchConf && matchSch && matchSize && matchSearch;
        });
        setPrograms(filtered);
      }
    } catch {
      const filtered = DEMO_PROGRAMS.filter(p => {
        const matchDiv = filterDiv === 'All' || p.division === filterDiv;
        const matchState = filterState === 'All' || p.state === filterState;
        const matchConf = filterConf === 'All' || p.conference.toLowerCase().includes(filterConf.toLowerCase());
        const matchSch = filterScholarship === 'All' || (filterScholarship === 'Yes' ? p.hasScholarships : !p.hasScholarships);
        const matchSize = filterSize === 'All' || p.programSize === filterSize;
        const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.city.toLowerCase().includes(search.toLowerCase()) || p.conference.toLowerCase().includes(search.toLowerCase());
        return matchDiv && matchState && matchConf && matchSch && matchSize && matchSearch;
      });
      setPrograms(filtered);
      setLoadError(false);
    } finally {
      setLoading(false);
    }
  }, [search, filterDiv, filterState, filterConf, filterScholarship, filterSize]);

  // Debounced fetch on search/filter changes
  useEffect(() => {
    const t = setTimeout(fetchPrograms, 250);
    return () => clearTimeout(t);
  }, [fetchPrograms]);

  // Hydrate saved schools + applications + profile once authenticated
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    apiFetch<{ data: number[] }>('/api/athletes/me/saved-schools')
      .then(res => setSavedSchools(new Set(res.data)))
      .catch(() => {});
    apiFetch<{ data: { programId: number }[] }>('/api/programs/me/applications')
      .then(res => setAppliedPrograms(new Set(res.data.map(a => a.programId))))
      .catch(() => {});
    apiFetch<{ data: { name?: string; gradYear?: number; position?: string } }>(`/api/athletes/${user.id}`)
      .then(res => {
        setProfile({ name: res.data.name || user.name, gradYear: res.data.gradYear ? String(res.data.gradYear) : '' });
        if (res.data.position && positions.includes(res.data.position)) {
          setApplyForm(f => (f.position ? f : { ...f, position: res.data.position! }));
        }
      })
      .catch(() => setProfile({ name: user.name, gradYear: '' }));
  }, [isAuthenticated, user]);

  // Fetch scholarships when that tab is active
  useEffect(() => {
    if (activeTab !== 'scholarships') return;
    setScholarshipsLoading(true);
    Promise.all([
      apiFetch<{ data: Scholarship[] }>('/api/scholarships').then(r => {
        const rows = Array.isArray(r?.data) ? r.data : [];
        setScholarships(rows.length > 0 ? rows : UPDATED_SCHOLARSHIPS);
      }),
      isAuthenticated
        ? apiFetch<{ data: Scholarship[] }>('/api/scholarships/saved').then(r => setSavedScholarshipIds(new Set((r.data || []).map(s => s.id))))
        : Promise.resolve(),
    ]).catch(() => {
      setScholarships(UPDATED_SCHOLARSHIPS);
    }).finally(() => setScholarshipsLoading(false));
  }, [activeTab, isAuthenticated]);

  // Fetch applications when that tab is active
  useEffect(() => {
    if (activeTab !== 'applications' || !isAuthenticated) return;
    setAppsLoading(true);
    apiFetch<{ data: Application[] }>('/api/programs/me/applications')
      .then(r => setApplications(r.data))
      .catch(() => {})
      .finally(() => setAppsLoading(false));
  }, [activeTab, isAuthenticated]);

  // Fetch insights when that tab is active
  useEffect(() => {
    if (activeTab !== 'insights' || !isAuthenticated) return;
    setInsightsLoading(true);
    apiFetch<{ data: Insights }>('/api/athletes/me/insights')
      .then(r => setInsights(r.data))
      .catch(() => {})
      .finally(() => setInsightsLoading(false));
  }, [activeTab, isAuthenticated]);

  const toggleSaveScholarship = async (id: number) => {
    if (!isAuthenticated) { showNotification('error', 'Sign In Required', 'Log in to save scholarships'); return; }
    const isSaved = savedScholarshipIds.has(id);
    setSavedScholarshipIds(prev => { const n = new Set(prev); if (isSaved) n.delete(id); else n.add(id); return n; });
    try {
      if (isSaved) {
        await apiFetch(`/api/scholarships/${id}/save`, { method: 'DELETE' });
      } else {
        await apiFetch(`/api/scholarships/${id}/save`, { method: 'POST' });
      }
    } catch {
      setSavedScholarshipIds(prev => { const n = new Set(prev); if (isSaved) n.add(id); else n.delete(id); return n; });
    }
  };

  const deadlineIn = useMemo(() => (deadline: string | null) => {
    if (!deadline) return null;
    const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000);
    if (days < 0) return 'Expired';
    if (days === 0) return 'Today';
    return `${days}d`;
  }, []);

  const STATUS_COLOR: Record<string, string> = { pending: '#f59e0b', reviewed: '#3b82f6', accepted: '#22c55e', rejected: '#ef4444' };

  const savedPrograms   = programs.filter(p => savedSchools.has(p.id));
  const displayPrograms = activeTab === 'browse' ? programs : savedPrograms;

  const toggleSave = async (programId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      showNotification('error', 'Sign In Required', 'Log in to save schools to your list');
      return;
    }
    const isSaved = savedSchools.has(programId);
    setSavedSchools(prev => {
      const next = new Set(prev);
      if (isSaved) next.delete(programId); else next.add(programId);
      return next;
    });
    try {
      if (isSaved) {
        await apiFetch(`/api/athletes/me/saved-schools/${programId}`, { method: 'DELETE' });
      } else {
        await apiFetch('/api/athletes/me/saved-schools', {
          method: 'POST',
          body: JSON.stringify({ schoolId: programId }),
        });
      }
      showNotification('success', isSaved ? 'Removed' : 'Saved', isSaved ? 'School removed from your list' : 'School saved to your list');
    } catch {
      // Revert the optimistic update
      setSavedSchools(prev => {
        const next = new Set(prev);
        if (isSaved) next.add(programId); else next.delete(programId);
        return next;
      });
      showNotification('error', 'Something Went Wrong', 'Could not update your saved schools. Please try again.');
    }
  };

  const openCoachModal = async (program: Program, e: React.MouseEvent) => {
    e.stopPropagation();
    const currentTier = user?.subscriptionTier || 'free';
    if (!user || (user.role === 'athlete' && (currentTier === 'free' || currentTier === 'rookie'))) {
      showNotification('info', '👑 Athlete Pro Feature', 'Direct messaging with college coaching staff requires Athlete Pro ($19.99/mo).');
      navigate('/subscribe');
      return;
    }
    setCoachModal({ open: true, coach: null, program });
    setShowMessageCompose(false);
    setMessageText('');
    if (program.coachId) {
      setCoachLoading(true);
      try {
        const res = await apiFetch<{ data: Coach }>(`/api/coaches/${program.coachId}`);
        setCoachModal(m => (m.open ? { ...m, coach: res.data } : m));
      } catch {
        showNotification('error', 'Could Not Load Coach', 'Please try again in a moment.');
      } finally {
        setCoachLoading(false);
      }
    }
  };

  const closeCoachModal = () => {
    setCoachModal({ open: false, coach: null, program: null });
  };

  const openApplyModal = (program: Program, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      showNotification('error', 'Sign In Required', 'Log in to express interest in programs');
      return;
    }
    setApplyModal({ open: true, program });
    setApplySubmitted(false);
    setApplyForm(f => ({ ...f, note: '' }));
  };

  const closeApplyModal = () => {
    setApplyModal({ open: false, program: null });
    setApplySubmitted(false);
  };

  const submitApplication = async () => {
    if (!applyModal.program || !applyForm.position) return;
    setApplySubmitting(true);
    try {
      await apiFetch(`/api/programs/${applyModal.program.id}/applications`, {
        method: 'POST',
        body: JSON.stringify({ position: applyForm.position, note: applyForm.note }),
      });
      setAppliedPrograms(prev => new Set(prev).add(applyModal.program!.id));
      setApplySubmitted(true);
      showNotification('success', 'Interest Submitted!', `Your application to ${applyModal.program.name} has been sent`);
    } catch (err) {
      if ((err as ApiError).status === 409) {
        setAppliedPrograms(prev => new Set(prev).add(applyModal.program!.id));
        setApplySubmitted(true);
        showNotification('success', 'Already Applied', `You have already expressed interest in ${applyModal.program.name}`);
      } else {
        showNotification('error', 'Submission Failed', 'Could not submit your application. Please try again.');
      }
    } finally {
      setApplySubmitting(false);
    }
  };

  const sel: React.CSSProperties = {
    background: '#161616', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 8, padding: '8px 12px', color: '#ccc',
    fontSize: '0.8rem', outline: 'none', cursor: 'pointer', width: '100%',
  };

  const btnSecondary: React.CSSProperties = {
    background: 'rgba(139, 59, 255,0.1)', border: '1px solid rgba(139, 59, 255,0.2)',
    borderRadius: 7, color: '#8B3BFF', fontSize: '0.72rem', fontWeight: 700,
    padding: '8px 12px', cursor: 'pointer', letterSpacing: '0.05em', flex: 1,
    transition: 'all 0.15s',
  };

  const btnPrimary: React.CSSProperties = {
    background: '#8B3BFF', border: '1px solid #8B3BFF',
    borderRadius: 7, color: '#fff', fontSize: '0.72rem', fontWeight: 700,
    padding: '8px 12px', cursor: 'pointer', letterSpacing: '0.05em', flex: 1,
    transition: 'all 0.15s',
  };

  const overlayStyle: React.CSSProperties = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
  };

  const modalStyle: React.CSSProperties = {
    background: '#161616', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 16, padding: 28, width: '90%', maxWidth: 520,
    maxHeight: '88vh', overflowY: 'auto', position: 'relative',
  };

  const fieldLabel: React.CSSProperties = {
    display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em',
    textTransform: 'uppercase', color: '#444', marginBottom: 6,
  };

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Barlow Condensed, sans-serif', fontWeight: 800, fontSize: '2rem', textTransform: 'uppercase', color: '#fff', marginBottom: 4 }}>
          College Recruiting
        </h1>
        <p style={{ color: '#555', fontSize: '0.85rem' }}>Explore flag football programs, connect with coaches, and apply to schools</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap' }}>
        {([
          { key: 'browse',        label: 'Programs',         icon: <GraduationCap size={12} /> },
          { key: 'saved',         label: `Saved${savedSchools.size > 0 ? ` (${savedSchools.size})` : ''}`, icon: <Bookmark size={12} /> },
          { key: 'scholarships',  label: 'Scholarships',     icon: <Award size={12} /> },
          { key: 'applications',  label: 'My Applications',  icon: <ClipboardList size={12} /> },
          { key: 'insights',      label: 'Insights',         icon: <BarChart2 size={12} /> },
        ] as const).map(({ key, label, icon }) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            padding: '10px 14px', fontSize: '0.75rem', fontWeight: 700,
            letterSpacing: '0.05em', textTransform: 'uppercase',
            display: 'flex', alignItems: 'center', gap: 5,
            color: activeTab === key ? '#8B3BFF' : '#555',
            borderBottom: activeTab === key ? '2px solid #8B3BFF' : '2px solid transparent',
            transition: 'all 0.15s',
          }}>
            {icon} {label}
          </button>
        ))}
      </div>

      {/* Search + Filters — only shown for browse/saved tabs */}
      {(activeTab === 'browse' || activeTab === 'saved') && (
        <div className="k-card" style={{ padding: 16, marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#444', pointerEvents: 'none' }} />
              <input
                type="text" placeholder="Search programs, schools, conferences..."
                value={search} onChange={e => setSearch(e.target.value)}
                style={{ width: '100%', background: '#161616', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 12px 10px 36px', color: '#fff', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <button onClick={() => setShowFilters(!showFilters)} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: showFilters ? '#8B3BFF' : '#161616',
              border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8,
              padding: '10px 16px', color: showFilters ? '#fff' : '#888',
              fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
            }}>
              <Filter size={14} /> Filters
              <ChevronDown size={13} style={{ transform: showFilters ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
          </div>

          <AnimatePresence>
            {showFilters && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden' }}>
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 10 }}>
                    <div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', color: '#444', textTransform: 'uppercase', marginBottom: 5 }}>State</div>
                      <select value={filterState} onChange={e => setFilterState(e.target.value)} style={sel}>
                        {stateOptions.map(s => <option key={s} value={s}>{s === 'All' ? 'All States' : s}</option>)}
                      </select>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', color: '#444', textTransform: 'uppercase', marginBottom: 5 }}>Division</div>
                      <select value={filterDiv} onChange={e => setFilterDiv(e.target.value)} style={sel}>
                        {divisions.map(d => <option key={d} value={d}>{d === 'All' ? 'All Divisions' : d}</option>)}
                      </select>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', color: '#444', textTransform: 'uppercase', marginBottom: 5 }}>Conference</div>
                      <select value={filterConf} onChange={e => setFilterConf(e.target.value)} style={sel}>
                        {conferences.map(c => <option key={c} value={c}>{c === 'All' ? 'All Conferences' : c}</option>)}
                      </select>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', color: '#444', textTransform: 'uppercase', marginBottom: 5 }}>Scholarships</div>
                      <select value={filterScholarship} onChange={e => setFilterScholarship(e.target.value)} style={sel}>
                        <option value="All">Any</option>
                        <option value="Yes">Available</option>
                        <option value="No">Not Available</option>
                      </select>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', color: '#444', textTransform: 'uppercase', marginBottom: 5 }}>Program Size</div>
                      <select value={filterSize} onChange={e => setFilterSize(e.target.value)} style={sel}>
                        {sizes.map(s => <option key={s} value={s}>{s === 'All' ? 'All Sizes' : s}</option>)}
                      </select>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <button onClick={() => { setFilterDiv('All'); setFilterState('All'); setFilterConf('All'); setFilterScholarship('All'); setFilterSize('All'); setSearch(''); }}
                        style={{ ...sel, width: '100%', color: '#555', textAlign: 'center', letterSpacing: '0.04em' }}>
                        Clear All
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Results meta — only for program tabs */}
      {(activeTab === 'browse' || activeTab === 'saved') && (
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <span style={{ fontSize: '0.78rem', color: '#555' }}>
          {loading ? 'Loading programs...' : (
            <>Showing <span style={{ color: '#ccc', fontWeight: 600 }}>{displayPrograms.length}</span>{' '}
            {activeTab === 'browse' ? 'programs' : 'saved schools'}</>
          )}
        </span>
        {activeTab === 'browse' && (
          <span style={{ fontSize: '0.78rem', color: '#555' }}>
            {savedSchools.size} saved · {appliedPrograms.size} applied
          </span>
        )}
      </div>
      )}

      {/* Program list — only for browse/saved tabs */}
      {(activeTab === 'browse' || activeTab === 'saved') && (<>

      {/* Load error */}
      {loadError && !loading && (
        <div style={{ textAlign: 'center', padding: '56px 0', color: '#444' }}>
          <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>Could not load programs</div>
          <div style={{ fontSize: '0.85rem', marginBottom: 20 }}>Check your connection and try again</div>
          <button onClick={fetchPrograms}
            style={{ ...btnSecondary, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 20px' }}>
            <RefreshCw size={13} /> RETRY
          </button>
        </div>
      )}

      {/* Program Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
        {loading && !loadError && Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} />)}
        {!loading && !loadError && displayPrograms.map((program, i) => {
          const isSaved   = savedSchools.has(program.id);
          const isApplied = appliedPrograms.has(program.id);

          return (
            <motion.div key={program.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className="k-card-hover" style={{ padding: '18px 18px 14px', position: 'relative' }}>

              {/* Save button */}
              <button onClick={e => toggleSave(program.id, e)} style={{
                position: 'absolute', top: 14, right: 14, background: 'none', border: 'none',
                cursor: 'pointer', color: isSaved ? '#8B3BFF' : '#333', padding: 4, transition: 'color 0.15s',
              }}>
                {isSaved
                  ? <BookmarkCheck size={16} fill="#8B3BFF" />
                  : <Bookmark size={16} />}
              </button>

              {/* School header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <ProgramAvatar name={program.name} />
                <div style={{ flex: 1, minWidth: 0, paddingRight: 28 }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff', lineHeight: 1.2 }}>{program.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                    <MapPin size={11} color="#444" />
                    <span style={{ fontSize: '0.72rem', color: '#555' }}>{program.city}, {program.state}</span>
                  </div>
                </div>
              </div>

              {/* Badges row */}
              <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
                <span style={{ background: 'rgba(139, 59, 255,0.1)', color: '#8B3BFF', fontSize: '0.68rem', fontWeight: 700, padding: '3px 8px', borderRadius: 4, letterSpacing: '0.06em' }}>
                  {program.division}
                </span>
                <span style={{ background: 'rgba(255,255,255,0.05)', color: '#888', fontSize: '0.68rem', fontWeight: 600, padding: '3px 8px', borderRadius: 4 }}>
                  {program.conference}
                </span>
                {program.hasScholarships && (
                  <span style={{ background: 'rgba(139, 59, 255,0.08)', color: '#8B3BFF', fontSize: '0.68rem', fontWeight: 700, padding: '3px 8px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3 }}>
                    <Award size={10} /> Scholarship
                  </span>
                )}
              </div>

              {/* Stats row */}
              <div style={{ display: 'flex', background: '#0d0d0d', borderRadius: 8, overflow: 'hidden', marginBottom: 12, border: '1px solid rgba(255,255,255,0.04)' }}>
                {[
                  { label: 'Record', value: program.winRecord },
                  { label: 'Roster', value: `${program.athletesRecruited}` },
                  { label: 'Tuition', value: program.tuitionInState ? `$${program.tuitionInState.toLocaleString()}` : 'N/A' },
                  { label: 'Size', value: program.programSize },
                ].map(({ label, value }, idx, arr) => (
                  <div key={label} style={{ flex: 1, padding: '9px 6px', textAlign: 'center', borderRight: idx < arr.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#444', marginBottom: 2 }}>{label}</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#ddd' }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={e => openCoachModal(program, e)}
                  style={btnSecondary}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139, 59, 255,0.2)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139, 59, 255,0.1)'; }}>
                  VIEW COACH
                </button>
                <button
                  onClick={e => isApplied ? undefined : openApplyModal(program, e)}
                  style={isApplied
                    ? { ...btnSecondary, color: '#555', borderColor: 'rgba(255,255,255,0.08)', cursor: 'default', background: 'rgba(255,255,255,0.03)' }
                    : btnPrimary}
                  onMouseEnter={e => { if (!isApplied) e.currentTarget.style.background = '#e64a1f'; }}
                  onMouseLeave={e => { if (!isApplied) e.currentTarget.style.background = '#8B3BFF'; }}>
                  {isApplied ? (
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                      <CheckCircle2 size={12} /> APPLIED
                    </span>
                  ) : 'APPLY'}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Empty state */}
      {!loading && !loadError && displayPrograms.length === 0 && (
        <div style={{ textAlign: 'center', padding: '64px 0', color: '#444' }}>
          <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>
            {activeTab === 'saved' ? 'No saved schools yet' : 'No programs found'}
          </div>
          <div style={{ fontSize: '0.85rem' }}>
            {activeTab === 'saved' ? 'Bookmark programs to save them here' : 'Try adjusting your filters'}
          </div>
        </div>
      )}

      </>)}

      {/* ── Scholarships Tab ────────────────────────────────────── */}
      {activeTab === 'scholarships' && (
        <div>
          {scholarshipsLoading && <div style={{ color: '#444', textAlign: 'center', padding: '48px 0' }}>Loading scholarships…</div>}
          {!scholarshipsLoading && scholarships.length === 0 && (
            <div style={{ textAlign: 'center', padding: '64px 0', color: '#444' }}>
              <Award size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.2rem', fontWeight: 700 }}>No scholarships yet</div>
              <div style={{ fontSize: '0.82rem', marginTop: 6 }}>Check back soon — the admin team adds new scholarships regularly.</div>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
            {scholarships.map(s => {
              const isSaved = savedScholarshipIds.has(s.id);
              const daysLeft = deadlineIn(s.deadline);
              return (
                <div key={s.id} className="k-card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>{s.name}</div>
                      {s.category && <span style={{ background: 'rgba(139, 59, 255,0.1)', color: '#8B3BFF', fontSize: '0.6rem', fontWeight: 700, padding: '2px 7px', borderRadius: 4 }}>{s.category}</span>}
                    </div>
                    {s.amount && <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#8B3BFF', marginBottom: 4 }}>${s.amount.toLocaleString()}</div>}
                    {s.requirements && <div style={{ fontSize: '0.75rem', color: '#888', lineHeight: 1.5 }}>{s.requirements}</div>}
                  </div>
                  <div style={{ flexShrink: 0, textAlign: 'right' }}>
                    {daysLeft && (
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, color: daysLeft === 'Expired' ? '#ef4444' : daysLeft === 'Today' ? '#f59e0b' : '#888', marginBottom: 8 }}>
                        {daysLeft === 'Expired' ? 'Expired' : daysLeft === 'Today' ? 'Due today' : `${daysLeft} left`}
                      </div>
                    )}
                    <button onClick={() => toggleSaveScholarship(s.id)} style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: isSaved ? '#8B3BFF' : '#333', padding: 4,
                    }}>
                      {isSaved ? <BookmarkCheck size={18} fill="#8B3BFF" /> : <Bookmark size={18} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Updated Scholarship-Offering Schools Directory */}
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontWeight: 800, fontSize: '1.1rem', textTransform: 'uppercase', color: '#fff' }}>
                Updated Schools Offering Flag Football Scholarships ({UPDATED_COLLEGE_PROGRAMS.filter(c => c.hasScholarships).length})
              </div>
              <span style={{ fontSize: '0.72rem', color: '#666' }}>NCAA DI · NCAA DII · NAIA · NJCAA</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
              {UPDATED_COLLEGE_PROGRAMS.filter(c => c.hasScholarships).map(school => (
                <div key={school.id} className="k-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#f4f4f2' }}>{school.name}</span>
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#8B3BFF', background: 'rgba(139,59,255,0.12)', padding: '2px 7px', borderRadius: 4, flexShrink: 0 }}>{school.division}</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#777' }}>{school.city}, {school.state} · {school.conference}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── My Applications Tab ─────────────────────────────────── */}
      {activeTab === 'applications' && (
        <div>
          {!isAuthenticated && (
            <div style={{ textAlign: 'center', padding: '64px 0', color: '#444' }}>
              <ClipboardList size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.2rem', fontWeight: 700 }}>Sign in to view applications</div>
            </div>
          )}
          {isAuthenticated && appsLoading && <div style={{ color: '#444', textAlign: 'center', padding: '48px 0' }}>Loading…</div>}
          {isAuthenticated && !appsLoading && applications.length === 0 && (
            <div style={{ textAlign: 'center', padding: '64px 0', color: '#444' }}>
              <ClipboardList size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.2rem', fontWeight: 700 }}>No applications yet</div>
              <div style={{ fontSize: '0.82rem', marginTop: 6 }}>Express interest in a program from the Programs tab.</div>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {applications.map(app => (
              <div key={app.id} className="k-card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>{app.programName ?? `Program #${app.programId}`}</div>
                  <div style={{ fontSize: '0.72rem', color: '#555', marginTop: 2 }}>
                    {[app.programDivision, app.programState].filter(Boolean).join(' · ')} · {app.position}
                  </div>
                  {app.note && <div style={{ fontSize: '0.72rem', color: '#444', marginTop: 4, fontStyle: 'italic' }}>"{app.note}"</div>}
                </div>
                <div style={{ flexShrink: 0, textAlign: 'right' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: STATUS_COLOR[app.status] ?? '#888', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                    {app.status}
                  </div>
                  <div style={{ fontSize: '0.6rem', color: '#333' }}>{new Date(app.createdAt).toLocaleDateString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Insights Tab ────────────────────────────────────────── */}
      {activeTab === 'insights' && (
        <div>
          {!isAuthenticated && (
            <div style={{ textAlign: 'center', padding: '64px 0', color: '#444' }}>
              <BarChart2 size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.2rem', fontWeight: 700 }}>Sign in to view your insights</div>
            </div>
          )}
          {isAuthenticated && insightsLoading && <div style={{ color: '#444', textAlign: 'center', padding: '48px 0' }}>Loading insights…</div>}
          {isAuthenticated && !insightsLoading && insights && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
                {[
                  { label: 'Profile Views (30d)', value: insights.totalViewsLast30d },
                  { label: 'Unique Coaches (30d)', value: insights.uniqueCoachesLast30d },
                ].map(({ label, value }) => (
                  <div key={label} className="k-card" style={{ padding: '20px 18px' }}>
                    <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '2.2rem', fontWeight: 900, color: '#8B3BFF' }}>{value}</div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>{label}</div>
                  </div>
                ))}
              </div>
              {insights.recentViews.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#444', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Recent Activity</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {insights.recentViews.map((v, i) => (
                      <div key={i} className="k-card" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: '#ccc', fontWeight: 600 }}>{v.viewerName ?? 'A coach'} viewed your profile</div>
                        <div style={{ fontSize: '0.62rem', color: '#444' }}>{new Date(v.viewedAt).toLocaleDateString()}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {insights.recentViews.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: '#444', fontSize: '0.85rem' }}>
                  No coach views yet. Keep building your profile to get noticed.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Coach Profile Modal ─────────────────────────────────── */}
      <AnimatePresence>
        {coachModal.open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={overlayStyle} onClick={closeCoachModal}>
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              style={modalStyle} onClick={e => e.stopPropagation()}>

              {/* Close */}
              <button onClick={closeCoachModal} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#555', padding: 4 }}>
                <X size={18} />
              </button>

              {coachLoading ? (
                <div style={{ textAlign: 'center', padding: '48px 0' }}>
                  <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', margin: '0 auto 16px' }} />
                  <div style={{ height: 14, width: 160, borderRadius: 4, background: 'rgba(255,255,255,0.05)', margin: '0 auto 8px' }} />
                  <div style={{ height: 10, width: 100, borderRadius: 4, background: 'rgba(255,255,255,0.04)', margin: '0 auto' }} />
                </div>
              ) : coachModal.coach ? (
                <>
                  {/* Coach header */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
                    <img
                      src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(coachModal.coach.name)}`}
                      alt={coachModal.coach.name}
                      style={{ width: 56, height: 56, borderRadius: '50%', background: '#1c1c1c', flexShrink: 0 }}
                    />
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{coachModal.coach.name}</div>
                      <div style={{ fontSize: '0.78rem', color: '#8B3BFF', fontWeight: 600, marginTop: 2 }}>{coachModal.coach.title}</div>
                      <div style={{ fontSize: '0.72rem', color: '#555', marginTop: 2 }}>{coachModal.coach.school} · {coachModal.coach.sport}</div>
                    </div>
                  </div>

                  {/* Bio */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#444', marginBottom: 6 }}>About</div>
                    <p style={{ fontSize: '0.8rem', color: '#888', lineHeight: 1.6, margin: 0 }}>{coachModal.coach.bio}</p>
                  </div>

                  {/* Recruited athletes */}
                  {coachModal.coach.recruitedAthletes.length > 0 && (
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#444', marginBottom: 8 }}>Recent Recruits</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {coachModal.coach.recruitedAthletes.map((a, i) => (
                          <span key={i} style={{ background: 'rgba(255,255,255,0.05)', color: '#888', fontSize: '0.7rem', padding: '4px 10px', borderRadius: 20 }}>{a}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Message compose */}
                  {/* Modal actions */}
                  <div style={{ display: 'flex', gap: 8 }}>
                    {coachModal.program && (
                      <button
                        onClick={e => { const prog = coachModal.program!; closeCoachModal(); openApplyModal(prog, e); }}
                        disabled={appliedPrograms.has(coachModal.program.id)}
                        style={appliedPrograms.has(coachModal.program.id)
                          ? { ...btnSecondary, color: '#555', borderColor: 'rgba(255,255,255,0.08)', cursor: 'default', background: 'rgba(255,255,255,0.03)' }
                          : btnPrimary}
                        onMouseEnter={e => { if (!appliedPrograms.has(coachModal.program!.id)) e.currentTarget.style.background = '#e64a1f'; }}
                        onMouseLeave={e => { if (!appliedPrograms.has(coachModal.program!.id)) e.currentTarget.style.background = '#8B3BFF'; }}>
                        {appliedPrograms.has(coachModal.program.id)
                          ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}><CheckCircle2 size={12} /> APPLIED</span>
                          : 'APPLY NOW'}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                /* No coach assigned */
                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                  <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                    <Users size={22} color="#444" />
                  </div>
                  <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.1rem', fontWeight: 700, color: '#555', marginBottom: 6 }}>No Coach Assigned</div>
                  <p style={{ fontSize: '0.8rem', color: '#444', margin: 0 }}>This program has not yet listed a coach. Check back later or apply directly.</p>
                  {coachModal.program && (
                    <button
                      onClick={e => { const prog = coachModal.program!; closeCoachModal(); openApplyModal(prog, e); }}
                      style={{ ...btnPrimary, marginTop: 20, display: 'inline-block', flex: 'none' }}>
                      APPLY ANYWAY
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Apply / Express Interest Modal ─────────────────────── */}
      <AnimatePresence>
        {applyModal.open && applyModal.program && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={overlayStyle} onClick={closeApplyModal}>
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              style={modalStyle} onClick={e => e.stopPropagation()}>

              <button onClick={closeApplyModal} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: '#555', padding: 4 }}>
                <X size={18} />
              </button>

              {applySubmitted ? (
                /* Success state */
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(139, 59, 255,0.12)', border: '1px solid rgba(139, 59, 255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                    <CheckCircle2 size={26} color="#8B3BFF" />
                  </div>
                  <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: '#fff', marginBottom: 6, textTransform: 'uppercase' }}>Interest Submitted!</div>
                  <p style={{ fontSize: '0.82rem', color: '#888', margin: '0 0 24px', lineHeight: 1.5 }}>
                    Your application to <span style={{ color: '#fff', fontWeight: 600 }}>{applyModal.program.name}</span> has been received. The coaching staff will be in touch.
                  </p>
                  <button onClick={closeApplyModal} style={{ ...btnPrimary, flex: 'none', display: 'inline-block', padding: '10px 28px' }}>
                    DONE
                  </button>
                </div>
              ) : (
                /* Form — identity comes from the athlete's profile, not free text */
                <>
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8B3BFF', marginBottom: 4 }}>Express Interest</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>{applyModal.program.name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#555', marginTop: 2 }}>{applyModal.program.division} · {applyModal.program.conference}</div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={fieldLabel}>Applying As</label>
                        <div style={{ background: '#0d0d0d', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 12px', color: '#ccc', fontSize: '0.85rem' }}>
                          {profile.name || user?.name}
                        </div>
                      </div>
                      <div>
                        <label style={fieldLabel}>Grad Year</label>
                        <div style={{ background: '#0d0d0d', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 12px', color: profile.gradYear ? '#ccc' : '#555', fontSize: '0.85rem' }}>
                          {profile.gradYear || 'Not set on profile'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label style={fieldLabel}>Position <span style={{ color: '#8B3BFF' }}>*</span></label>
                      <select value={applyForm.position} onChange={e => setApplyForm(f => ({ ...f, position: e.target.value }))}
                        style={{ ...sel, width: '100%', padding: '10px 12px', color: applyForm.position ? '#fff' : '#555' }}>
                        <option value="">Select...</option>
                        {positions.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>

                    <div>
                      <label style={fieldLabel}>Note to Coach <span style={{ color: '#555', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optional)</span></label>
                      <textarea
                        value={applyForm.note}
                        onChange={e => setApplyForm(f => ({ ...f, note: e.target.value }))}
                        placeholder="Tell the coach why you're interested in their program..."
                        rows={3}
                        style={{ width: '100%', background: '#0d0d0d', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: '0.82rem', outline: 'none', resize: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
                    <button onClick={closeApplyModal} style={{ ...btnSecondary, flex: '0 0 auto', padding: '10px 20px' }}>
                      Cancel
                    </button>
                    <button
                      onClick={submitApplication}
                      disabled={applySubmitting || !applyForm.position}
                      style={{ ...btnPrimary, flex: 1, opacity: (applySubmitting || !applyForm.position) ? 0.5 : 1, cursor: (applySubmitting || !applyForm.position) ? 'not-allowed' : 'pointer' }}>
                      {applySubmitting ? 'Submitting...' : 'SUBMIT INTEREST'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
