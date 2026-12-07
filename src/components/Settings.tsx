import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Settings as SettingsType } from '../types';
import { RotateCcw, Save, Download } from 'lucide-react';
import { useUI } from './ToastContext';
import AppLogo from './AppLogo';
import PageLoader from './PageLoader';
import { getModuleAccess, getStoredUser } from '../utils/rbac';

export default function Settings() {
  const { notify, confirmAction } = useUI();
  const access = getModuleAccess(getStoredUser(), 'settings');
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
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
              {settings.gstEnabled !== false && settings.gstin ? (
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                  GSTIN: {settings.gstin}
                </span>
              ) : settings.gstEnabled === false ? (
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                  Non-GST Mode
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                  GST Optional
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
        {/* Intuitive Optional GST Billing Mode Switch */}
        <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-extrabold text-slate-900">GST Tax Billing (Optional)</h4>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  settings.gstEnabled !== false
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {settings.gstEnabled !== false ? 'GST On by Default' : 'Non-GST Mode Active'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Choose default tax mode for new invoices &amp; purchases. You can still switch GST On or Off on any bill anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!access.canEdit}
              onClick={() => setSettings({ ...settings, gstEnabled: true })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition disabled:opacity-60 ${
                settings.gstEnabled !== false
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              With GST (Tax Invoice)
            </button>
            <button
              type="button"
              disabled={!access.canEdit}
              onClick={() => setSettings({ ...settings, gstEnabled: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition disabled:opacity-60 ${
                settings.gstEnabled === false
                  ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Without GST (Simple Bill)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label htmlFor="settings-business-name" className="block text-xs font-bold text-slate-600 mb-1">Business Name *</label>
            <input id="settings-business-name" name="business-name" type="text" required disabled={!access.canEdit} value={settings.businessName || ''} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} placeholder="e.g. My Enterprise India Pvt Ltd" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-tagline" className="block text-xs font-bold text-slate-600 mb-1">Tagline</label>
            <input id="settings-tagline" name="tagline" type="text" disabled={!access.canEdit} value={settings.tagline || ''} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} placeholder="e.g. Wholesale & Retail ERP Solution" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-gstin-number-optional" className="block text-xs font-bold text-slate-600 mb-1">GSTIN Number <span className="text-slate-400 font-medium">(Optional)</span></label>
            <input id="settings-gstin-number-optional" name="gstin-number-optional" type="text" disabled={!access.canEdit} value={settings.gstin || ''} onChange={(e) => setSettings({ ...settings, gstin: e.target.value.toUpperCase() })} placeholder="Optional — leave blank if Non-GST" className="input-light font-mono uppercase" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="settings-phone-number" className="block text-xs font-bold text-slate-600 mb-1">Phone Number</label>
            <input id="settings-phone-number" name="phone-number" type="text" disabled={!access.canEdit} value={settings.phone || ''} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} placeholder="e.g. +91 98765 43210" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-email-address" className="block text-xs font-bold text-slate-600 mb-1">Email Address</label>
            <input id="settings-email-address" name="email-address" type="email" autoComplete="email" disabled={!access.canEdit} value={settings.email || ''} onChange={(e) => setSettings({ ...settings, email: e.target.value })} placeholder="e.g. support@company.in" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-state" className="block text-xs font-bold text-slate-600 mb-1">State</label>
            <input id="settings-state" name="state" type="text" disabled={!access.canEdit} value={settings.state || ''} onChange={(e) => setSettings({ ...settings, state: e.target.value })} placeholder="e.g. Maharashtra" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-pin-code" className="block text-xs font-bold text-slate-600 mb-1">PIN Code</label>
            <input id="settings-pin-code" name="pin-code" type="text" disabled={!access.canEdit} value={settings.pinCode || ''} onChange={(e) => setSettings({ ...settings, pinCode: e.target.value })} placeholder="e.g. 400001" className="input-light" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          <div className="md:col-span-2">
            <label htmlFor="settings-registered-business-address" className="block text-xs font-bold text-slate-600 mb-1">Registered Business Address</label>
            <input id="settings-registered-business-address" name="registered-business-address" type="text" disabled={!access.canEdit} value={settings.address || ''} onChange={(e) => setSettings({ ...settings, address: e.target.value })} placeholder="e.g. 104, Commercial Plaza, MG Road, Mumbai" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-financial-year" className="block text-xs font-bold text-slate-600 mb-1">Financial Year</label>
            <input id="settings-financial-year" name="financial-year" type="text" disabled={!access.canEdit} value={settings.financialYear || ''} onChange={(e) => setSettings({ ...settings, financialYear: e.target.value })} placeholder="e.g. 2026-2027" className="input-light" />
          </div>
          <div>
            <label htmlFor="settings-invoice-prefix" className="block text-xs font-bold text-slate-600 mb-1">Invoice Prefix</label>
            <input id="settings-invoice-prefix" name="invoice-prefix" type="text" disabled={!access.canEdit} value={settings.invoicePrefix || ''} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} placeholder="e.g. INV-2026-" className="input-light font-mono" />
          </div>
        </div>

        <div>
          <label htmlFor="settings-invoice-footer-terms" className="block text-xs font-bold text-slate-600 mb-1">Invoice Footer Terms</label>
          <textarea id="settings-invoice-footer-terms" name="invoice-footer-terms" rows={2} disabled={!access.canEdit} value={settings.invoiceFooter || ''} onChange={(e) => setSettings({ ...settings, invoiceFooter: e.target.value })} placeholder="Thank you for your business! Subject to local jurisdiction." className="input-light" />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-between gap-2.5 pt-3 border-t border-slate-100">
          {access.canManage ? (
            <button type="button" onClick={handleResetSettings} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400 self-center">
              Reset requires Settings Manage permission
            </span>
          )}
          {access.canEdit && (
            <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> Save Settings
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
