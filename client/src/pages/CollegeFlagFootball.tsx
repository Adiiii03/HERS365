import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, GraduationCap, Star, ArrowRight, Award } from 'lucide-react';
import { UPDATED_COLLEGE_PROGRAMS, DIVISION_FILTERS } from '../data/collegePrograms';

const FLAME = '#8B3BFF';
const LINE = 'rgba(255,255,255,0.07)';
const MUTED = '#8a8a86';
const MUTED_2 = '#5a5a56';
const DISP = "'Barlow Condensed', sans-serif";

const STATS = [
  { label: 'Varsity Programs Tracked', val: `${UPDATED_COLLEGE_PROGRAMS.length}+` },
  { label: 'States Represented', val: '20+' },
  { label: 'Scholarship Schools', val: `${UPDATED_COLLEGE_PROGRAMS.filter(c => c.hasScholarships).length}+` },
  { label: 'Projected Growth (5yr)', val: '3×' },
];

export const CollegeFlagFootball = () => {
  const navigate = useNavigate();
  const [division, setDivision] = useState<string>('All');

  const visiblePrograms = UPDATED_COLLEGE_PROGRAMS.filter(
    (c) => division === 'All' || c.division === division,
  );

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '40px 20px 120px' }}>
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: FLAME }}>
          <GraduationCap size={13} /> COLLEGE PROGRAMS
        </div>
        <h1 style={{ fontFamily: DISP, fontSize: '2.4rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.02em', margin: '0 0 10px', lineHeight: 1 }}>College Flag Football.</h1>
        <p style={{ color: MUTED, fontSize: '0.88rem', maxWidth: 560, lineHeight: 1.65 }}>
          Updated directory of active NCAA Division I, II, III, NAIA, and NJCAA varsity women&apos;s flag football programs and scholarship pathways.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 28 }}>
        {STATS.map((s) => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${LINE}`, borderRadius: 12, padding: '16px 14px', textAlign: 'center' }}>
            <div style={{ fontFamily: DISP, fontSize: '1.8rem', fontWeight: 900, color: FLAME, lineHeight: 1 }}>{s.val}</div>
            <div style={{ fontSize: '0.65rem', color: MUTED, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 5 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {DIVISION_FILTERS.map((d) => {
          const active = division === d;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDivision(d)}
              style={{
                padding: '6px 14px',
                borderRadius: 99,
                border: `1px solid ${active ? FLAME : LINE}`,
                background: active ? `${FLAME}22` : 'rgba(255,255,255,0.02)',
                color: active ? '#fff' : MUTED,
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {d}
            </button>
          );
        })}
      </div>

      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={16} color={FLAME} />
            <span style={{ fontFamily: DISP, fontSize: '1.1rem', fontWeight: 800, textTransform: 'uppercase' }}>
              Active Programs ({visiblePrograms.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/recruiting')}
            style={{ background: 'none', border: 'none', color: FLAME, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
          >
            Open Recruiting Hub →
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {visiblePrograms.map((c) => {
            const divColor = c.division === 'NAIA' ? FLAME : c.division === 'NCAA DI' ? '#4ade80' : c.division === 'NCAA DII' ? '#60a5fa' : c.division === 'NJCAA' ? '#fbbf24' : '#a78bfa';
            return (
              <div key={c.id} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${LINE}`, borderRadius: 12, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#f4f4f2', marginBottom: 3 }}>{c.name}</div>
                  <div style={{ fontSize: '0.72rem', color: MUTED }}>{c.note || `${c.conference} · ${c.city}, ${c.state}`}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {c.hasScholarships && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 7px', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.28)', borderRadius: 99, fontSize: '0.6rem', fontWeight: 700, color: '#4ade80' }}>
                        <Award size={10} /> Aid
                      </span>
                    )}
                    <span style={{ padding: '2px 8px', background: `${divColor}15`, border: `1px solid ${divColor}30`, borderRadius: 99, fontSize: '0.62rem', fontWeight: 700, color: divColor }}>{c.division}</span>
                  </div>
                  <span style={{ fontSize: '0.65rem', color: MUTED_2 }}>{c.city}, {c.state} · {c.conference}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate('/college-fit')}
        style={{ width: '100%', textAlign: 'left', background: `${FLAME}10`, border: `1px solid ${FLAME}30`, borderRadius: 14, padding: '20px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, cursor: 'pointer' }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Star size={14} color={FLAME} />
            <span style={{ fontFamily: DISP, fontSize: '1rem', fontWeight: 800, textTransform: 'uppercase', color: '#fff' }}>Use the College Fit Calculator</span>
          </div>
          <p style={{ color: MUTED, fontSize: '0.78rem', margin: 0 }}>Enter your GPA and HERS Rating to see which of these programs match your profile.</p>
        </div>
        <ArrowRight size={18} color={FLAME} />
      </button>
    </div>
  );
};
