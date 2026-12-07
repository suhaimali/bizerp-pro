import React, { useState } from 'react';
import { api } from '../services/api';
import { Lock, Mail, ShieldCheck, Eye, EyeOff } from 'lucide-react';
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
            <label htmlFor="login-email" className="block text-xs font-bold text-slate-600 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-light pl-9"
                placeholder="admin@bizerppro.in"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-bold text-slate-600 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                name="password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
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
            Sign In to ERP
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Secured with JWT, Audit Trails &amp; Double-Entry Accounting</span>
        </div>
      </div>
    </div>
  );
}
