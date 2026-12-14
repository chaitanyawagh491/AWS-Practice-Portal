import React, { useState } from 'react';
import { X, Lock, Mail, User, CheckCircle2, AlertCircle, Cloud, HardDrive } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../database/supabaseClient';

export default function AuthModal({ isOpen, onClose, authUser }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        setMessage('Signed in successfully. Your cloud progress is synced.');
        setTimeout(() => onClose(), 800);
      } else if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (err) throw err;
        setMessage('Account created! Check your email to confirm your registration.');
      } else if (mode === 'reset') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (err) throw err;
        setMessage('Password reset email sent. Check your inbox.');
      }
    } catch (err) {
      setError(err.message || 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setLoading(true);
    await supabase.auth.signOut();
    setLoading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-aws-navy px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            {isSupabaseConfigured ? (
              <Cloud className="h-5 w-5 text-sky-400" />
            ) : (
              <HardDrive className="h-5 w-5 text-amber-400" />
            )}
            <h3 className="text-base font-bold">
              {isSupabaseConfigured ? 'Cloud Account & Sync' : 'Local Persistence Mode'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {!isSupabaseConfigured ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
                <p className="font-semibold">Local Browser Persistence Active</p>
                <p className="mt-1 text-xs leading-relaxed text-sky-800">
                  All practice progress, last visited question, bookmarks, revision flags, and mock test history are automatically saved in your browser without requiring login.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-800">Enable Multi-User Supabase Sync</p>
                <p>1. Run the SQL migrations in <code className="rounded bg-slate-200 px-1">supabase/migrations/</code> on your Supabase project.</p>
                <p>2. Copy <code className="rounded bg-slate-200 px-1">.env.example</code> to <code className="rounded bg-slate-200 px-1">.env.local</code> and add <code className="rounded bg-slate-200 px-1">VITE_SUPABASE_URL</code> + <code className="rounded bg-slate-200 px-1">VITE_SUPABASE_ANON_KEY</code> with <code className="rounded bg-slate-200 px-1">VITE_USE_LOCAL_MODE=false</code>.</p>
                <p>3. Restart the dev server to unlock per-user sign up, login, password recovery, and private RLS-protected cloud sync.</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Continue in Local Mode
              </button>
            </div>
          ) : authUser ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Signed In
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">{authUser.email}</p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Private RLS-protected Supabase progress sync is active.
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleSignOut}
                className="w-full rounded-lg border border-rose-200 bg-rose-50 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                {[
                  { id: 'signin', label: 'Sign In' },
                  { id: 'signup', label: 'Register' },
                  { id: 'reset', label: 'Reset Password' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id);
                      setError('');
                      setMessage('');
                    }}
                    className={`flex-1 rounded-md py-1.5 transition ${
                      mode === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
                      placeholder="Alex Cloud"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
                      placeholder="••••••••"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}
              {message && (
                <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-aws-blue py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {loading
                  ? 'Processing...'
                  : mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Recovery Link'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
