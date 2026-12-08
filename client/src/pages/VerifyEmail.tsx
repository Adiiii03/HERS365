import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { apiFetch, errorMessage } from '../lib/api';

const FLAME = '#8B3BFF';
const INK   = '#0a0a0a';
const TEXT  = '#f4f4f2';
const MUTED = '#9a9a96';
const DISP  = "'Barlow Condensed', sans-serif";
const BODY  = "'DM Sans', sans-serif";

export function VerifyEmail() {
  const [params] = useSearchParams();
  const navigate  = useNavigate();
  const token = params.get('token');
  const code = params.get('code');
  const role = params.get('role');
  // Derive the missing-token error state during render so we never synchronously
  // setState from inside the effect — that pattern triggers a cascading render
  // and the react-compiler lint rule blocks it.
  const hasVerifier = Boolean(token || code);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(hasVerifier ? 'loading' : 'error');
  const [message, setMessage] = useState(hasVerifier ? '' : 'Verification link is missing a token. Check the link in your email.');

  useEffect(() => {
    if (!hasVerifier) return;
    const req = code
      ? apiFetch('/api/auth/verify-code', {
          method: 'POST',
          body: JSON.stringify({ token: token ?? undefined, code, role: role ?? undefined }),
        })
      : apiFetch('/api/auth/email/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token }),
        });

    req
      .then((res: any) => {
        setStatus('success');
        setMessage(res.message || 'Your email is verified.');
      })
      .catch((err: unknown) => {
        setStatus('error');
        setMessage(errorMessage(err, 'Verification link is invalid or expired.'));
      });
  }, [hasVerifier, token, code, role]);

  const successDest = role === 'coach' ? '/coach/dashboard' : role === 'parent' ? '/parent/dashboard' : '/';
  const successLabel = role === 'coach' ? 'Go to Coach Portal' : role === 'parent' ? 'Go to Parent Portal' : 'Go to my profile';

  return (
    <div style={{
      display: 'flex', minHeight: '100vh', background: INK,
      color: TEXT, fontFamily: BODY,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        maxWidth: 440, width: '100%', margin: '0 24px',
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: 20, padding: '40px 36px', textAlign: 'center',
      }}>
        <div style={{ fontFamily: DISP, fontSize: 28, fontWeight: 700, letterSpacing: 1, color: FLAME, marginBottom: 28 }}>
          H.E.R.S.365
        </div>

        {status === 'loading' && (
          <>
            <Loader2 size={40} style={{ color: FLAME, margin: '0 auto 16px', display: 'block', animation: 'spin 1s linear infinite' }} />
            <p style={{ color: MUTED, fontSize: 15 }}>Verifying your email...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle size={48} style={{ color: '#22c55e', margin: '0 auto 16px', display: 'block' }} />
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px' }}>You're verified</h1>
            <p style={{ color: MUTED, fontSize: 15, margin: '0 0 28px' }}>{message}</p>
            <button
              onClick={() => navigate(successDest)}
              style={{
                background: FLAME, color: '#fff', border: 'none', borderRadius: 10,
                padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer', width: '100%',
              }}
            >
              {successLabel}
            </button>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle size={48} style={{ color: '#ef4444', margin: '0 auto 16px', display: 'block' }} />
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px' }}>Verification failed</h1>
            <p style={{ color: MUTED, fontSize: 15, margin: '0 0 28px' }}>{message}</p>
            <button
              onClick={() => navigate('/auth')}
              style={{
                background: 'rgba(255,255,255,0.06)', color: TEXT, border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer', width: '100%',
              }}
            >
              Back to sign in
            </button>
          </>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
