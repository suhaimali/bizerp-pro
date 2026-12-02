import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Settings as SettingsType } from '../types';
import { RotateCcw, Save, Download } from 'lucide-react';
import { useUI } from './ToastContext';
import AppLogo from './AppLogo';
import PageLoader from './PageLoader';

export default function Settings() {
  const { notify, confirmAction } = useUI();
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch((err) => notify(err.message || 'Failed to load settings', 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const updated = await api.updateSettings(settings._id, settings);
      setSettings(updated);
      notify('Business settings saved!', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to save settings', 'error');
    }
  };

  const handleResetSettings = async () => {
    const ok = await confirmAction({
      title: 'Reset Business Settings?',
      message: 'Restore default company details, invoice prefix, and footer terms?',
      confirmLabel: 'Reset Defaults'
    });
    if (!ok) return;
    try {
      const res = await api.resetSettings();
      setSettings(res);
      notify('Default settings restored', 'info');
    } catch (err: any) {
      notify(err.message || 'Reset failed', 'error');
    }
  };

  const handleDownloadBackup = () => {
    if (!settings) return;
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bizerp-business-profile.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Business profile JSON exported', 'info');
  };

  if (loading || !settings) {
    return <PageLoader label="business settings" variant="form" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-4 w-full">
      {/* Compact Full-Width Live Invoice Header Strip (Zero Vertical Whitespace) */}
      <div className="erp-card px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AppLogo size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                {settings.businessName || 'Your Business Name'}
              </h3>
              {settings.gstin && (
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                  GSTIN: {settings.gstin}
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                FY {settings.financialYear}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {[settings.address, settings.state, settings.pinCode].filter(Boolean).join(', ')} • {settings.phone} • {settings.email}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
            Next Bill: {settings.invoicePrefix}0009
          </span>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {/* Clean Full-Width Business Configuration Form */}
      <form onSubmit={handleSaveSettings} className="erp-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Business Name *</label>
            <input type="text" required value={settings.businessName} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Tagline</label>
            <input type="text" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">GSTIN Number</label>
            <input type="text" value={settings.gstin} onChange={(e) => setSettings({ ...settings, gstin: e.target.value })} className="input-light font-mono" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Phone Number</label>
            <input type="text" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Email Address</label>
            <input type="email" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">State</label>
            <input type="text" value={settings.state} onChange={(e) => setSettings({ ...settings, state: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">PIN Code</label>
            <input type="text" value={settings.pinCode} onChange={(e) => setSettings({ ...settings, pinCode: e.target.value })} className="input-light" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">Registered Business Address</label>
            <input type="text" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Financial Year</label>
            <input type="text" value={settings.financialYear} onChange={(e) => setSettings({ ...settings, financialYear: e.target.value })} className="input-light" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Invoice Prefix</label>
            <input type="text" value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="input-light font-mono" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Invoice Footer Terms</label>
          <textarea rows={2} value={settings.invoiceFooter} onChange={(e) => setSettings({ ...settings, invoiceFooter: e.target.value })} className="input-light" />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-between gap-2.5 pt-3 border-t border-slate-100">
          <button type="button" onClick={handleResetSettings} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
          </button>
          <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
