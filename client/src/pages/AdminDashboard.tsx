import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Users, Shield, Clock, CreditCard, BarChart2, AlertTriangle,
  DollarSign, CheckCircle2, Trash2, RefreshCw, LogOut, UserCheck,
  Search, Lock, Plus, XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FLAME = '#8B3BFF';
const LINE = 'rgba(255,255,255,0.07)';
const MUTED = '#8a8a86';
const MUTED_2 = '#5a5a56';
const DISP = "'Barlow Condensed', sans-serif";

type AdminTab = 'overview' | 'verifications' | 'users' | 'admins';
type UserRoleFilter = 'player' | 'coach' | 'parent';

type Stats = {
  totalAthletes: number;
  totalCoaches: number;
  pendingVerifications: number;
  messagesToday: number;
  newSignupsThisWeek: number;
  activeSubscriptions: number;
};

type FinancialPayment = {
  id: number;
  playerId: number | null;
  playerName: string | null;
  playerEmail: string | null;
  amount: number;
  currency: string | null;
  status: string;
  paymentMethod: string | null;
  paymentType: string | null;
  description: string | null;
  paidAt: string | null;
  createdAt: string | null;
};

type FinancialInvoice = {
  id: number;
  playerId: number | null;
  playerName: string | null;
  invoiceNumber: string;
  amount: number;
  tax: number | null;
  total: number;
  status: string;
  dueDate: string | null;
  paidAt: string | null;
};

type FinancialsData = {
  totalRevenueCents: number;
  pendingAmountCents: number;
  monthlyRecurringCents: number;
  activeSubscriptionsCount: number;
  stripeConfigured: boolean;
  tierBreakdown: { tier: string | null; count: number }[];
  recentPayments: FinancialPayment[];
  invoices: FinancialInvoice[];
};

type PendingCoach = {
  id: number;
  name: string | null;
  email: string;
  university: string | null;
  division: string | null;
  verificationNote: string | null;
};

type ParentStatSubmission = {
  id: number;
  playerId: number | null;
  athleteName: string | null;
  athleteEmail: string | null;
  school: string | null;
  season: string | null;
  passingYards: number | null;
  passingTds: number | null;
  fortyYardDash: string | null;
  maxPrepsUrl: string | null;
  status: string | null;
  submittedAt: string | null;
};

type UserRow = {
  id: number;
  name: string | null;
  email: string;
  position?: string | null;
  state?: string | null;
  university?: string | null;
  division?: string | null;
  verifiedStatus?: boolean | null;
  verificationStatus?: string | null;
  subscriptionTier?: string | null;
  diamondOverride?: boolean | null;
  createdAt?: string | null;
};

type AdminAccount = {
  id: number;
  email: string;
  role: string;
  isRootAdmin: boolean;
};

function fmtUsd(cents: number | null | undefined): string {
  const safe = Number(cents ?? 0) / 100;
  return safe.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function fmtDate(raw: string | null | undefined): string {
  if (!raw) return '—';
  try {
    return new Date(raw).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return raw;
  }
}

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user, token: ctxToken, logout } = useAuth();
  const token = ctxToken || localStorage.getItem('token') || '';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [financials, setFinancials] = useState<FinancialsData | null>(null);
  const [pendingCoaches, setPendingCoaches] = useState<PendingCoach[]>([]);
  const [statSubmissions, setStatSubmissions] = useState<ParentStatSubmission[]>([]);
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('player');
  const [userSearch, setUserSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [isRootAdmin, setIsRootAdmin] = useState<boolean>(Boolean(user?.isRootAdmin));
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const authHeaders = useCallback(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }), [token]);

  useEffect(() => {
    const storedRaw = localStorage.getItem('user');
    let storedRole = user?.role;
    let storedRoot = user?.isRootAdmin;
    if (!storedRole && storedRaw) {
      try {
        const parsed = JSON.parse(storedRaw);
        storedRole = parsed?.role;
        storedRoot = Boolean(parsed?.isRootAdmin);
      } catch { /* ignore */ }
    }
    if (!token || storedRole !== 'admin') {
      navigate('/admin/login');
      return;
    }
    setIsRootAdmin(Boolean(storedRoot));
  }, [token, user, navigate]);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [statsRes, finRes, coachesRes, subsRes, adminsRes, meRes] = await Promise.all([
        fetch('/api/admin/data/stats', { headers }).then((r) => r.json()),
        fetch('/api/admin/financials', { headers }).then((r) => r.json()),
        fetch('/api/admin/coaches/verification', { headers }).then((r) => r.json()),
        fetch('/api/admin/parent-stat-submissions', { headers }).then((r) => r.json()),
        fetch('/api/admin/admins', { headers }).then((r) => r.json()),
        fetch('/api/auth/me', { headers }).then((r) => r.json()),
      ]);

      if (statsRes?.success) setStats(statsRes.data);
      else setError(statsRes?.error || 'Failed to load stats');

      if (finRes?.success) setFinancials(finRes.data);
      if (Array.isArray(coachesRes)) setPendingCoaches(coachesRes);
      if (subsRes?.success && Array.isArray(subsRes.data)) setStatSubmissions(subsRes.data);
      if (adminsRes?.success && Array.isArray(adminsRes.data)) setAdmins(adminsRes.data);
      if (meRes?.user) setIsRootAdmin(Boolean(meRes.user.isRootAdmin));
    } catch {
      setError('Network error while loading admin portal');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadUsers = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/users?role=${roleFilter}&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => r.json());
      if (Array.isArray(res?.users)) setUsers(res.users);
    } catch { /* ignore */ }
  }, [token, roleFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'users') loadUsers();
  }, [tab, loadUsers]);

  const toggleDiamondOverride = async (userId: number, currentOverride?: boolean | null) => {
    const nextVal = !currentOverride;
    try {
      const res = await fetch(`/api/admin/data/users/${userId}/toggle-diamond`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ diamondOverride: nextVal }),
      });
      const data = await res.json();
      if (data.success) {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, diamondOverride: nextVal } : u)));
      }
    } catch (err) {
      console.error('Failed to toggle diamond features', err);
    }
  };

  const handleVerifyCoach = async (coachId: number, verified: boolean) => {
    await fetch(`/api/admin/coaches/${coachId}/verify`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ verified }),
    });
    await loadAll();
  };

  const handleReviewStatSubmission = async (subId: number, status: 'verified' | 'rejected') => {
    await fetch(`/api/admin/parent-stat-submissions/${subId}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const handleDeleteUser = async (userId: number, role: UserRoleFilter) => {
    if (!window.confirm(`Remove this ${role} account (#${userId})?`)) return;
    const res = await fetch(`/api/admin/users/${userId}?role=${role}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      loadAll();
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionMsg(null);
    const res = await fetch('/api/admin/admins', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email: newAdminEmail, password: newAdminPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAdminActionMsg(data.error || 'Failed to save administrator');
      return;
    }
    setNewAdminEmail('');
    setNewAdminPassword('');
    setAdminActionMsg(`Administrator ${data.data.email} saved.`);
    loadAll();
  };

  const handleRemoveAdmin = async (adminId: number, email: string) => {
    if (!window.confirm(`Remove administrator ${email}?`)) return;
    setAdminActionMsg(null);
    const res = await fetch(`/api/admin/admins/${adminId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      setAdminActionMsg(data.error || 'Cannot remove administrator');
      return;
    }
    setAdminActionMsg(`Removed administrator ${email}.`);
    loadAll();
  };

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (u.name ?? '').toLowerCase().includes(q) || (u.email ?? '').toLowerCase().includes(q);
  });

  const kpiCards = stats
    ? [
        { label: 'Total Revenue', val: fmtUsd(financials?.totalRevenueCents), icon: <DollarSign size={18} />, color: '#4ade80' },
        { label: 'Est. Monthly Recurring', val: fmtUsd(financials?.monthlyRecurringCents), icon: <CreditCard size={18} />, color: '#a78bfa' },
        { label: 'Active Subscriptions', val: stats.activeSubscriptions.toLocaleString(), icon: <CheckCircle2 size={18} />, color: '#60a5fa' },
        { label: 'Total Athletes', val: stats.totalAthletes.toLocaleString(), icon: <Users size={18} />, color: FLAME },
        { label: 'Total Coaches', val: stats.totalCoaches.toLocaleString(), icon: <Shield size={18} />, color: '#38bdf8' },
        { label: 'Pending Coaches', val: stats.pendingVerifications.toLocaleString(), icon: <Clock size={18} />, color: stats.pendingVerifications > 0 ? '#f59e0b' : MUTED },
      ]
    : [];

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', padding: '32px 20px 120px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: FLAME }}>
            <BarChart2 size={13} /> HERS365 ADMIN &amp; FINANCIALS
            <span style={{ padding: '2px 8px', borderRadius: 99, background: isRootAdmin ? 'rgba(74,222,128,0.14)' : 'rgba(139,59,255,0.16)', color: isRootAdmin ? '#4ade80' : '#c4b5fd', border: `1px solid ${isRootAdmin ? 'rgba(74,222,128,0.3)' : 'rgba(139,59,255,0.35)'}` }}>
              {isRootAdmin ? 'ROOT ADMIN' : 'ADMIN'}
            </span>
          </div>
          <h1 style={{ fontFamily: DISP, fontSize: '2.2rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.02em', margin: 0, lineHeight: 1 }}>
            Platform Control Center
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => { loadAll(); if (tab === 'users') loadUsers(); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: `1px solid ${LINE}`, color: '#ddd', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => { logout(); navigate('/admin/login'); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 24, flexWrap: 'wrap', borderBottom: `1px solid ${LINE}`, paddingBottom: 12 }}>
        {([
          { id: 'overview', label: 'Overview & Financials' },
          { id: 'verifications', label: `Verifications (${pendingCoaches.length + statSubmissions.filter(s => s.status === 'pending').length})` },
          { id: 'users', label: 'Users & VIP Access' },
          { id: 'admins', label: `Admins (${admins.length})` },
        ] as const).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                padding: '8px 16px',
                borderRadius: 9,
                border: `1px solid ${active ? FLAME : LINE}`,
                background: active ? `${FLAME}22` : 'rgba(255,255,255,0.03)',
                color: active ? '#fff' : MUTED,
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, padding: '12px 16px', color: '#f87171', fontSize: '0.82rem', marginBottom: 20 }}>
          {error}
        </div>
      )}

      {loading && !stats && (
        <div style={{ color: MUTED_2, fontSize: '0.85rem', padding: '24px 0' }}>Loading dashboard...</div>
      )}

      {/* TAB 1: OVERVIEW & FINANCIALS */}
      {tab === 'overview' && stats && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 28 }}>
            {kpiCards.map((c) => (
              <motion.div
                key={c.label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, padding: '16px' }}
              >
                <div style={{ color: c.color, marginBottom: 8 }}>{c.icon}</div>
                <div style={{ fontFamily: DISP, fontSize: '1.8rem', fontWeight: 900, lineHeight: 1, color: '#f4f4f2' }}>{c.val}</div>
                <div style={{ fontSize: '0.62rem', color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 6 }}>{c.label}</div>
              </motion.div>
            ))}
          </div>

          {/* Stripe Integration & Tier Breakdown */}
          {financials && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, marginBottom: 24 }}>
              <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', color: MUTED }}>Stripe Intake Status</span>
                  <span style={{ padding: '2px 9px', borderRadius: 99, fontSize: '0.65rem', fontWeight: 800, background: financials.stripeConfigured ? 'rgba(74,222,128,0.14)' : 'rgba(245,158,11,0.14)', color: financials.stripeConfigured ? '#4ade80' : '#fbbf24' }}>
                    {financials.stripeConfigured ? 'LIVE / CONFIGURED' : 'KEY CHECK NEEDED'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${LINE}`, fontSize: '0.82rem' }}>
                  <span style={{ color: MUTED }}>Collected Revenue</span>
                  <span style={{ fontWeight: 800, color: '#4ade80' }}>{fmtUsd(financials.totalRevenueCents)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${LINE}`, fontSize: '0.82rem' }}>
                  <span style={{ color: MUTED }}>Pending / Processing</span>
                  <span style={{ fontWeight: 700, color: '#fbbf24' }}>{fmtUsd(financials.pendingAmountCents)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: '0.82rem' }}>
                  <span style={{ color: MUTED }}>Active Paid Subscriptions</span>
                  <span style={{ fontWeight: 700, color: '#fff' }}>{financials.activeSubscriptionsCount}</span>
                </div>
              </div>

              <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, padding: 18 }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', color: MUTED, marginBottom: 12 }}>
                  Athletes by Subscription Tier
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {financials.tierBreakdown.map((t) => (
                    <div key={t.tier || 'free'} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '6px 0', borderBottom: `1px solid ${LINE}` }}>
                      <span style={{ textTransform: 'uppercase', fontWeight: 700, color: '#e4e4e7' }}>{t.tier || 'free'}</span>
                      <span style={{ fontWeight: 800, color: FLAME }}>{t.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Recent Payments Ledger */}
          <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden', marginBottom: 24 }}>
            <div style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: MUTED }}>
              Recent Payments &amp; Stripe Transactions ({financials?.recentPayments.length ?? 0})
            </div>
            {financials && financials.recentPayments.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${LINE}` }}>
                      {['Athlete', 'Description', 'Amount', 'Status', 'Date'].map((h) => (
                        <th key={h} style={{ textAlign: 'left', padding: '10px 16px', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', color: MUTED_2 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {financials.recentPayments.map((p) => (
                      <tr key={p.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                        <td style={{ padding: '10px 16px', fontSize: '0.8rem', color: '#fff', fontWeight: 600 }}>
                          {p.playerName || p.playerEmail || `Player #${p.playerId ?? '—'}`}
                        </td>
                        <td style={{ padding: '10px 16px', fontSize: '0.78rem', color: MUTED }}>{p.description || p.paymentType || 'Subscription'}</td>
                        <td style={{ padding: '10px 16px', fontSize: '0.82rem', fontWeight: 800, color: '#4ade80' }}>{fmtUsd(p.amount)}</td>
                        <td style={{ padding: '10px 16px', fontSize: '0.72rem', textTransform: 'uppercase', color: p.status === 'completed' ? '#4ade80' : '#fbbf24' }}>{p.status}</td>
                        <td style={{ padding: '10px 16px', fontSize: '0.74rem', color: MUTED_2 }}>{fmtDate(p.paidAt || p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '24px 18px', fontSize: '0.82rem', color: MUTED_2 }}>
                No Stripe payments recorded yet. Completed checkouts will automatically appear here.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VERIFICATIONS */}
      {tab === 'verifications' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: MUTED }}>
              Pending Coach Verifications ({pendingCoaches.length})
            </div>
            {pendingCoaches.length === 0 ? (
              <div style={{ padding: '24px 18px', fontSize: '0.82rem', color: MUTED_2 }}>No coaches waiting for verification.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {pendingCoaches.map((c) => (
                  <div key={c.id} style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>{c.name || c.email}</div>
                      <div style={{ fontSize: '0.75rem', color: MUTED }}>{c.email} · {c.university || 'Program TBD'} ({c.division || '—'})</div>
                      {c.verificationNote && <div style={{ fontSize: '0.72rem', color: '#a78bfa', marginTop: 4 }}>Note: {c.verificationNote}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVerifyCoach(c.id, true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: '#4ade80', color: '#0a0a0a', border: 'none', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                    >
                      <UserCheck size={14} /> Approve Coach
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: MUTED }}>
              Parent Stat Verification Submissions ({statSubmissions.length})
            </div>
            {statSubmissions.length === 0 ? (
              <div style={{ padding: '24px 18px', fontSize: '0.82rem', color: MUTED_2 }}>No stat submissions yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {statSubmissions.map((s) => (
                  <div key={s.id} style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>{s.athleteName || `Player #${s.playerId}`} <span style={{ fontSize: '0.68rem', color: s.status === 'verified' ? '#4ade80' : '#fbbf24', marginLeft: 8, textTransform: 'uppercase' }}>{s.status}</span></div>
                      <div style={{ fontSize: '0.74rem', color: MUTED }}>{s.school || '—'} · Season {s.season || '2026'} · 40yd: {s.fortyYardDash || '—'}</div>
                    </div>
                    {s.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" onClick={() => handleReviewStatSubmission(s.id, 'verified')} style={{ padding: '7px 12px', borderRadius: 8, background: '#4ade80', color: '#0a0a0a', border: 'none', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}>Verify</button>
                        <button type="button" onClick={() => handleReviewStatSubmission(s.id, 'rejected')} style={{ padding: '7px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.16)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: USERS & VIP ACCESS */}
      {tab === 'users' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            {(['player', 'coach', 'parent'] as UserRoleFilter[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
                  border: `1px solid ${roleFilter === r ? FLAME : LINE}`,
                  background: roleFilter === r ? `${FLAME}22` : 'rgba(255,255,255,0.03)',
                  color: roleFilter === r ? '#fff' : MUTED,
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                {r}s
              </button>
            ))}
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: MUTED_2 }} />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name or email..."
                style={{ width: '100%', padding: '8px 12px 8px 34px', borderRadius: 8, background: '#111', border: `1px solid ${LINE}`, color: '#fff', fontSize: '0.8rem', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${LINE}` }}>
                  {['Name', 'Email', roleFilter === 'player' ? 'Diamond VIP' : 'Details', 'Action'].map((h) => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 16px', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', color: MUTED_2 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                    <td style={{ padding: '10px 16px', fontSize: '0.82rem', color: '#fff', fontWeight: 600 }}>{u.name || '—'}</td>
                    <td style={{ padding: '10px 16px', fontSize: '0.78rem', color: MUTED }}>{u.email}</td>
                    <td style={{ padding: '10px 16px' }}>
                      {roleFilter === 'player' ? (
                        <button
                          type="button"
                          onClick={() => toggleDiamondOverride(u.id, u.diamondOverride)}
                          style={{
                            background: u.diamondOverride ? '#FF2E93' : 'rgba(255,255,255,0.08)',
                            border: u.diamondOverride ? '1px solid #FF2E93' : '1px solid rgba(255,255,255,0.2)',
                            color: '#fff',
                            padding: '5px 11px',
                            borderRadius: 8,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {u.diamondOverride ? 'VIP Active' : 'Grant VIP'}
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: MUTED }}>{u.university || (u.verifiedStatus ? 'Verified' : 'Standard')}</span>
                      )}
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.id, roleFilter)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 7, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ padding: 24, textAlign: 'center', fontSize: '0.82rem', color: MUTED_2 }}>No users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ADMINISTRATOR GOVERNANCE */}
      {tab === 'admins' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ background: 'rgba(139,59,255,0.08)', border: '1px solid rgba(139,59,255,0.28)', borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.8rem', color: '#e9d5ff' }}>
            <Lock size={15} color={FLAME} />
            <span>Only the Root Admin (Adi) can add or remove administrators. Regular admins cannot remove any admin account.</span>
          </div>

          {adminActionMsg && (
            <div style={{ background: 'rgba(255,255,255,0.05)', border: `1px solid ${LINE}`, borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: '#fff' }}>
              {adminActionMsg}
            </div>
          )}

          <div style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', color: MUTED }}>
              Main Administrators ({admins.length})
            </div>
            {admins.map((a) => (
              <div key={a.id} style={{ padding: '14px 18px', borderBottom: `1px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {a.email}
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: a.isRootAdmin ? 'rgba(74,222,128,0.14)' : 'rgba(139,59,255,0.16)', color: a.isRootAdmin ? '#4ade80' : '#c4b5fd' }}>
                      {a.isRootAdmin ? 'ROOT ADMIN' : 'MAIN ADMIN'}
                    </span>
                  </div>
                </div>
                {isRootAdmin && !a.isRootAdmin ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveAdmin(a.id, a.email)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <XCircle size={13} /> Remove Admin
                  </button>
                ) : (
                  <span style={{ fontSize: '0.72rem', color: MUTED_2 }}>Protected</span>
                )}
              </div>
            ))}
          </div>

          {isRootAdmin && (
            <form onSubmit={handleAddAdmin} style={{ background: '#111111', border: `1px solid ${LINE}`, borderRadius: 14, padding: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', color: MUTED_2, marginBottom: 6 }}>Admin Email</div>
                <input type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="email@hers365.app" style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: '#0a0a0a', border: `1px solid ${LINE}`, color: '#fff', fontSize: '0.82rem', boxSizing: 'border-box' }} />
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', color: MUTED_2, marginBottom: 6 }}>Password (min 8 chars)</div>
                <input type="password" required minLength={8} value={newAdminPassword} onChange={(e) => setNewAdminPassword(e.target.value)} placeholder="••••••••" style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: '#0a0a0a', border: `1px solid ${LINE}`, color: '#fff', fontSize: '0.82rem', boxSizing: 'border-box' }} />
              </div>
              <button type="submit" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 8, background: FLAME, color: '#fff', border: 'none', fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer' }}>
                <Plus size={14} /> Add / Update Admin
              </button>
            </form>
          )}
        </div>
      )}

      <div style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 12, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10, marginTop: 32 }}>
        <AlertTriangle size={15} color="#f59e0b" />
        <span style={{ fontSize: '0.8rem', color: '#fcd34d' }}>
          Admin actions are logged. Root-admin privileges are verified server-side on every request.
        </span>
      </div>
    </div>
  );
};
