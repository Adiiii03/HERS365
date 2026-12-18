import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { Capacitor } from '@capacitor/core'
import './index.css'
import App from '@/App'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

// Automatically route relative API requests to the backend server in iOS Simulator / native mobile apps
const originalFetch = window.fetch;
window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
  let url = input;
  if (typeof url === 'string' && url.startsWith('/api')) {
    // Only treat Capacitor native apps (where capacitor.config sets hostname: 'hers365.app')
    // or non-Vite localhost embeds as cross-origin; live web hers365.app uses same-origin /api.
    const isMobileOrCustom =
      Capacitor.isNativePlatform() ||
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && window.location.port !== '5173' && window.location.port !== '4173');
    // Only prepend an absolute API origin. A path-style value (e.g. "/api") would
    // double the prefix and 404 (/api/api/...), so ignore anything that isn't http(s).
    const configured = import.meta.env.VITE_API_URL;
    const baseUrl = (configured && /^https?:\/\//.test(configured))
      ? configured.replace(/\/+$/, '')
      : (isMobileOrCustom ? 'https://srv1829607.hstgr.cloud' : '');
    url = `${baseUrl}${url}`;
  }
  return originalFetch(url, init);
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <App />
    </GoogleOAuthProvider>
  </StrictMode>,
)
