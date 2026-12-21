import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Search, Heart, Eye, CheckCircle2, Star } from 'lucide-react';
import { coachFetch, isPendingVerificationError } from '../../lib/api';
import { useNotifications } from '../../context/NotificationContext';
import { Button, Card, EmptyState } from '../../components/ui';
import { PendingCoachBanner } from '../../components/coach/PendingCoachBanner';
import { colors, type as t } from '../../lib/tokens';
import { POSITION_FILTERS } from '../../lib/positions';
import { fullPosition, fullStateName, expandSchool } from '../../components/coach/labels';

interface RankedProspect {
  id: number;
  rank: number;
  name: string;
  school: string;
  position: string;
  state?: string | null;
  gpa: string | null;
  gradYear: number | null;
  rating: number;
  stars?: number | null;
  xpPoints?: number;
  segment?: string | null;
  eventCohort?: string | null;
  verifiedCombine?: boolean;
  verified: boolean;
  combineStats?: {
    fortyDash: string | null;
    vertical: string | null;
    broadJump: string | null;
    shuttle: string | null;
  } | null;
}

export function CoachRankings() {
  const { showNotification } = useNotifications();
  const [players, setPlayers] = useState<RankedProspect[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState('All');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());

  const loadRankings = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (pos !== 'All') params.set('position', pos);
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`/api/rankings?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load rankings');
      const json = await res.json();
      setPlayers(Array.isArray(json?.data) ? json.data : []);
      setTotal(Number(json?.total ?? 0));
      setTotalPages(Number(json?.totalPages ?? 1));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRankings();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, pos, page]);

  useEffect(() => {
    coachFetch<{ board: Array<{ athleteId: number }> }>('/api/coach/board')
      .then((res) => {
        const ids = (res?.board ?? []).map((b) => b.athleteId);
        setSavedIds(new Set(ids));
      })
      .catch((err) => {
        if (isPendingVerificationError(err)) setPendingVerification(true);
      });
  }, []);

  const toggleSave = async (playerId: number) => {
    const isSaved = savedIds.has(playerId);
    try {
      if (isSaved) {
        await coachFetch(`/api/coach/players/${playerId}/save`, { method: 'DELETE' });
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(playerId);
          return next;
        });
      } else {
        await coachFetch(`/api/coach/players/${playerId}/save`, {
          method: 'POST',
          body: JSON.stringify({ tier: 'watching' }),
        });
        setSavedIds((prev) => new Set(prev).add(playerId));
      }
    } catch (err) {
      if (isPendingVerificationError(err)) {
        setPendingVerification(true);
        showNotification('info', 'Verification Pending', 'Your coach account must be verified before saving prospects.');
      } else {
        showNotification('error', 'Save Failed', 'Could not update scouting board.');
      }
    }
  };

  return (
    <div className="min-h-screen" style={{ background: colors.surface0, color: colors.textPrimary }}>
      <div style={{ background: colors.surface1, borderBottom: `1px solid ${colors.border}` }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-1" style={{ color: colors.accentText }}>
              <Trophy className="w-4 h-4" /> Prospect Leaderboard
            </div>
            <h1 className="text-3xl font-bold uppercase" style={{ fontFamily: t.font.display, letterSpacing: t.tracking.h1 }}>
              National Rankings
            </h1>
            <p className="mt-1 text-sm" style={{ color: colors.textSecondary }}>
              Live G5 ratings, state cohorts, and verified combine results ({total.toLocaleString()} ranked athletes).
            </p>
          </div>
          <Link to="/coach/search">
            <Button variant="primary">Open Player Search</Button>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {pendingVerification && <PendingCoachBanner />}

        <Card className="p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: colors.textTertiary }} />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by athlete name, school, or state (e.g. CA, WA)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm"
              style={{ background: colors.surface2, border: `1px solid ${colors.border}`, color: colors.textPrimary }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {POSITION_FILTERS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => { setPos(p); setPage(1); }}
                className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors"
                style={{
                  background: pos === p ? colors.accent : colors.surface2,
                  color: pos === p ? '#fff' : colors.textSecondary,
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </Card>

        {loading ? (
          <Card className="p-8 text-center">
            <p className="text-sm" style={{ color: colors.textSecondary }}>Loading rankings...</p>
          </Card>
        ) : loadError ? (
          <EmptyState
            icon={<Trophy className="w-10 h-10" />}
            title="Could not load rankings"
            cta={<Button onClick={loadRankings}>Retry</Button>}
          />
        ) : players.length === 0 ? (
          <EmptyState
            icon={<Search className="w-10 h-10" />}
            title="No ranked athletes match"
            body="Try clearing the position filter or searching a different state or name."
          />
        ) : (
          <div className="space-y-3">
            {players.map((p) => {
              const saved = savedIds.has(p.id);
              const metaParts = [
                p.position && p.position !== '–' ? fullPosition(p.position) : null,
                p.school ? expandSchool(p.school) : null,
                p.state ? fullStateName(p.state) : null,
                p.gradYear ? `Class of ${p.gradYear}` : null,
                p.gpa ? `${p.gpa} GPA` : null,
                p.verifiedCombine ? 'Verified Combine' : null,
              ].filter(Boolean);

              return (
                <Card key={p.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl shrink-0"
                      style={{
                        fontFamily: t.font.display,
                        background: p.rank <= 3 ? 'rgba(139,59,255,0.18)' : colors.surface2,
                        color: p.rank <= 3 ? colors.accentText : colors.textPrimary,
                        border: `1px solid ${p.rank <= 3 ? colors.accent : colors.border}`,
                      }}
                    >
                      #{p.rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg font-bold text-white truncate" style={{ fontFamily: t.font.display }}>
                          {p.name}
                        </span>
                        {p.verified && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: colors.accentText }} />}
                        {p.stars != null && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(250,204,21,0.12)', color: '#FACC15' }}>
                            <Star className="w-3 h-3 fill-current" /> {p.stars}★
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-0.5 truncate" style={{ color: colors.textSecondary }}>
                        {metaParts.length > 0 ? metaParts.join(' • ') : 'HERS365 Prospect'}
                      </p>
                      {p.combineStats && (
                        <p className="text-xs mt-1" style={{ color: colors.textTertiary }}>
                          {[
                            p.combineStats.fortyDash ? `40yd: ${p.combineStats.fortyDash}s` : null,
                            p.combineStats.vertical ? `Vert: ${p.combineStats.vertical}"` : null,
                            p.combineStats.broadJump ? `Broad: ${p.combineStats.broadJump}"` : null,
                          ].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 justify-between md:justify-end">
                    <div className="text-right pr-2">
                      <div className="text-[10px] uppercase tracking-widest" style={{ color: colors.textTertiary }}>
                        G5 Index
                      </div>
                      <div className="text-2xl font-black" style={{ fontFamily: t.font.display, color: colors.accentText }}>
                        {p.rating}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSave(p.id)}
                      aria-label={saved ? 'Remove from board' : 'Save to board'}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors"
                      style={{
                        background: saved ? 'rgba(255,46,147,0.16)' : colors.surface2,
                        color: saved ? '#FF5FA2' : colors.textSecondary,
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                      {saved ? 'Saved' : 'Save'}
                    </button>

                    <Link
                      to={`/coach/player/${p.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold"
                      style={{ background: colors.accent, color: '#fff' }}
                    >
                      <Eye className="w-4 h-4" /> View Profile
                    </Link>
                  </div>
                </Card>
              );
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <span className="text-sm" style={{ color: colors.textSecondary }}>
                  Page {page} of {totalPages}
                </span>
                <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default CoachRankings;
