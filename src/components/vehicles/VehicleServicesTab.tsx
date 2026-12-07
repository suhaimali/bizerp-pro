import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import {
  Settings,
  Vehicle,
  VehicleServiceRecord,
  VehicleServiceStatus,
  VehicleServiceType
} from '../../types';
import { formatDate, formatINR } from '../../utils/format';
import { shiftDateIso, toLocalDateIso } from '../../utils/attendanceCalc';
import { exportToCsv } from '../../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../../utils/exportPdf';
import { useUI } from '../ToastContext';
import {
  CheckCircle2,
  Download,
  Edit2,
  FileDown,
  Plus,
  Search,
  Trash2,
  Wrench,
  X
} from 'lucide-react';

const SERVICE_TYPES: VehicleServiceType[] = [
  'Periodic Service',
  'Engine & Mechanical',
  'Tyre & Alignment',
  'Brake & Clutch',
  'AC & Electrical',
  'Bodywork & Accident',
  'Inspection & Fitness'
];

const SERVICE_STATUSES: VehicleServiceStatus[] = ['Completed', 'In Progress', 'Scheduled'];

const STATUS_STYLE: Record<VehicleServiceStatus, string> = {
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Progress': 'bg-amber-50 text-amber-700 border-amber-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200'
};

interface VehicleServicesTabProps {
  vehicles: Vehicle[];
  services: VehicleServiceRecord[];
  settings: Settings | null;
  preselectVehicleId?: string | null;
  onClearPreselect?: () => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onReload: () => Promise<void>;
}

/**
 * Full Vehicle Maintenance, Service & Repair History tab with auto-syncing next-service schedules.
 */
export default function VehicleServicesTab({
  vehicles,
  services,
  settings,
  preselectVehicleId,
  onClearPreselect,
  canCreate,
  canEdit,
  canDelete,
  onReload
}: VehicleServicesTabProps) {
  const { notify, confirmAction } = useUI();
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<VehicleServiceRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const todayIso = toLocalDateIso();
  const [form, setForm] = useState({
    vehicleId: vehicles[0]?._id || '',
    serviceType: 'Periodic Service' as VehicleServiceType,
    serviceDate: todayIso,
    odometerKm: 0,
    nextServiceDate: '',
    nextServiceOdometerKm: '',
    workshopName: '',
    partsReplaced: '',
    cost: 0,
    billNumber: '',
    status: 'Completed' as VehicleServiceStatus,
    notes: ''
  });

  const openCreateModal = (vehId?: string) => {
    const target = vehicles.find((v) => v._id === vehId) || vehicles[0];
    setEditing(null);
    const nextDate = shiftDateIso(todayIso, 90);
    setForm({
      vehicleId: target?._id || '',
      serviceType: 'Periodic Service',
      serviceDate: todayIso,
      odometerKm: target?.odometerKm || 0,
      nextServiceDate: nextDate,
      nextServiceOdometerKm: target ? String((target.odometerKm || 0) + 10000) : '',
      workshopName: '',
      partsReplaced: '',
      cost: 0,
      billNumber: `SRV-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      status: 'Completed',
      notes: ''
    });
    setShowModal(true);
  };

  useEffect(() => {
    if (preselectVehicleId && canCreate && vehicles.length > 0) {
      openCreateModal(preselectVehicleId);
      onClearPreselect?.();
    }
  }, [preselectVehicleId, canCreate, vehicles.length]);

  const openEditModal = (s: VehicleServiceRecord) => {
    setEditing(s);
    setForm({
      vehicleId: s.vehicleId,
      serviceType: s.serviceType,
      serviceDate: s.serviceDate,
      odometerKm: s.odometerKm || 0,
      nextServiceDate: s.nextServiceDate || '',
      nextServiceOdometerKm: s.nextServiceOdometerKm ? String(s.nextServiceOdometerKm) : '',
      workshopName: s.workshopName || '',
      partsReplaced: s.partsReplaced || '',
      cost: s.cost || 0,
      billNumber: s.billNumber || '',
      status: s.status,
      notes: s.notes || ''
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicleId) {
      notify('Please select a vehicle', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<VehicleServiceRecord> = {
        ...form,
        odometerKm: Number(form.odometerKm || 0),
        nextServiceOdometerKm: form.nextServiceOdometerKm ? Number(form.nextServiceOdometerKm) : undefined,
        cost: Number(form.cost || 0)
      };
      if (editing) {
        await api.updateVehicleService(editing._id, payload);
        notify('Service log updated & vehicle schedule synced', 'success');
      } else {
        await api.createVehicleService(payload);
        notify('Service log added & vehicle schedule synced', 'success');
      }
      setShowModal(false);
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Failed to save service record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCompleted = async (s: VehicleServiceRecord) => {
    try {
      await api.updateVehicleService(s._id, { status: 'Completed' });
      notify(`${s.registrationNumber} service marked Completed`, 'success');
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Update failed', 'error');
    }
  };

  const handleDelete = async (s: VehicleServiceRecord) => {
    const ok = await confirmAction({
      title: `Delete Service Record (${s.registrationNumber})?`,
      message: `Remove ${s.serviceType} (${s.billNumber || s.serviceDate}) from history?`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteVehicleService(s._id);
      notify('Service record deleted', 'success');
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (vehicleFilter !== 'ALL' && s.vehicleId !== vehicleFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.registrationNumber} ${s.vehicleName} ${s.serviceType} ${s.workshopName || ''} ${s.partsReplaced || ''} ${s.billNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [services, vehicleFilter, statusFilter, search]);

  const totals = useMemo(() => {
    const spend = filtered.filter((s) => s.status !== 'Scheduled').reduce((sum, s) => sum + Number(s.cost || 0), 0);
    const inProg = filtered.filter((s) => s.status === 'In Progress').length;
    const sched = filtered.filter((s) => s.status === 'Scheduled').length;
    return { spend, inProg, sched, count: filtered.length };
  }, [filtered]);

  const handleExportCsv = () => {
    exportToCsv(
      'vehicle-service-repair-log.csv',
      ['Date', 'Reg No', 'Vehicle', 'Type', 'Bill No', 'Workshop / Vendor', 'Odometer (km)', 'Parts / Work', 'Cost (INR)', 'Next Service Date', 'Next Service Km', 'Status'],
      filtered.map((s) => [
        s.serviceDate,
        s.registrationNumber,
        s.vehicleName,
        s.serviceType,
        s.billNumber || '',
        s.workshopName || '',
        s.odometerKm,
        s.partsReplaced || '',
        s.cost,
        s.nextServiceDate || '',
        s.nextServiceOdometerKm || '',
        s.status
      ])
    );
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'vehicle-service-sheet',
      title: 'Vehicle Service & Repair Sheet',
      subtitle: `${filtered.length} maintenance records · Spend ${pdfMoney(totals.spend)}`,
      columns: ['Date', 'Vehicle', 'Type', 'Workshop', 'Odo (km)', 'Next Due', 'Cost', 'Status'],
      rightAlignCols: [6],
      rows: filtered.map((s) => [
        s.serviceDate,
        `${s.registrationNumber}\n${s.vehicleName}`,
        s.serviceType,
        s.workshopName || '—',
        `${Number(s.odometerKm || 0).toLocaleString('en-IN')}`,
        s.nextServiceDate ? `${s.nextServiceDate}${s.nextServiceOdometerKm ? ` / ${s.nextServiceOdometerKm.toLocaleString('en-IN')}km` : ''}` : '—',
        pdfMoney(s.cost),
        s.status
      ]),
      settings
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vehicle-services-tab-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plate, workshop, parts, bill #..."
              className="input-light pl-9"
            />
          </div>
          <select id="vehicle-services-tab-vehicle-filter" name="vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>{v.registrationNumber} — {v.vehicleName}</option>
            ))}
          </select>
          <select id="vehicle-services-tab-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Statuses</option>
            {SERVICE_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
            Total Spend: {formatINR(totals.spend)}
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Log Service / Repair
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Wrench className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No service or repair records match filters</p>
            <p className="text-xs text-slate-400 mt-1">Track oil changes, brake/tyre jobs, repairs, bills, and next-service km intervals.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4 font-semibold">Service Date &amp; Bill</th>
                  <th className="py-3 px-3.5 font-semibold">Vehicle</th>
                  <th className="py-3 px-3.5 font-semibold">Type &amp; Parts / Work</th>
                  <th className="py-3 px-3.5 font-semibold">Workshop</th>
                  <th className="py-3 px-3.5 font-semibold">Odometer &amp; Next Due</th>
                  <th className="py-3 px-3.5 font-semibold text-right">Cost</th>
                  <th className="py-3 px-3.5 font-semibold">Status</th>
                  {(canEdit || canDelete) && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{formatDate(s.serviceDate)}</p>
                      <p className="text-[10.5px] text-slate-400">{s.billNumber || '—'}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <p className="font-extrabold text-slate-900">{s.registrationNumber}</p>
                      <p className="text-[11px] text-slate-500">{s.vehicleName}</p>
                    </td>
                    <td className="py-3 px-3.5 max-w-[260px]">
                      <p className="font-bold text-indigo-700">{s.serviceType}</p>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{s.partsReplaced || s.notes || 'Standard inspection'}</p>
                    </td>
                    <td className="py-3 px-3.5 text-slate-700 font-medium">{s.workshopName || 'In-house / Local'}</td>
                    <td className="py-3 px-3.5">
                      <p className="font-bold text-slate-800 tabular-nums">{(s.odometerKm || 0).toLocaleString('en-IN')} km</p>
                      <p className="text-[10.5px] text-slate-400">
                        Next: {s.nextServiceDate ? formatDate(s.nextServiceDate) : '—'}
                        {s.nextServiceOdometerKm ? ` · ${s.nextServiceOdometerKm.toLocaleString('en-IN')} km` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3.5 text-right font-extrabold text-slate-900 tabular-nums">{formatINR(s.cost)}</td>
                    <td className="py-3 px-3.5">
                      <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${STATUS_STYLE[s.status]}`}>
                        {s.status}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && s.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => handleMarkCompleted(s)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                              title="Mark Completed & update next service schedule"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Edit record"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Delete record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Wrench className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {editing ? 'Edit Service & Repair Record' : 'Log Vehicle Service / Repair'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Automatically updates vehicle odometer, maintenance status &amp; next service due</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vehicle-services-tab-vehicle" className="block text-[11px] font-bold text-slate-600 mb-1">Vehicle *</label>
                  <select
                    id="vehicle-services-tab-vehicle"
                    name="vehicle"
                    required
                    value={form.vehicleId}
                    onChange={(e) => {
                      const v = vehicles.find((x) => x._id === e.target.value);
                      setForm({
                        ...form,
                        vehicleId: e.target.value,
                        odometerKm: v?.odometerKm || form.odometerKm
                      });
                    }}
                    className="input-light"
                  >
                    {vehicles.map((v) => (
                      <option key={v._id} value={v._id}>{v.registrationNumber} — {v.vehicleName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-service-type" className="block text-[11px] font-bold text-slate-600 mb-1">Service Type *</label>
                  <select
                    id="vehicle-services-tab-service-type"
                    name="service-type"
                    value={form.serviceType}
                    onChange={(e) => setForm({ ...form, serviceType: e.target.value as VehicleServiceType })}
                    className="input-light"
                  >
                    {SERVICE_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-service-date" className="block text-[11px] font-bold text-slate-600 mb-1">Service Date *</label>
                  <input id="vehicle-services-tab-service-date" name="service-date" type="date" required value={form.serviceDate} onChange={(e) => setForm({ ...form, serviceDate: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-status" className="block text-[11px] font-bold text-slate-600 mb-1">Status *</label>
                  <select id="vehicle-services-tab-status" name="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as VehicleServiceStatus })} className="input-light">
                    {SERVICE_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-odometer-at-service-km" className="block text-[11px] font-bold text-slate-600 mb-1">Odometer at Service (km)</label>
                  <input id="vehicle-services-tab-odometer-at-service-km" name="odometer-at-service-km" type="number" min={0} value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-total-cost" className="block text-[11px] font-bold text-slate-600 mb-1">Total Cost (₹) *</label>
                  <input id="vehicle-services-tab-total-cost" name="total-cost" type="number" min={0} required value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-next-service-due-date" className="block text-[11px] font-bold text-slate-600 mb-1">Next Service Due Date</label>
                  <input id="vehicle-services-tab-next-service-due-date" name="next-service-due-date" type="date" value={form.nextServiceDate} onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-next-service-odometer-km" className="block text-[11px] font-bold text-slate-600 mb-1">Next Service Odometer (km)</label>
                  <input id="vehicle-services-tab-next-service-odometer-km" name="next-service-odometer-km" type="number" min={0} value={form.nextServiceOdometerKm} onChange={(e) => setForm({ ...form, nextServiceOdometerKm: e.target.value })} placeholder="e.g. 40000" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-workshop-service-center" className="block text-[11px] font-bold text-slate-600 mb-1">Workshop / Service Center</label>
                  <input id="vehicle-services-tab-workshop-service-center" name="workshop-service-center" type="text" value={form.workshopName} onChange={(e) => setForm({ ...form, workshopName: e.target.value })} placeholder="e.g. Tata Authorized Workshop" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-services-tab-bill-job-card" className="block text-[11px] font-bold text-slate-600 mb-1">Bill / Job Card #</label>
                  <input id="vehicle-services-tab-bill-job-card" name="bill-job-card" type="text" value={form.billNumber} onChange={(e) => setForm({ ...form, billNumber: e.target.value })} placeholder="SRV-2026-101" className="input-light" />
                </div>
              </div>
              <div>
                <label htmlFor="vehicle-services-tab-parts-replaced-and-work" className="block text-[11px] font-bold text-slate-600 mb-1">Parts Replaced &amp; Work Summary</label>
                <input id="vehicle-services-tab-parts-replaced-and-work" name="parts-replaced-and-work" type="text" value={form.partsReplaced} onChange={(e) => setForm({ ...form, partsReplaced: e.target.value })} placeholder="Engine oil, filters, brake pads..." className="input-light" />
              </div>
              <div>
                <label htmlFor="vehicle-services-tab-notes" className="block text-[11px] font-bold text-slate-600 mb-1">Notes</label>
                <textarea id="vehicle-services-tab-notes" name="notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-light resize-none" />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs disabled:opacity-60">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Service Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
