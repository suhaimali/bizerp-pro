import React, { useState } from 'react';
import { api } from '../services/api';
import { Lock, Mail, ShieldCheck, Eye, EyeOff, Loader2 } from 'lucide-react';
import AppLogo from './AppLogo';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('admin@bizerppro.in');
  const [password, setPassword] = useState('admin123');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loginWithCredentials = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError('');
    try {
      const user = await api.login(targetEmail.trim(), targetPassword);
      onLoginSuccess(user);
    } catch (err: any) {
      const msg = err?.message || 'Login failed';
      if (targetEmail.toLowerCase().endsWith('@bizerppro.in') && /invalid/i.test(msg)) {
        setError(`${msg} — If :3000 was already running before the latest update, restart it once (Ctrl + C then npm run dev).`);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await loginWithCredentials(email, password);
  };

  return (
    <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl shadow-slate-900/5 border border-slate-200/90 p-6 sm:p-8">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center mb-3.5">
            <AppLogo size="lg" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">BizERP Pro</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Professional Business ERP &amp; GST Accounting
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-light pl-9"
                placeholder="admin@bizerppro.in"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-light pl-9 pr-9"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-75"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Signing in...' : 'Sign In to ERP'}
          </button>
        </form>

        {/* Demo Quick Role Switcher for Testing Role-Based Access */}
        <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5">
          <div className="text-center space-y-0.5">
            <p className="text-[11px] font-bold text-slate-600">
              Quick Demo Role Sign-In (1-click login with Email &amp; Password)
            </p>
            <p className="text-[10.5px] text-slate-400 font-medium">
              Owner pass: <span className="font-mono font-bold text-slate-600">admin123</span> • All Staff pass: <span className="font-mono font-bold text-slate-600">user123</span>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {[
              { label: 'Owner', email: 'admin@bizerppro.in', pass: 'admin123', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
              { label: 'Manager', email: 'arjun@bizerppro.in', pass: 'user123', tone: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' },
              { label: 'Accountant', email: 'priya@bizerppro.in', pass: 'user123', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' },
              { label: 'Sales Staff', email: 'sneha@bizerppro.in', pass: 'user123', tone: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100' },
              { label: 'Inventory', email: 'vikram@bizerppro.in', pass: 'user123', tone: 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100' },
              { label: 'Fleet', email: 'suresh@bizerppro.in', pass: 'user123', tone: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100' }
            ].map((demo) => (
              <button
                key={demo.email}
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail(demo.email);
                  setPassword(demo.pass);
                  loginWithCredentials(demo.email, demo.pass);
                }}
                className={`px-2.5 py-1.5 rounded-lg border transition text-left disabled:opacity-60 ${
                  email.toLowerCase() === demo.email ? `${demo.tone} ring-1 ring-indigo-400` : demo.tone
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                  <span>{demo.label}</span>
                  <span className="font-mono text-[10px] opacity-80">{demo.pass}</span>
                </div>
                <p className="text-[10px] font-medium truncate opacity-90">{demo.email}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Secured with JWT, Audit Trails &amp; Double-Entry Accounting</span>
        </div>
      </div>
    </div>
  );
}
