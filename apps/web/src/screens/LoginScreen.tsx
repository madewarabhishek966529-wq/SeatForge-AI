import React, { useState } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth, useTheme } from '../lib/auth';
import { useRouter } from '../lib/router';
import { IconEye, IconGrid, IconMoon, IconSun } from '../components/Icons';
import { Banner, Button, FormField } from '../components/UI';

const DEMO_ACCOUNTS = [
  { label: 'Coordinator', email: 'coordinator@seatforge.edu', pass: 'CoordPass2026!' },
  { label: 'Admin', email: 'admin@seatforge.edu', pass: 'AdminPass2026!' },
  { label: 'Invigilator', email: 'invigilator@seatforge.edu', pass: 'InvigPass2026!' },
  { label: 'Auditor', email: 'auditor@seatforge.edu', pass: 'AuditPass2026!' },
];

export default function LoginScreen() {
  const { user, login, refresh, online } = useAuth();
  const { resolvedTheme, setThemePref } = useTheme();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; requestId?: string } | null>(null);

  // Forced password change state
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);

  if (user && !user.mustChangePassword) {
    navigate('/', { replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError({ message: 'Enter both your email address and password.' });
      return;
    }
    setBusy(true);
    try {
      const signed = await login(email.trim(), password);
      if (!signed.mustChangePassword) {
        navigate('/', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ message: err.message, requestId: err.requestId });
      } else {
        setError({ message: 'Unable to connect to the SeatForge server.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 12) {
      setPwError('New password must be at least 12 characters long.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/auth/password', {
        method: 'POST',
        body: { currentPassword: password, newPassword },
      });
      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Could not update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sf-login-page">
      <div className="sf-login-card">
        <div className="sf-between" style={{ marginBottom: 22 }}>
          <div className="sf-row" style={{ gap: 10 }}>
            <span className="sf-brand-mark"><IconGrid size={17} /></span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 18, lineHeight: '22px' }}>SeatForge</div>
              <div className="muted" style={{ fontSize: 12 }}>Rack It Up 2026 · Exam Operations</div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="sf-btn-icon"
            aria-label="Toggle theme"
            onClick={() => setThemePref(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            {resolvedTheme === 'dark' ? <IconSun /> : <IconMoon />}
          </Button>
        </div>

        {!online && (
          <div style={{ marginBottom: 16 }}>
            <Banner tone="warning" title="You are offline">Sign-in requires a connection to the API server.</Banner>
          </div>
        )}

        {user?.mustChangePassword ? (
          <form onSubmit={handlePasswordChange} className="sf-stack">
            <Banner tone="info" title="Password update required">
              Replace your temporary password (12+ characters) before continuing.
            </Banner>
            {pwError && <Banner tone="danger" title="Could not update password">{pwError}</Banner>}
            <FormField label="New password" htmlFor="new-pw" required hint="Minimum 12 characters.">
              <input
                id="new-pw"
                type="password"
                className="sf-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </FormField>
            <Button type="submit" variant="primary" size="lg" loading={busy}>Save new password</Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="sf-stack">
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Sign in to SeatForge</h1>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                Deterministic seating allocation and invigilator rostering.
              </p>
            </div>

            {error && (
              <Banner tone="danger" title="Sign-in failed" requestId={error.requestId}>
                {error.message}
              </Banner>
            )}

            <FormField label="Email address" htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                className="sf-input"
                autoComplete="username"
                placeholder="coordinator@seatforge.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  className="sf-input"
                  style={{ paddingRight: 40 }}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  aria-pressed={showPass}
                  onClick={() => setShowPass((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 6,
                    top: 3,
                    width: 30,
                    height: 30,
                    border: 0,
                    background: 'transparent',
                    color: 'var(--sf-text-secondary)',
                    cursor: 'pointer',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <IconEye size={16} />
                </button>
              </div>
            </FormField>

            <Button type="submit" variant="primary" size="lg" loading={busy} disabled={!online}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>

            <div style={{ borderTop: '1px solid var(--sf-border-default)', paddingTop: 14, marginTop: 4 }}>
              <div className="muted" style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 8 }}>
                Local development quick-fill accounts
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <Button
                    key={acc.label}
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                  >
                    {acc.label}
                  </Button>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
