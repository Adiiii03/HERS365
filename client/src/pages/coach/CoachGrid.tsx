import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Plus, Trophy, Play } from 'lucide-react';
import { Card, Badge } from '../../components/ui';
import { isDemoCoach } from '../../components/coach/demoCoach';
import { demoHeadshot, demoFeed } from '../../components/coach/demoImages';
import { colors, type as t } from '../../lib/tokens';

interface GridAthlete {
  id: number;
  name: string;
  position: string;
  jersey?: string;
  city: string;
  score: number | null;
  online: boolean;
  profileImage?: string | null;
}

interface GridFeedItem {
  id: number;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  title: string | null;
  description: string | null;
  category: string | null;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  boardTier: string | null;
  player: {
    id: number;
    name: string;
    position: string | null;
    state: string | null;
    school: string | null;
    profileImage: string | null;
  };
}

// Sample roster shown only for the demo coach when no live grid drops exist.
const SAMPLE_ATHLETES: GridAthlete[] = [
  { id: 1, name: 'Jasmine Carter', position: 'QB', jersey: '21', city: 'Dallas, TX', score: 98, online: true },
  { id: 2, name: 'Ava Bennett', position: 'WR', jersey: '5', city: 'Dallas, TX', score: 67, online: false },
];

const SAMPLE_DROPS = [
  { athlete: 'Jasmine Carter', meta: 'QB · Dallas, TX · 2m ago', score: 97, caption: '4 passing TDs in today’s 7v7. Let’s go!' },
  { athlete: 'Ava Bennett', meta: 'WR · Dallas, TX · 18m ago', score: 67, caption: "Film dropped from last Friday's game. DMs open" },
  { athlete: 'Jasmine Carter', meta: 'QB · Dallas, TX · 1h ago', score: 97, caption: 'Just got a new offer from Oregon. Grateful!' },
];

const SampleBadge = () => <Badge tone="neutral">Sample data</Badge>;

export const CoachGrid = () => {
  const demo = isDemoCoach();
  const token = typeof window !== 'undefined' ? localStorage.getItem('coachToken') : null;
  const [scope, setScope] = useState<'all' | 'saved'>('all');
  const [feed, setFeed] = useState<GridFeedItem[]>([]);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [pendingVerification, setPendingVerification] = useState(false);
  const loading = Boolean(token) && loadedScope !== scope;

  useEffect(() => {
    let ignore = false;
    if (!token) return;

    const qs = scope === 'all' ? '?scope=all&limit=30' : '?limit=30';
    fetch(`/api/coach/grid-feed${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (ignore) return;
        if (res.status === 403) {
          const body = await res.json().catch(() => ({}));
          if (body?.code === 'COACH_PENDING_VERIFICATION') setPendingVerification(true);
          setFeed([]);
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setFeed(Array.isArray(data?.feed) ? data.feed : []);
        }
      })
      .catch(() => {
        if (!ignore) setFeed([]);
      })
      .finally(() => {
        if (!ignore) setLoadedScope(scope);
      });

    return () => {
      ignore = true;
    };
  }, [scope, token]);

  // Unique athletes represented in the feed
  const feedAthletes: GridAthlete[] = Array.from(
    new Map(
      feed.map((item) => [
        item.player.id,
        {
          id: item.player.id,
          name: item.player.name,
          position: item.player.position || 'ATH',
          city: [item.player.school, item.player.state].filter(Boolean).join(', ') || '',
          score: null,
          online: true,
          profileImage: item.player.profileImage,
        },
      ]),
    ).values(),
  );

  const athletes: GridAthlete[] = feedAthletes.length > 0 ? feedAthletes : (demo ? SAMPLE_ATHLETES : []);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Hero + Your Athletes panel */}
      <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-start">
        <div>
          <span
            className="inline-flex items-center gap-2 rounded px-3 py-1.5 text-xs font-black uppercase tracking-[0.12em]"
            style={{ background: 'rgba(139,59,255,0.15)', border: '1px solid rgba(139,59,255,0.3)', color: colors.accent }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22C55E', boxShadow: '0 0 6px #22C55E' }} />
            The Feed · Live
          </span>
          <h2 className="mt-3 text-5xl sm:text-6xl lg:text-[5.5rem] font-[800] uppercase leading-[0.9] tracking-tight text-white" style={{ fontFamily: t.font.display }}>
            The <span style={{ color: colors.accent }}>Grid</span>
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed max-w-2xl" style={{ color: colors.textSecondary }}>
            A glimpse of every rep, every offer, and every breakout moment from the athletes on the rise.
          </p>
        </div>

        {/* Your Athletes panel — sample for the demo coach; honest empty otherwise. */}
        <Card className="p-6 min-w-[320px]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Trophy size={16} style={{ color: colors.accent }} />
              <span className="text-xs font-black uppercase tracking-widest" style={{ color: colors.textSecondary }}>
                Your Athletes
              </span>
            </div>
            {demo && <SampleBadge />}
          </div>
          {athletes.length === 0 ? (
            <p className="text-sm" style={{ color: colors.textTertiary }}>
              No saved players yet. Use Player Search to start building your board.
            </p>
          ) : (
            <ul className="space-y-3">
              {athletes.slice(0, 4).map((a, i) => (
                <li key={a.id} className="flex items-center gap-3">
                  {a.jersey && (
                    <span className="text-xs font-bold w-6 shrink-0" style={{ color: colors.textTertiary }}>#{a.jersey}</span>
                  )}
                  <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xs font-black text-white shrink-0" style={{ background: colors.surface2 }}>
                    <img src={a.profileImage || demoHeadshot(i)} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{a.name}</p>
                    <p className="text-xs truncate" style={{ color: colors.textSecondary }}>
                      {[a.position, a.city].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {a.score !== null && (
                    <span className="text-sm font-[800] px-2.5 py-1 rounded" style={{ fontFamily: t.font.display, color: colors.accent, background: 'rgba(139,59,255,0.12)' }}>
                      {a.score}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Athletes on the Grid — switcher row */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22C55E', boxShadow: '0 0 6px #22C55E' }} />
          <h3 className="text-sm font-black uppercase tracking-widest" style={{ color: colors.accentText }}>
            Athletes on the Grid
          </h3>
        </div>
        <div className="flex items-center gap-5 overflow-x-auto pb-2">
          <Link
            to="/coach/search"
            className="flex flex-col items-center gap-1.5 shrink-0"
            aria-label="Find players"
          >
            <span
              className="w-[72px] h-[72px] rounded-full flex items-center justify-center border-2 border-dashed transition-colors hover:border-solid"
              style={{ borderColor: colors.borderStrong, color: colors.textTertiary }}
            >
              <Plus size={26} />
            </span>
            <span className="text-xs font-bold uppercase tracking-wide" style={{ color: colors.textTertiary }}>Find</span>
          </Link>
          {athletes.map((a, i) => (
            <Link
              key={a.id}
              to={feedAthletes.length > 0 ? `/coach/player/${a.id}` : '/coach/search'}
              className="flex flex-col items-center gap-1.5 shrink-0"
            >
              <span className="relative">
                <span
                  className="w-[72px] h-[72px] rounded-full flex items-center justify-center text-sm font-black text-white overflow-hidden"
                  style={{ background: colors.surface2, border: `2px solid ${colors.accent}` }}
                >
                  <img src={a.profileImage || demoHeadshot(i)} alt="" loading="lazy" className="w-full h-full object-cover" />
                </span>
                <span
                  className="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2"
                  style={{ background: a.online ? '#22C55E' : '#9696A3', borderColor: colors.surface0 }}
                />
                {a.score !== null && (
                  <span
                    className="absolute -top-1 -right-1 text-[0.65rem] font-black px-1.5 py-0.5 rounded"
                    style={{ background: colors.accent, color: '#fff' }}
                  >
                    {a.score}
                  </span>
                )}
              </span>
              <span className="text-xs font-bold uppercase tracking-wide" style={{ color: colors.textPrimary }}>
                {a.name.split(' ')[0]}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Latest Drop feed — live from /api/coach/grid-feed; sample fallback only for demo coach */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-2 border-b border-white/5">
          <div className="flex items-center gap-3">
            <h3 className="text-2xl font-[800] uppercase" style={{ fontFamily: t.font.display, color: colors.textPrimary }}>
              Latest Drop
            </h3>
            {demo && feed.length === 0 && <SampleBadge />}
          </div>
          {!pendingVerification && (
            <div className="flex items-center gap-2">
              {(['all', 'saved'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setScope(mode)}
                  className="px-3 py-1 rounded text-xs font-bold uppercase tracking-wider transition-colors"
                  style={{
                    background: scope === mode ? colors.accent : 'rgba(255,255,255,0.05)',
                    color: scope === mode ? '#fff' : colors.textSecondary,
                  }}
                >
                  {mode === 'all' ? 'All Drops' : 'Saved Board'}
                </button>
              ))}
            </div>
          )}
        </div>

        {pendingVerification ? (
          <Card className="p-6 text-center">
            <p className="text-sm font-semibold text-white mb-1">Your coach account is pending verification</p>
            <p className="text-sm" style={{ color: colors.textSecondary }}>
              Once an admin verifies your account, athlete highlight drops will appear here automatically.
            </p>
          </Card>
        ) : loading ? (
          <p className="text-sm py-8 text-center" style={{ color: colors.textTertiary }}>
            Loading athlete highlights...
          </p>
        ) : feed.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {feed.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * i }}
              >
                <Card className="p-5">
                  <Link to={`/coach/player/${item.player.id}`} className="flex items-center gap-3 hover:opacity-90">
                    <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xs font-black text-white shrink-0" style={{ background: colors.surface2 }}>
                      <img src={item.player.profileImage || demoHeadshot(i)} alt="" loading="lazy" className="w-full h-full object-cover" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate" style={{ fontFamily: t.font.display }}>{item.player.name}</p>
                      <p className="text-xs truncate" style={{ color: colors.textSecondary }}>
                        {[item.player.position, item.player.school, item.player.state].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {item.category && (
                      <Badge tone="neutral">{item.category}</Badge>
                    )}
                  </Link>
                  <div className="relative mt-4 rounded-lg aspect-video overflow-hidden flex items-center justify-center" style={{ background: '#000', border: `1px solid ${colors.border}` }}>
                    {item.videoUrl ? (
                      <video
                        src={item.videoUrl}
                        poster={item.thumbnailUrl || undefined}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        <img src={item.thumbnailUrl || demoFeed(i)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                        <div className="absolute inset-0" style={{ background: 'rgba(10,10,12,0.35)' }} />
                        <Play size={26} className="relative" style={{ color: '#fff' }} />
                      </>
                    )}
                  </div>
                  {(item.title || item.description) && (
                    <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.textSecondary }}>
                      {item.description || item.title}
                    </p>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        ) : !demo ? (
          <p className="text-sm py-8 text-center" style={{ color: colors.textTertiary }}>
            {scope === 'saved'
              ? 'No highlight drops yet from players on your Scouting Board. Switch to All Drops or save players from Player Search.'
              : 'No athlete highlight videos uploaded yet.'}
          </p>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {SAMPLE_DROPS.map((d, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 * i }}
                >
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xs font-black text-white shrink-0" style={{ background: colors.surface2 }}>
                        <img src={demoHeadshot(i)} alt="" loading="lazy" className="w-full h-full object-cover" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate" style={{ fontFamily: t.font.display }}>{d.athlete}</p>
                        <p className="text-xs truncate" style={{ color: colors.textSecondary }}>{d.meta}</p>
                      </div>
                      <span className="text-sm font-[800] px-2.5 py-1 rounded" style={{ fontFamily: t.font.display, color: colors.accent, background: 'rgba(139,59,255,0.12)' }}>
                        {d.score}
                      </span>
                    </div>
                    <div className="relative mt-4 rounded-lg aspect-[288/140] overflow-hidden flex items-center justify-center" style={{ background: colors.surface2, border: `1px solid ${colors.border}` }}>
                      <img src={demoFeed(i)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                      <div className="absolute inset-0" style={{ background: 'rgba(10,10,12,0.35)' }} />
                      <Play size={26} className="relative" style={{ color: '#fff' }} />
                    </div>
                    <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.textSecondary }}>{d.caption}</p>
                  </Card>
                </motion.div>
              ))}
            </div>
            <p className="mt-4 text-xs" style={{ color: colors.textTertiary }}>
              Sample posts shown for demo coach. Real athlete highlight drops replace these once uploaded.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default CoachGrid;
