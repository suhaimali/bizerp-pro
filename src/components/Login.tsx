import React, { useState } from 'react';
import { api } from '../services/api';
import { Building2, Lock, Mail, ShieldCheck, Database } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('admin@bizerppro.in');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await api.login(email, password);
      onLoginSuccess(user);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await api.seed();
      alert('Database successfully seeded with demo enterprise records!');
    } catch (err: any) {
      alert(err.message || 'Seed failed');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 p-8 text-white">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-blue-600 text-white mb-4 shadow-lg shadow-blue-500/30">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">BizERP Pro</h1>
          <p className="text-sm text-slate-400 mt-1">Professional Business ERP & Accounting Management</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="admin@bizerppro.in"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 font-medium rounded-lg transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating...' : 'Sign In to ERP'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-700 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-900/50 p-3 rounded-lg border border-slate-700/50">
            <div>
              <p className="font-semibold text-slate-300">Demo Credentials:</p>
              <p>Email: admin@bizerppro.in</p>
              <p>Password: admin123</p>
            </div>
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-xs font-medium transition flex items-center gap-1.5 shadow"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Seed Data'}
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 mt-2">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <span>Secured with JWT, Audit Trails & Double-Entry Accounting</span>
          </div>
        </div>
      </div>
    </div>
  );
}
