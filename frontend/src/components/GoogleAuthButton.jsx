import { AlertCircle, Check, Copy, ExternalLink, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage } from '../services/api';
import { authService } from '../services/authService';

let gsiScriptPromise = null;

const loadGoogleGsiScript = () => {
  if (typeof window === 'undefined') return Promise.reject(new Error('Window unavailable'));
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Identity Services script.'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
};

const GoogleLogo = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const GoogleAuthButton = ({ mode = 'login', onSuccess, disabled = false }) => {
  const { googleLogin } = useAuth();
  const { toast } = useToast();

  const [clientId, setClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const [busy, setBusy] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  useEffect(() => {
    let active = true;
    if (clientId) return undefined;

    authService
      .getConfig()
      .then((res) => {
        if (active && res?.data?.googleClientId) {
          setClientId(res.data.googleClientId);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [clientId]);

  const handleGoogleClick = async () => {
    if (!clientId) {
      setShowSetupModal(true);
      return;
    }

    try {
      setBusy(true);
      const google = await loadGoogleGsiScript();
      if (!google?.accounts?.oauth2) {
        throw new Error('Google Sign-In failed to initialize.');
      }

      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (tokenResponse?.error || !tokenResponse?.access_token) {
            setBusy(false);
            if (tokenResponse?.error !== 'access_denied') {
              toast.error(tokenResponse?.error_description || 'Google authentication was cancelled.');
            }
            return;
          }

          try {
            const result = await googleLogin({ accessToken: tokenResponse.access_token });
            toast.success(
              result.isNewUser
                ? `Welcome to Smart Queue, ${result.user.name}!`
                : `Welcome back, ${result.user.name}!`
            );
            onSuccess?.(result.user, result.isNewUser);
          } catch (err) {
            toast.error(extractErrorMessage(err, 'Google sign-in failed.'));
          } finally {
            setBusy(false);
          }
        },
        error_callback: () => {
          setBusy(false);
          toast.error('Google Sign-In popup was closed or blocked.');
        },
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      setBusy(false);
      toast.error(extractErrorMessage(err, 'Unable to connect to Google Sign-In.'));
    }
  };

  const label = mode === 'register' ? 'Sign up with Google' : 'Continue with Google';
  const envSnippet = `GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com\nVITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com`;

  const handleCopyEnv = () => {
    navigator.clipboard?.writeText(envSnippet);
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={handleGoogleClick}
        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-semibold text-sm shadow-xs transition-all duration-150 disabled:opacity-60 active:scale-[0.99]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> : <GoogleLogo />}
        <span>{busy ? 'Connecting to Google...' : label}</span>
      </button>

      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 relative animate-fade-up">
            <button
              type="button"
              onClick={() => setShowSetupModal(false)}
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Close setup guide"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5 text-amber-600 mb-2">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Google OAuth Configuration Needed
              </span>
            </div>

            <h3 className="text-lg font-bold text-slate-900">Enable Google Sign-In</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              The Google OAuth endpoints are active, but no Google Client ID has been configured in
              your environment yet.
            </p>

            <ol className="mt-4 space-y-2 text-xs text-slate-700 list-decimal list-inside">
              <li>
                Create an OAuth 2.0 Web Client ID in{' '}
                <a
                  href="https://console.cloud.google.com/apis/credentials"
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-600 font-semibold hover:underline inline-flex items-center gap-1"
                >
                  Google Cloud Console <ExternalLink className="h-3 w-3" />
                </a>
                .
              </li>
              <li>
                Add <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">http://localhost:5173</code>{' '}
                to Authorized JavaScript origins.
              </li>
              <li>
                Set <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">GOOGLE_CLIENT_ID</code> in{' '}
                <code className="font-mono">backend/.env</code> (and optionally{' '}
                <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in{' '}
                <code className="font-mono">frontend/.env</code>).
              </li>
            </ol>

            <div className="mt-4 rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] font-mono relative">
              <pre className="overflow-x-auto pr-8">{envSnippet}</pre>
              <button
                type="button"
                onClick={handleCopyEnv}
                className="absolute right-2.5 top-2.5 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Copy snippet"
              >
                {copiedEnv ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSetupModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default GoogleAuthButton;
