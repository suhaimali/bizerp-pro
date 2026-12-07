import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { AuditLog, Settings } from '../types';
import { Search, Download, Trash2, Eye, Plus, X, RefreshCw, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';
import TablePagination, { usePagination } from './TablePagination';
import PageLoader from './PageLoader';
import { getModuleAccess, getStoredUser } from '../utils/rbac';

export default function AuditLogs() {
  const { notify, confirmAction } = useUI();
  const access = getModuleAccess(getStoredUser(), 'audit-logs');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteForm, setNoteForm] = useState({ collectionName: 'ComplianceNote', note: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [list, s] = await Promise.all([api.getAuditLogs(), api.getSettings().catch(() => null)]);
      setLogs(list);
      if (s) setSettings(s);
    } catch (err: any) {
      notify(err.message || 'Failed to load audit logs', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const modules = useMemo(
    () => Array.from(new Set(logs.map((l) => l.collectionName).filter(Boolean))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
      if (moduleFilter !== 'All' && l.collectionName !== moduleFilter) return false;
      if (q) {
        const detailsStr = typeof l.details === 'string' ? l.details : JSON.stringify(l.details || '');
        const hay = `${l.userName || ''} ${l.action} ${l.collectionName} ${detailsStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, actionFilter, moduleFilter]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = search !== '' || actionFilter !== 'ALL' || moduleFilter !== 'All';

  const resetFilters = () => {
    setSearch('');
    setActionFilter('ALL');
    setModuleFilter('All');
    pagination.setPage(1);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteForm.note.trim()) return;
    try {
      const created = await api.createAuditLog({
        action: 'CREATE',
        collectionName: noteForm.collectionName,
        details: { note: noteForm.note.trim() }
      });
      setLogs((prev) => [created, ...prev]);
      setNoteForm({ collectionName: 'ComplianceNote', note: '' });
      setShowNoteModal(false);
      notify('Audit log note recorded', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to save audit note', 'error');
    }
  };

  const handleDeleteLog = async (id: string) => {
    const ok = await confirmAction({
      title: 'Delete Audit Entry',
      message: 'Remove this audit log entry?',
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteAuditLog(id);
      setLogs((prev) => prev.filter((l) => l._id !== id));
      notify('Audit entry removed', 'info');
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleClearAll = async () => {
    const ok = await confirmAction({
      title: 'Clear Audit History',
      message: 'Clear all audit log entries?',
      confirmLabel: 'Clear All',
      danger: true
    });
    if (!ok) return;
    try {
      await api.clearAuditLogs();
      await loadData();
      notify('Audit logs cleared', 'info');
    } catch (err: any) {
      notify(err.message || 'Failed to clear logs', 'error');
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      'audit-logs',
      ['Timestamp', 'User', 'Action', 'Module', 'Details'],
      filtered.map((l) => [
        new Date(l.timestamp).toLocaleString(),
        l.userName || 'System',
        l.action,
        l.collectionName,
        typeof l.details === 'string' ? l.details : JSON.stringify(l.details || {})
      ])
    );
    notify('Audit logs exported to CSV', 'success');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'audit-logs',
      title: 'SYSTEM AUDIT LOGS',
      subtitle: `${filtered.length} recorded events`,
      settings,
      columns: ['Timestamp', 'User', 'Action', 'Module', 'Details'],
      rows: filtered.map((l) => [
        new Date(l.timestamp).toLocaleString(),
        l.userName || 'System',
        l.action,
        l.collectionName,
        typeof l.details === 'string' ? l.details : JSON.stringify(l.details || {})
      ])
    });
    notify('Audit logs exported to A4 Portrait PDF', 'success');
  };

  const actionTone = (action: string) => {
    if (action === 'CREATE') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    if (action === 'UPDATE') return 'bg-sky-50 text-sky-700 border border-sky-200';
    if (action === 'DELETE') return 'bg-rose-50 text-rose-700 border border-rose-200';
    return 'bg-purple-50 text-purple-700 border border-purple-200';
  };

  if (loading) {
    return <PageLoader label="audit logs" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="erp-card overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="audit-logs-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); pagination.setPage(1); }}
                placeholder="Search user, module, details..."
                className="input-light pl-9"
              />
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {['ALL', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN'].map((act) => (
                <button
                  key={act}
                  onClick={() => { setActionFilter(act); pagination.setPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    actionFilter === act
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {act}
                </button>
              ))}
            </div>

            <select
              id="audit-logs-module-filter"
              name="module-filter"
              value={moduleFilter}
              onChange={(e) => { setModuleFilter(e.target.value); pagination.setPage(1); }}
              className="select-compact"
            >
              <option value="All">All Modules</option>
              {modules.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            {hasFilters && (
              <button
                onClick={resetFilters}
                className="px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={loadData}
              className="p-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg"
              title="Refresh logs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={handleExportPdf}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
            {access.canDelete && (
              <button
                onClick={handleClearAll}
                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
            {access.canCreate && (
              <button
                onClick={() => setShowNoteModal(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Log Note
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                <th className="py-2.5 px-4 font-semibold">User</th>
                <th className="py-2.5 px-4 font-semibold">Action</th>
                <th className="py-2.5 px-4 font-semibold">Module</th>
                <th className="py-2.5 px-4 font-semibold">Details</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagination.paginatedItems.length > 0 ? (
                pagination.paginatedItems.map((l) => {
                  const detailText = typeof l.details === 'string' ? l.details : JSON.stringify(l.details || {});
                  return (
                    <tr key={l._id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(l.timestamp).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                        {l.userName || 'System'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${actionTone(l.action)}`}>
                          {l.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-700">{l.collectionName}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 max-w-md truncate">
                        {detailText}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setSelectedLog(l)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            title="Inspect details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {access.canDelete && (
                            <button
                              onClick={() => handleDeleteLog(l._id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No audit log entries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={filtered.length}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
        />
      </div>

      {/* Add Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Record Compliance Note</h3>
              <button onClick={() => setShowNoteModal(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddNote} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="audit-logs-module-category" className="block text-xs font-bold text-slate-600 mb-1">Module / Category</label>
                <input
                  id="audit-logs-module-category"
                  name="module-category"
                  type="text"
                  value={noteForm.collectionName}
                  onChange={(e) => setNoteForm({ ...noteForm, collectionName: e.target.value })}
                  placeholder="e.g. Sales, Inventory, Staff, Security..."
                  className="input-light"
                />
              </div>
              <div>
                <label htmlFor="audit-logs-audit-note" className="block text-xs font-bold text-slate-600 mb-1">Audit Note *</label>
                <textarea
                  id="audit-logs-audit-note"
                  name="audit-note"
                  rows={3}
                  required
                  value={noteForm.note}
                  onChange={(e) => setNoteForm({ ...noteForm, note: e.target.value })}
                  className="input-light resize-none"
                  placeholder="Enter verification note, stock check remark, or GST reconciliation entry..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Log Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Audit Event Details</h3>
              <button onClick={() => setSelectedLog(null)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">User</span>
                  <span className="font-bold text-slate-800">{selectedLog.userName || 'System'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Action &amp; Module</span>
                  <span className="font-bold text-indigo-600">{selectedLog.action} · {selectedLog.collectionName}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Timestamp</span>
                  <span className="font-semibold text-slate-700">{new Date(selectedLog.timestamp).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">IP Address</span>
                  <span className="font-mono text-slate-700">{selectedLog.ipAddress || '127.0.0.1'}</span>
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payload Details</span>
                <pre className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono text-slate-700 overflow-x-auto">
                  {JSON.stringify(selectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
