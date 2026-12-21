import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Eye, Heart, MessageSquare, Award, Star, Users, MapPin, GraduationCap, Ruler, Weight, Target } from 'lucide-react';
import type { PlayerProfile } from '../../types';
import { useNotifications } from '../../context/NotificationContext';
import { coachFetch, isPendingVerificationError } from '../../lib/api';
import { PendingCoachBanner } from '../../components/coach/PendingCoachBanner';
import { Button } from '../../components/ui';

export function CoachPlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isSaved, setIsSaved] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const { showNotification } = useNotifications();

  useEffect(() => {
    if (id) {
      fetchPlayerProfile(Number(id));
      fetchSavedState(Number(id));
    }
  }, [id]);

  // Sync the Save button with the scouting board so a player already saved
  // reads "Saved" instead of always defaulting to "Save Player".
  const fetchSavedState = async (playerId: number) => {
    try {
      const data = await coachFetch<{ board?: Array<{ athleteId: number }> }>('/api/coach/board');
      const board = Array.isArray(data?.board) ? data.board : [];
      setIsSaved(board.some((entry) => entry.athleteId === playerId));
    } catch {
      // Non-fatal: leave the button in its default state on a board read failure.
    }
  };

  const fetchPlayerProfile = async (playerId: number) => {
    try {
      const data = await coachFetch<PlayerProfile>(`/api/coach/players/${playerId}`);
      setPlayer(data);
    } catch (err) {
      if (isPendingVerificationError(err)) {
        setPendingVerification(true);
        return;
      }
      showNotification('error', 'Load Failed', 'Could not load player profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSavePlayer = async () => {
    if (!player) return;

    try {
      if (isSaved) {
        await coachFetch(`/api/coach/players/${player.id}/save`, { method: 'DELETE' });
        setIsSaved(false);
      } else {
        await coachFetch(`/api/coach/players/${player.id}/save`, {
          method: 'POST',
          body: JSON.stringify({ tier: 'watching' }),
        });
        setIsSaved(true);
      }
    } catch {
      showNotification('error', 'Save Failed', 'Could not update player. Please try again.');
    }
  };

  const sendMessage = async () => {
    if (!player) return;

    const message = `Hi ${player.name}, I'm interested in recruiting you for our program. I'd love to discuss your future and how you might fit with our team.`;

    try {
      await coachFetch(`/api/coach/contact/${player.id}`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });

      showNotification('success', 'Request Sent', 'Your contact request has been sent. A parent must approve before messaging begins.');
    } catch {
      showNotification('error', 'Send Failed', 'Could not send contact request. Please try again.');
    }
  };

  const renderStars = (stars: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-5 h-5 ${i < stars ? 'text-yellow-400 fill-current' : 'text-ink-faint'}`}
      />
    ));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface text-ink flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent-500"></div>
      </div>
    );
  }

  if (pendingVerification) {
    return (
      <div className="min-h-screen bg-surface text-ink p-8 max-w-4xl mx-auto">
        <PendingCoachBanner />
        <Link to="/coach/search" className="text-accent-400 hover:text-accent-300">
          ← Back to Search
        </Link>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="min-h-screen bg-surface text-ink flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-display uppercase tracking-tight text-2xl font-bold text-ink mb-4">Player Not Found</h1>
          <Link to="/coach/search" className="text-accent-400 hover:text-accent-300">
            Back to Search
          </Link>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Eye },
    { id: 'stats', label: 'Stats', icon: Target },
    { id: 'measurements', label: 'Measurements', icon: Ruler },
    { id: 'highlights', label: 'Highlights', icon: Award },
    { id: 'academic', label: 'Academic', icon: GraduationCap },
  ];

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Header */}
      <div className="bg-surface-card border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4">
            <Link
              to="/coach/search"
              className="text-ink-muted hover:text-ink transition-colors"
            >
              ← Back to Search
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Player Header */}
        <div className="bg-surface-card border border-surface-border rounded-lg p-8 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 bg-surface-hover rounded-full flex items-center justify-center">
                <Users className="w-12 h-12 text-ink-muted" />
              </div>

              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="font-display uppercase tracking-tight text-3xl font-bold text-ink">{player.name}</h1>
                  {player.verified && (
                    <Award className="w-6 h-6 text-accent-400" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-ink-muted mb-3">
                  <span className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    {player.position || 'ATH'}
                  </span>
                  {(player.city || (player.state && player.state !== '—')) && (
                    <span className="flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      {[player.city, player.state && player.state !== '—' ? player.state : ''].filter(Boolean).join(', ')}
                    </span>
                  )}
                  {(player.school || player.gradYear) && (
                    <span className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4" />
                      {[player.school, player.gradYear ? `Class of ${player.gradYear}` : null].filter(Boolean).join(' • ')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-1">
                    {renderStars(player.stars ?? 0)}
                  </div>
                  {player.rating != null && (
                    <span className="text-accent-400 font-semibold">G5 Index: {player.rating}</span>
                  )}
                  {player.breakoutScore != null && (
                    <span className="text-green-400 font-semibold">Breakout Score: {player.breakoutScore}</span>
                  )}
                  <span className="text-yellow-400 font-semibold">NIL Points: {(player.nilPoints ?? 0).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant={isSaved ? 'danger' : 'ghost'}
                onClick={toggleSavePlayer}
                className="gap-2"
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save Player'}
              </Button>

              <Button onClick={sendMessage} className="gap-2">
                <MessageSquare className="w-4 h-4" />
                Contact Player
              </Button>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-2 mb-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/50 focus-visible:ring-offset-2 ${
                activeTab === tab.id
                  ? 'bg-accent-500 text-white'
                  : 'bg-surface-card text-ink-muted hover:bg-surface-hover'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="bg-surface-card border border-surface-border rounded-lg p-8">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-4">Quick Stats</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="text-2xl font-bold text-green-400 mb-1">
                      {player.rating ?? player.breakoutScore ?? '—'}
                    </div>
                    <div className="text-ink-muted">{player.rating != null ? 'G5 Index' : 'Breakout Score'}</div>
                  </div>
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="text-2xl font-bold text-yellow-400 mb-1">{(player.nilPoints ?? 0).toLocaleString()}</div>
                    <div className="text-ink-muted">NIL Points</div>
                  </div>
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="text-2xl font-bold text-accent-400 mb-1">{player.offers.length}</div>
                    <div className="text-ink-muted">Offers Received</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-4">Physical Profile</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Ruler className="w-5 h-5 text-ink-muted" />
                      <span className="text-ink-muted">Height</span>
                    </div>
                    <div className="text-xl font-semibold text-ink">{player.height ?? 'Not measured'}</div>
                  </div>
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Weight className="w-5 h-5 text-ink-muted" />
                      <span className="text-ink-muted">Weight</span>
                    </div>
                    <div className="text-xl font-semibold text-ink">{player.weight != null ? `${player.weight} lbs` : 'Not measured'}</div>
                  </div>
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="w-5 h-5 text-ink-muted" />
                      <span className="text-ink-muted">Archetype</span>
                    </div>
                    <div className="text-xl font-semibold text-ink">{player.archetype || player.segment?.replace('_', ' ') || '—'}</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-4">College Offers</h3>
                {player.offers.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {player.offers.map((offer, index) => (
                      <span key={index} className="bg-accent-500 text-white px-3 py-1 rounded-full text-sm">
                        {offer}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-ink-muted">No offers yet</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'stats' && (
            <div>
              <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-6">Season Statistics</h3>
              {player.stats && Object.keys(player.stats).length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-surface-border">
                        <th className="pb-3 text-ink-muted font-medium">Category</th>
                        <th className="pb-3 text-ink-muted font-medium">Stat</th>
                        <th className="pb-3 text-ink-muted font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {Object.entries(player.stats).map(([key, value]) => (
                        <tr key={key} className="py-3">
                          <td className="py-3 text-ink capitalize">{key.replace(/([A-Z])/g, ' $1')}</td>
                          <td className="py-3 text-ink-muted">{key}</td>
                          <td className="py-3 text-ink font-semibold">{value || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-ink-muted">No verified game statistics recorded yet.</p>
              )}
            </div>
          )}

          {activeTab === 'measurements' && (
            <div>
              <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-6">Combine Measurements</h3>
              {player.combineStats ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Object.entries(player.combineStats)
                    .filter(([key]) => key !== 'verified')
                    .map(([key, raw]) => {
                      const entry: unknown = raw;
                      const isTagged =
                        entry !== null &&
                        typeof entry === 'object' &&
                        'value' in (entry as Record<string, unknown>);
                      const displayValue = isTagged
                        ? (entry as { value: string | number | null }).value
                        : (entry as string | number | null | undefined);
                      const source = isTagged
                        ? (entry as { source?: string | null }).source
                        : null;
                      return (
                        <div key={key} className="bg-surface-hover rounded-lg p-4">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-ink-muted capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                            {source && (
                              <span className="text-[11px] uppercase tracking-wider text-ink-muted">
                                {source.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                          <div className="text-xl font-semibold text-ink">{displayValue || 'Not measured'}</div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <p className="text-ink-muted">No combine measurements recorded yet.</p>
              )}
            </div>
          )}

          {activeTab === 'highlights' && (
            <div>
              <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-6">Highlight Videos</h3>
              {player.highlights.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {player.highlights.map((highlight, index) => (
                    <div key={highlight.id ?? index} className="bg-surface-hover rounded-lg overflow-hidden">
                      <div className="aspect-video bg-black flex items-center justify-center">
                        {highlight.url ? (
                          <video
                            src={highlight.url}
                            poster={highlight.thumbnailUrl || undefined}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center text-ink">
                            <Award className="w-12 h-12 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Video unavailable</p>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <h4 className="text-ink font-medium mb-1">{highlight.title}</h4>
                        <p className="text-ink-muted text-sm">
                          {highlight.locked ? 'Premium Content - Contact Required' : 'Available to Coaches'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-ink-muted">No highlights available</p>
              )}
            </div>
          )}

          {activeTab === 'academic' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display uppercase tracking-tight text-xl font-semibold text-ink mb-4">Academic Profile</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-surface-hover rounded-lg p-4">
                    <div className="text-ink-muted mb-1">GPA</div>
                    <div className="text-2xl font-semibold text-ink">{player.gpa ?? '—'}</div>
                  </div>
                  {player.academicProfile?.major && (
                    <div className="bg-surface-hover rounded-lg p-4">
                      <div className="text-ink-muted mb-1">Intended Major</div>
                      <div className="text-xl font-semibold text-ink">{player.academicProfile.major}</div>
                    </div>
                  )}
                  {player.academicProfile?.act && (
                    <div className="bg-surface-hover rounded-lg p-4">
                      <div className="text-ink-muted mb-1">ACT Score</div>
                      <div className="text-2xl font-semibold text-ink">{player.academicProfile.act}</div>
                    </div>
                  )}
                  {player.academicProfile?.sat && (
                    <div className="bg-surface-hover rounded-lg p-4">
                      <div className="text-ink-muted mb-1">SAT Score</div>
                      <div className="text-2xl font-semibold text-ink">{player.academicProfile.sat}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}