import React, { useState } from 'react';
import { Lock, Mail, Monitor, ShieldCheck, Store } from 'lucide-react';
import { apiRequest } from '../api';

const DEMO_ACCOUNTS = [
  { label: 'Admin (Full Access)', email: 'admin@inbatextils.demo', role: 'Admin' },
  { label: 'Counter 01 - Main', email: 'counter1@inbatextils.demo', role: 'Cashier 1' },
  { label: 'Counter 02 - Second', email: 'counter2@inbatextils.demo', role: 'Cashier 2' },
  { label: 'Counter 03 - Third', email: 'counter3@inbatextils.demo', role: 'Cashier 3' },
];

export default function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState('admin@inbatextils.demo');
  const [password, setPassword] = useState('Demo@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { user } = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#161A20] flex flex-col items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-[#1E232B] px-4 sm:px-6 py-5 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0DE292] text-[#111827] flex items-center justify-center font-bold text-lg">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight leading-tight">INBA TEXTILS</h1>
              <p className="text-xs text-slate-300">NUVOX SMART BILLING | Smart Billing. Simple Business.</p>
            </div>
          </div>
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded">
            DEMO MODE
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Demo Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0DE292]"
                placeholder="admin@inbatextils.demo"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0DE292]"
                placeholder="Demo@123"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#0DE292] hover:bg-[#0bc982] text-[#111827] font-bold rounded-lg text-sm transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In to Demo'}
          </button>

          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0DE292]" />
              Quick Fill Demo Credentials (Password: Demo@123)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Demo@123');
                  }}
                  className="text-left p-2 rounded-lg border border-slate-200 hover:border-[#0DE292] hover:bg-emerald-50/40 transition cursor-pointer"
                >
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                    <Monitor className="w-3 h-3 text-slate-500" />
                    {acc.role}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-center text-slate-400 pt-1">
            Local demo credentials only. Never use default passwords in production.
          </p>
        </form>
      </div>
    </div>
  );
}
