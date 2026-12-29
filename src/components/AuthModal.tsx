import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Cloud sync is not configured in this environment.');
      return;
    }

    setError(null);
    setSuccessMsg(null);
    setIsBusy(true);

    try {
      if (tab === 'signin') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onClose();
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.split('@')[0],
            },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          onClose();
        } else {
          setSuccessMsg(
            'Account created! Check your email inbox to confirm your address, then sign in.'
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleMagicLink = async () => {
    if (!supabase) return;
    if (!email.trim()) {
      setError('Enter your email address first to receive a Magic Link.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setIsBusy(true);

    try {
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (otpErr) throw otpErr;
      setSuccessMsg(`Magic sign-in link sent to ${email.trim()}. Check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send Magic Link.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div className="modal-card auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Cloud size={19} />
            <h3 id="auth-modal-title">Sync Your Quran Journey</h3>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close sign-in dialog"
          >
            <X size={18} />
          </button>
        </div>

        <p className="auth-modal-sub">
          Sign in to back up and sync your Hasanat, reading streaks, Night Sunnah checklist, and
          bedtime reminders across devices. Any progress already on this device merges automatically.
        </p>

        {!isSupabaseConfigured ? (
          <div className="inline-alert" role="alert">
            <AlertCircle size={16} />
            <span>Supabase environment keys are not configured.</span>
          </div>
        ) : (
          <>
            <div className="filter-tabs auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signin'}
                className={`filter-tab flex-1 ${tab === 'signin' ? 'filter-tab-active' : ''}`}
                onClick={() => {
                  setTab('signin');
                  setError(null);
                  setSuccessMsg(null);
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                className={`filter-tab flex-1 ${tab === 'signup' ? 'filter-tab-active' : ''}`}
                onClick={() => {
                  setTab('signup');
                  setError(null);
                  setSuccessMsg(null);
                }}
              >
                Create Account
              </button>
            </div>

            <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
              {tab === 'signup' && (
                <div className="reel-field">
                  <label className="dash-editor-label" htmlFor="auth-display-name">
                    Display Name
                  </label>
                  <div className="search-input-wrap">
                    <User size={15} className="search-icon" />
                    <Input
                      id="auth-display-name"
                      type="text"
                      className="pl-9"
                      placeholder="e.g. Ayo"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="reel-field">
                <label className="dash-editor-label" htmlFor="auth-email">
                  Email Address
                </label>
                <div className="search-input-wrap">
                  <Mail size={15} className="search-icon" />
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    className="pl-9"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="reel-field">
                <label className="dash-editor-label" htmlFor="auth-password">
                  Password
                </label>
                <div className="search-input-wrap">
                  <Lock size={15} className="search-icon" />
                  <Input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    className="pl-9"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              {error && (
                <div className="inline-alert" role="alert">
                  <AlertCircle size={15} />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="auth-success-box" role="status">
                  <CheckCircle2 size={15} />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary btn-full"
                disabled={isBusy}
              >
                {isBusy && <Loader2 size={15} className="animate-spin" />}
                <span>{tab === 'signin' ? 'Sign In & Sync' : 'Create Account'}</span>
              </button>

              {tab === 'signin' && (
                <button
                  type="button"
                  className="btn-secondary btn-full btn-sm"
                  disabled={isBusy}
                  onClick={() => void handleMagicLink()}
                >
                  <Sparkles size={14} />
                  <span>Email Me a Passwordless Magic Link</span>
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
};
