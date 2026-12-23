import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Video, Upload, Play, Pause, Tag, ChevronRight, CheckCircle2,
  X, Plus, Scissors, AlertCircle, RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { apiFetch, errorMessage } from '../lib/api';

const FLAME = '#8B3BFF';
const LINE = 'rgba(255,255,255,0.07)';
const MUTED = '#8a8a86';
const MUTED_2 = '#5a5a56';
const INK_2 = '#111111';
const DISP = "'Barlow Condensed', sans-serif";

type Step = 'upload' | 'details' | 'publish';
type AspectMode = '9:16' | '16:9';

const TAG_OPTIONS = ['Highlight', 'TD', 'Route', 'Defense', 'Speed', 'Training', 'Game Film', '7v7'];

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VideoStudio = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showNotification } = useNotifications();

  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [aspectMode, setAspectMode] = useState<AspectMode>('9:16');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>(['Highlight']);
  const [shareToGrid, setShareToGrid] = useState(true);
  const [published, setPublished] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = (f: File) => {
    if (!f.type.startsWith('video/')) {
      showNotification('error', 'Unsupported File', 'Please select an MP4, MOV, or WebM video file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setTitle(f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80));
    setPublishError(null);
    setDuration(0);
    setTrimStart(0);
    setTrimEnd(0);
    setStep('details');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur = Number.isFinite(vid.duration) ? vid.duration : 0;
    setDuration(dur);
    setTrimStart(0);
    setTrimEnd(Math.max(dur, 0));
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || trimEnd <= trimStart) return;
    if (vid.currentTime >= trimEnd) {
      vid.currentTime = trimStart;
      if (playing) {
        vid.pause();
        setPlaying(false);
      }
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (playing) {
      vid.pause();
      setPlaying(false);
    } else {
      if (vid.currentTime < trimStart || (trimEnd > trimStart && vid.currentTime >= trimEnd)) {
        vid.currentTime = trimStart;
      }
      vid.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const previewTrimWindow = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = trimStart;
    vid.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const publish = async () => {
    if (!file || !user?.id) {
      setPublishError('Please sign in and choose a video clip first.');
      return;
    }
    setUploading(true);
    setPublishError(null);
    try {
      const presign = await apiFetch<{ uploadUrl: string; publicUrl: string }>('/api/upload/video/presign', {
        method: 'POST',
        body: JSON.stringify({
          contentType: file.type || 'video/mp4',
          size: file.size,
        }),
      });

      const putRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error('Failed to upload video to storage.');
      }

      const clipSettings = {
        title: title.trim(),
        tags,
        trimStart: Number(trimStart.toFixed(2)),
        trimEnd: Number(trimEnd.toFixed(2)),
        aspectRatio: aspectMode,
      };

      await apiFetch(`/api/players/${user.id}/highlights`, {
        method: 'POST',
        body: JSON.stringify({
          videoUrl: presign.publicUrl,
          category: tags[0] || 'Highlight',
          season: String(new Date().getFullYear()),
          clipSettings,
        }),
      });

      if (shareToGrid) {
        const tagLine = tags.map((t) => `#${t.replace(/\s+/g, '')}`).join(' ');
        await apiFetch('/api/posts', {
          method: 'POST',
          body: JSON.stringify({
            content: `${title.trim()}${tagLine ? ` ${tagLine}` : ''} #HERS365`,
            mediaUrl: presign.publicUrl,
            mediaType: 'video',
          }),
        }).catch(() => {});
      }

      setPublished(true);
      setStep('publish');
      showNotification('success', 'Highlight Published!', 'Your edited highlight clip is live.');
    } catch (err) {
      const msg = errorMessage(err, 'Video upload is not enabled on this server yet.');
      setPublishError(
        msg.includes('not available') || msg.includes('MEDIA_UPLOAD_DISABLED')
          ? 'Video uploads require verified guardian approval and cloud storage activation on the server.'
          : msg,
      );
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setTitle('');
    setTags(['Highlight']);
    setPublished(false);
    setPublishError(null);
    setDuration(0);
    setTrimStart(0);
    setTrimEnd(0);
    setStep('upload');
    setPlaying(false);
  };

  const STEPS: { id: Step; label: string }[] = [
    { id: 'upload', label: 'Upload' },
    { id: 'details', label: 'Edit & Trim' },
    { id: 'publish', label: 'Publish' },
  ];

  const clippedLength = Math.max(0, (trimEnd || duration) - trimStart);

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '40px 20px 120px' }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: FLAME }}>
          <Video size={13} /> HIGHLIGHT VIDEO STUDIO
        </div>
        <h1 style={{ fontFamily: DISP, fontSize: '2.4rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.02em', margin: '0 0 8px', lineHeight: 1 }}>
          Edit & Post Highlight.
        </h1>
        <p style={{ color: MUTED, fontSize: '0.85rem', margin: 0 }}>
          Upload game film, set your start & end trim markers, and publish directly to your profile and The Grid.
        </p>
      </div>

      {/* Step indicator */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 32 }}>
        {STEPS.map((s, i) => {
          const active = s.id === step;
          const done = STEPS.findIndex((x) => x.id === step) > i;
          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: done ? FLAME : active ? `${FLAME}22` : 'rgba(255,255,255,0.05)', border: `1.5px solid ${done || active ? FLAME : LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800, color: done ? '#fff' : active ? FLAME : MUTED, flexShrink: 0 }}>
                  {done ? '✓' : i + 1}
                </div>
                <span style={{ fontSize: '0.72rem', fontWeight: active ? 700 : 500, color: active ? '#f4f4f2' : MUTED_2 }}>{s.label}</span>
              </div>
              {i < STEPS.length - 1 && <ChevronRight size={14} color={LINE} style={{ margin: '0 8px' }} />}
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* UPLOAD STEP */}
        {step === 'upload' && (
          <motion.div key="upload" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${dragOver ? FLAME : LINE}`,
                borderRadius: 18, padding: '52px 32px', textAlign: 'center',
                background: dragOver ? `${FLAME}08` : 'rgba(255,255,255,0.02)',
                cursor: 'pointer', transition: 'all 0.18s',
              }}
            >
              <input ref={fileRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
              <Upload size={36} color={dragOver ? FLAME : MUTED_2} style={{ marginBottom: 14 }} />
              <div style={{ fontFamily: DISP, fontSize: '1.2rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-0.01em', marginBottom: 8 }}>
                {dragOver ? 'Drop to Upload' : 'Select Highlight Clip'}
              </div>
              <div style={{ color: MUTED, fontSize: '0.82rem', marginBottom: 16 }}>Drag & drop or tap to browse — MP4, MOV, WebM up to 500 MB</div>
              <motion.div whileTap={{ scale: 0.96 }} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 20px', background: FLAME, color: '#fff', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700, fontFamily: DISP, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                <Plus size={14} /> Choose Video File
              </motion.div>
            </div>

            <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              {[
                { title: 'Highlight Clips', desc: 'Best plays from games' },
                { title: 'Training Film', desc: 'Route work, drills, conditioning' },
                { title: 'Game Reels', desc: 'Full drive or red zone series' },
              ].map((c) => (
                <div key={c.title} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${LINE}`, borderRadius: 12, padding: '14px 14px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#e4e4e2', marginBottom: 4 }}>{c.title}</div>
                  <div style={{ fontSize: '0.7rem', color: MUTED_2 }}>{c.desc}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* EDIT & DETAILS STEP */}
        {step === 'details' && file && previewUrl && (
          <motion.div key="details" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            {/* Video preview */}
            <div
              style={{
                position: 'relative',
                borderRadius: 14,
                overflow: 'hidden',
                background: '#000',
                marginBottom: 16,
                maxWidth: aspectMode === '9:16' ? 320 : '100%',
                marginLeft: 'auto',
                marginRight: 'auto',
                aspectRatio: aspectMode === '9:16' ? '9/16' : '16/9',
              }}
            >
              <video
                ref={videoRef}
                src={previewUrl}
                playsInline
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setPlaying(false)}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
              <div onClick={togglePlay} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: playing ? 'transparent' : 'rgba(0,0,0,0.4)' }}>
                {!playing && (
                  <div style={{ width: 52, height: 52, borderRadius: '50%', background: FLAME, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Play size={22} color="#fff" fill="#fff" />
                  </div>
                )}
              </div>
              {playing && (
                <button onClick={togglePlay} style={{ position: 'absolute', bottom: 10, right: 10, background: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                  <Pause size={16} />
                </button>
              )}
              <button onClick={reset} aria-label="Remove video" style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                <X size={14} />
              </button>
            </div>

            {/* Trim & Framing Controls */}
            <div style={{ background: INK_2, border: `1px solid ${LINE}`, borderRadius: 14, padding: '16px 20px', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#e4e4e2' }}>
                  <Scissors size={14} color={FLAME} /> Clip Editor ({formatSeconds(clippedLength)})
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['9:16', '16:9'] as AspectMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAspectMode(mode)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        border: 'none',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: aspectMode === mode ? FLAME : 'rgba(255,255,255,0.06)',
                        color: aspectMode === mode ? '#fff' : MUTED,
                      }}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {duration > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 10 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: MUTED, marginBottom: 4 }}>
                      <span>Start</span>
                      <span>{formatSeconds(trimStart)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, trimEnd - 0.5)}
                      step={0.5}
                      value={trimStart}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setTrimStart(v);
                        if (videoRef.current) videoRef.current.currentTime = v;
                      }}
                      style={{ width: '100%', accentColor: FLAME }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: MUTED, marginBottom: 4 }}>
                      <span>End</span>
                      <span>{formatSeconds(trimEnd)}</span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(duration, trimStart + 0.5)}
                      max={duration}
                      step={0.5}
                      value={trimEnd}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setTrimEnd(v);
                        if (videoRef.current) videoRef.current.currentTime = Math.max(trimStart, v - 1);
                      }}
                      style={{ width: '100%', accentColor: FLAME }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={previewTrimWindow}
                  style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(139,59,255,0.15)', border: `1px solid ${FLAME}44`, color: '#e9d5ff', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Play size={12} /> Preview Cut
                </button>
                <button
                  type="button"
                  onClick={() => { setTrimStart(0); setTrimEnd(duration); }}
                  style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: `1px solid ${LINE}`, color: MUTED, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <RotateCcw size={12} /> Reset Trim
                </button>
              </div>
            </div>

            <div style={{ background: INK_2, border: `1px solid ${LINE}`, borderRadius: 14, padding: '20px 22px', marginBottom: 16 }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: MUTED_2, marginBottom: 8 }}>Title</div>
              <input className="k-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Route running vs Oak Hill — Week 4" maxLength={80} style={{ width: '100%', padding: '10px 14px', marginBottom: 18 }} />

              <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: MUTED_2, marginBottom: 10 }}>
                <Tag size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 5 }} />Tags
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 16 }}>
                {TAG_OPTIONS.map((t) => (
                  <motion.button key={t} type="button" whileTap={{ scale: 0.93 }} onClick={() => toggleTag(t)} style={{ padding: '5px 12px', borderRadius: 99, border: 'none', cursor: 'pointer', background: tags.includes(t) ? FLAME : 'rgba(255,255,255,0.06)', color: tags.includes(t) ? '#fff' : MUTED, fontSize: '0.72rem', fontWeight: 700 }}>{t}</motion.button>
                ))}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#d4d4d8', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={shareToGrid}
                  onChange={(e) => setShareToGrid(e.target.checked)}
                  style={{ accentColor: FLAME }}
                />
                Also publish this highlight to The Grid feed
              </label>
            </div>

            {publishError && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '12px 14px', color: '#fca5a5', fontSize: '0.8rem', marginBottom: 16 }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{publishError}</span>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={reset} style={{ padding: '12px 20px', background: 'rgba(255,255,255,0.05)', border: `1px solid ${LINE}`, borderRadius: 10, color: MUTED, fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', flex: 0 }}>Back</motion.button>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={publish} disabled={!title.trim() || uploading} style={{ flex: 1, padding: '12px 24px', background: title.trim() ? FLAME : 'rgba(139, 59, 255,0.3)', color: '#fff', border: 'none', borderRadius: 10, fontSize: '0.85rem', fontWeight: 700, fontFamily: DISP, letterSpacing: '0.06em', textTransform: 'uppercase', cursor: title.trim() ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {uploading ? (
                  <><span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />Uploading…</>
                ) : 'Publish Clip'}
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* PUBLISH STEP */}
        {step === 'publish' && published && (
          <motion.div key="publish" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center', padding: '32px 24px' }}>
            <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 280, damping: 18 }}>
              <CheckCircle2 size={52} color="#4ade80" style={{ marginBottom: 18 }} />
            </motion.div>
            <h2 style={{ fontFamily: DISP, fontSize: '1.8rem', fontWeight: 900, textTransform: 'uppercase', margin: '0 0 10px' }}>Clip Published!</h2>
            <p style={{ color: MUTED, fontSize: '0.88rem', marginBottom: 28 }}>"{title}" is live on your profile and visible to coaches.</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={reset} style={{ padding: '11px 22px', background: FLAME, color: '#fff', border: 'none', borderRadius: 99, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}>Upload Another</motion.button>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={() => navigate('/profile')} style={{ padding: '11px 22px', background: 'rgba(255,255,255,0.06)', border: `1px solid ${LINE}`, borderRadius: 99, fontSize: '0.8rem', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>View My Profile</motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
