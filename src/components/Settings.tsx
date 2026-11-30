import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Settings as SettingsType } from '../types';
import { Settings as SettingsIcon } from 'lucide-react';

export default function Settings() {
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    api.getSettings()
      .then(data => setSettings(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await api.updateSettings(settings._id, settings);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update settings');
    }
  };

  if (loading || !settings) return <div className="p-8 text-center text-slate-500">Loading settings...</div>;

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-slate-600" /> Business Profile & Settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Configure business name, address, GSTIN, invoice prefixes, and footer terms.</p>
        </div>

        {success && (
          <div className="p-4 bg-emerald-500/20 border border-emerald-500/50 rounded-xl text-xs text-emerald-200">
            Settings updated successfully and recorded in audit log!
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-8 w-full">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Business Name</label>
                <input
                  type="text"
                  value={settings.businessName}
                  onChange={e => setSettings({ ...settings, businessName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">GSTIN Number</label>
                <input
                  type="text"
                  value={settings.gstin}
                  onChange={e => setSettings({ ...settings, gstin: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={e => setSettings({ ...settings, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Email Address</label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={e => setSettings({ ...settings, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Business Address</label>
              <textarea
                rows={2}
                value={settings.address}
                onChange={e => setSettings({ ...settings, address: e.target.value })}
                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Financial Year</label>
                <input
                  type="text"
                  value={settings.financialYear}
                  onChange={e => setSettings({ ...settings, financialYear: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Invoice Prefix</label>
                <input
                  type="text"
                  value={settings.invoicePrefix}
                  onChange={e => setSettings({ ...settings, invoicePrefix: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Invoice Footer Terms</label>
              <textarea
                rows={2}
                value={settings.invoiceFooter}
                onChange={e => setSettings({ ...settings, invoiceFooter: e.target.value })}
                className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end pt-4">
              <button type="submit" className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium shadow-md">
                Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
