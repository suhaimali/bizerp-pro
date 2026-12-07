import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import { Settings, Vehicle, VehicleTripRecord, VehicleTripStatus } from '../../types';
import { formatDate, formatINR } from '../../utils/format';
import { toLocalDateIso } from '../../utils/attendanceCalc';
import { exportToCsv } from '../../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../../utils/exportPdf';
import { useUI } from '../ToastContext';
import {
  CheckCircle2,
  Download,
  Edit2,
  FileDown,
  Navigation,
  Plus,
  Route,
  Search,
  Trash2,
  X
} from 'lucide-react';

const TRIP_STATUSES: VehicleTripStatus[] = ['Scheduled', 'In Transit', 'Completed', 'Cancelled'];

const STATUS_STYLE: Record<VehicleTripStatus, string> = {
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Transit': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200'
};

interface VehicleTripsTabProps {
  vehicles: Vehicle[];
  trips: VehicleTripRecord[];
  settings: Settings | null;
  preselectVehicleId?: string | null;
  onClearPreselect?: () => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onReload: () => Promise<void>;
}

/**
 * Vehicle Trip & Dispatch Sheet Log: manages routes, cargo, freight revenue,
 * toll/bata expenses, odometer distances, and automatic vehicle status/location sync.
 */
export default function VehicleTripsTab({
  vehicles,
  trips,
  settings,
  preselectVehicleId,
  onClearPreselect,
  canCreate,
  canEdit,
  canDelete,
  onReload
}: VehicleTripsTabProps) {
  const { notify, confirmAction } = useUI();
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<VehicleTripRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const todayIso = toLocalDateIso();
  const [form, setForm] = useState({
    tripNumber: '',
    vehicleId: vehicles[0]?._id || '',
    driverName: '',
    driverPhone: '',
    origin: 'Main Warehouse Hub',
    destination: '',
    departureDate: todayIso,
    returnDate: '',
    startOdometerKm: 0,
    endOdometerKm: '',
    distanceKm: 0,
    cargoDescription: '',
    invoiceRef: '',
    freightRevenue: 0,
    tripExpense: 0,
    status: 'In Transit' as VehicleTripStatus,
    notes: ''
  });

  const openCreateModal = (vehId?: string) => {
    const target = vehicles.find((v) => v._id === vehId) || vehicles[0];
    setEditing(null);
    setForm({
      tripNumber: `TRP-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      vehicleId: target?._id || '',
      driverName: target?.driverName || '',
      driverPhone: target?.driverPhone || '',
      origin: target?.currentLocation || 'Main Warehouse Hub',
      destination: '',
      departureDate: todayIso,
      returnDate: '',
      startOdometerKm: target?.odometerKm || 0,
      endOdometerKm: '',
      distanceKm: 0,
      cargoDescription: '',
      invoiceRef: '',
      freightRevenue: 0,
      tripExpense: 0,
      status: 'In Transit',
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

  const openEditModal = (t: VehicleTripRecord) => {
    setEditing(t);
    setForm({
      tripNumber: t.tripNumber,
      vehicleId: t.vehicleId,
      driverName: t.driverName,
      driverPhone: t.driverPhone || '',
      origin: t.origin,
      destination: t.destination,
      departureDate: t.departureDate,
      returnDate: t.returnDate || '',
      startOdometerKm: t.startOdometerKm || 0,
      endOdometerKm: t.endOdometerKm !== undefined ? String(t.endOdometerKm) : '',
      distanceKm: t.distanceKm || 0,
      cargoDescription: t.cargoDescription || '',
      invoiceRef: t.invoiceRef || '',
      freightRevenue: t.freightRevenue || 0,
      tripExpense: t.tripExpense || 0,
      status: t.status,
      notes: t.notes || ''
    });
    setShowModal(true);
  };

  const computedDistance = useMemo(() => {
    const start = Number(form.startOdometerKm || 0);
    const end = form.endOdometerKm !== '' ? Number(form.endOdometerKm) : NaN;
    if (!Number.isNaN(end) && end >= start) return end - start;
    return Number(form.distanceKm || 0);
  }, [form.startOdometerKm, form.endOdometerKm, form.distanceKm]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicleId || !form.origin.trim() || !form.destination.trim()) {
      notify('Vehicle, Origin and Destination are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<VehicleTripRecord> = {
        ...form,
        startOdometerKm: Number(form.startOdometerKm || 0),
        endOdometerKm: form.endOdometerKm !== '' ? Number(form.endOdometerKm) : undefined,
        distanceKm: computedDistance,
        freightRevenue: Number(form.freightRevenue || 0),
        tripExpense: Number(form.tripExpense || 0)
      };
      if (editing) {
        await api.updateVehicleTrip(editing._id, payload);
        notify(`Trip ${form.tripNumber} updated & vehicle synced`, 'success');
      } else {
        await api.createVehicleTrip(payload);
        notify(`Trip ${form.tripNumber} dispatched`, 'success');
      }
      setShowModal(false);
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Failed to save trip', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteTrip = async (t: VehicleTripRecord) => {
    const estimatedEnd = t.endOdometerKm || (t.startOdometerKm || 0) + (t.distanceKm || 0);
    try {
      await api.updateVehicleTrip(t._id, {
        status: 'Completed',
        returnDate: todayIso,
        endOdometerKm: estimatedEnd
      });
      notify(`${t.tripNumber} marked Completed & vehicle returned to Active`, 'success');
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Failed to complete trip', 'error');
    }
  };

  const handleDelete = async (t: VehicleTripRecord) => {
    const ok = await confirmAction({
      title: `Delete Trip ${t.tripNumber}?`,
      message: `Remove trip sheet (${t.origin} → ${t.destination})?`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteVehicleTrip(t._id);
      notify('Trip record deleted', 'success');
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (vehicleFilter !== 'ALL' && t.vehicleId !== vehicleFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.tripNumber} ${t.registrationNumber} ${t.vehicleName} ${t.driverName} ${t.origin} ${t.destination} ${t.cargoDescription || ''} ${t.invoiceRef || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, vehicleFilter, statusFilter, search]);

  const summary = useMemo(() => {
    const active = filtered.filter((t) => t.status !== 'Cancelled');
    return {
      km: active.reduce((s, t) => s + Number(t.distanceKm || 0), 0),
      revenue: active.reduce((s, t) => s + Number(t.freightRevenue || 0), 0),
      expense: active.reduce((s, t) => s + Number(t.tripExpense || 0), 0)
    };
  }, [filtered]);

  const handleExportCsv = () => {
    exportToCsv(
      'vehicle-trip-dispatch-sheet.csv',
      ['Trip #', 'Date', 'Reg No', 'Driver', 'Origin', 'Destination', 'Distance (km)', 'Cargo', 'Invoice Ref', 'Freight (INR)', 'Trip Expense (INR)', 'Status'],
      filtered.map((t) => [
        t.tripNumber,
        t.departureDate,
        t.registrationNumber,
        t.driverName,
        t.origin,
        t.destination,
        t.distanceKm,
        t.cargoDescription || '',
        t.invoiceRef || '',
        t.freightRevenue,
        t.tripExpense,
        t.status
      ])
    );
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'fleet-trip-sheet',
      title: 'Fleet Trip & Dispatch Sheet',
      subtitle: `${filtered.length} trips · ${summary.km.toLocaleString('en-IN')} km · Freight ${pdfMoney(summary.revenue)}`,
      columns: ['Trip #', 'Date', 'Vehicle / Driver', 'Route', 'Distance', 'Freight', 'Expense', 'Status'],
      rightAlignCols: [5, 6],
      rows: filtered.map((t) => [
        t.tripNumber,
        t.departureDate,
        `${t.registrationNumber}\n${t.driverName}`,
        `${t.origin} -> ${t.destination}`,
        `${t.distanceKm} km`,
        pdfMoney(t.freightRevenue),
        pdfMoney(t.tripExpense),
        t.status
      ]),
      settings
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vehicle-trips-tab-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search trip #, route, driver, invoice..."
              className="input-light pl-9"
            />
          </div>
          <select id="vehicle-trips-tab-vehicle-filter" name="vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>{v.registrationNumber} — {v.vehicleName}</option>
            ))}
          </select>
          <select id="vehicle-trips-tab-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Statuses</option>
            {TRIP_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold">
            {summary.km.toLocaleString('en-IN')} km · Net {formatINR(summary.revenue - summary.expense)}
          </span>
          <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={handleExportPdf} className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5">
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          {canCreate && (
            <button type="button" onClick={() => openCreateModal()} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs">
              <Plus className="w-3.5 h-3.5" /> Dispatch New Trip
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Route className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No trip sheets found</p>
            <p className="text-xs text-slate-400 mt-1">Dispatch trips with start/end odometer, route, cargo, freight value &amp; toll allowances.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[940px]">
              <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4 font-semibold">Trip # &amp; Date</th>
                  <th className="py-3 px-3.5 font-semibold">Vehicle &amp; Driver</th>
                  <th className="py-3 px-3.5 font-semibold">Route &amp; Cargo</th>
                  <th className="py-3 px-3.5 font-semibold">Distance / Odometer</th>
                  <th className="py-3 px-3.5 font-semibold text-right">Freight / Expense</th>
                  <th className="py-3 px-3.5 font-semibold">Status</th>
                  {(canEdit || canDelete) && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <p className="font-extrabold text-slate-900">{t.tripNumber}</p>
                      <p className="text-[10.5px] text-slate-500">{formatDate(t.departureDate)}</p>
                      {t.invoiceRef && <p className="text-[10px] font-bold text-indigo-600">{t.invoiceRef}</p>}
                    </td>
                    <td className="py-3 px-3.5">
                      <p className="font-extrabold text-slate-900">{t.registrationNumber}</p>
                      <p className="text-[11px] font-semibold text-slate-600">{t.driverName}</p>
                    </td>
                    <td className="py-3 px-3.5 max-w-[270px]">
                      <p className="font-bold text-slate-900 flex items-center gap-1">
                        <Navigation className="w-3 h-3 text-indigo-600 shrink-0" />
                        <span className="truncate">{t.origin} → {t.destination}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{t.cargoDescription || 'General commercial dispatch'}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <p className="font-bold text-slate-900 tabular-nums">{(t.distanceKm || 0).toLocaleString('en-IN')} km</p>
                      <p className="text-[10.5px] text-slate-400 tabular-nums">
                        {(t.startOdometerKm || 0).toLocaleString('en-IN')} → {t.endOdometerKm ? t.endOdometerKm.toLocaleString('en-IN') : 'open'}
                      </p>
                    </td>
                    <td className="py-3 px-3.5 text-right tabular-nums">
                      <p className="font-extrabold text-emerald-700">{formatINR(t.freightRevenue)}</p>
                      <p className="text-[10.5px] text-rose-600">Exp: {formatINR(t.tripExpense)}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${STATUS_STYLE[t.status]}`}>
                        {t.status}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && t.status !== 'Completed' && t.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleCompleteTrip(t)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                              title="Mark Completed & update vehicle odometer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(t)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Edit trip"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(t)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Delete trip"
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

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Route className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{editing ? `Edit Trip · ${editing.tripNumber}` : 'Dispatch New Vehicle Trip'}</h3>
                  <p className="text-[11px] text-slate-500">Auto-updates vehicle live status, location &amp; odometer upon dispatch or completion</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vehicle-trips-tab-trip-sheet" className="block text-[11px] font-bold text-slate-600 mb-1">Trip Sheet #</label>
                  <input id="vehicle-trips-tab-trip-sheet" name="trip-sheet" type="text" required value={form.tripNumber} onChange={(e) => setForm({ ...form, tripNumber: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-vehicle" className="block text-[11px] font-bold text-slate-600 mb-1">Vehicle *</label>
                  <select
                    id="vehicle-trips-tab-vehicle"
                    name="vehicle"
                    required
                    value={form.vehicleId}
                    onChange={(e) => {
                      const v = vehicles.find((x) => x._id === e.target.value);
                      setForm({
                        ...form,
                        vehicleId: e.target.value,
                        driverName: v?.driverName || form.driverName,
                        driverPhone: v?.driverPhone || form.driverPhone,
                        startOdometerKm: v?.odometerKm || form.startOdometerKm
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
                  <label htmlFor="vehicle-trips-tab-origin" className="block text-[11px] font-bold text-slate-600 mb-1">Origin *</label>
                  <input id="vehicle-trips-tab-origin" name="origin" type="text" required value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-destination" className="block text-[11px] font-bold text-slate-600 mb-1">Destination *</label>
                  <input id="vehicle-trips-tab-destination" name="destination" type="text" required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="Client depot / city" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-driver-name" className="block text-[11px] font-bold text-slate-600 mb-1">Driver Name *</label>
                  <input id="vehicle-trips-tab-driver-name" name="driver-name" type="text" required value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-status" className="block text-[11px] font-bold text-slate-600 mb-1">Status *</label>
                  <select id="vehicle-trips-tab-status" name="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as VehicleTripStatus })} className="input-light">
                    {TRIP_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-departure-date" className="block text-[11px] font-bold text-slate-600 mb-1">Departure Date *</label>
                  <input id="vehicle-trips-tab-departure-date" name="departure-date" type="date" required value={form.departureDate} onChange={(e) => setForm({ ...form, departureDate: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-return-date" className="block text-[11px] font-bold text-slate-600 mb-1">Return Date</label>
                  <input id="vehicle-trips-tab-return-date" name="return-date" type="date" value={form.returnDate} onChange={(e) => setForm({ ...form, returnDate: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-start-odometer-km" className="block text-[11px] font-bold text-slate-600 mb-1">Start Odometer (km)</label>
                  <input id="vehicle-trips-tab-start-odometer-km" name="start-odometer-km" type="number" min={0} value={form.startOdometerKm} onChange={(e) => setForm({ ...form, startOdometerKm: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-end-odometer-km" className="block text-[11px] font-bold text-slate-600 mb-1">End Odometer (km)</label>
                  <input id="vehicle-trips-tab-end-odometer-km" name="end-odometer-km" type="number" min={0} value={form.endOdometerKm} onChange={(e) => setForm({ ...form, endOdometerKm: e.target.value })} placeholder="Optional until return" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-estimated-actual-distance" className="block text-[11px] font-bold text-slate-600 mb-1">Estimated / Actual Distance (km)</label>
                  <input id="vehicle-trips-tab-estimated-actual-distance" name="estimated-actual-distance" type="number" min={0} value={computedDistance} onChange={(e) => setForm({ ...form, distanceKm: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-linked-invoice-lr" className="block text-[11px] font-bold text-slate-600 mb-1">Linked Invoice / LR #</label>
                  <input id="vehicle-trips-tab-linked-invoice-lr" name="linked-invoice-lr" type="text" value={form.invoiceRef} onChange={(e) => setForm({ ...form, invoiceRef: e.target.value })} placeholder="INV-2026-0011" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-freight-value" className="block text-[11px] font-bold text-slate-600 mb-1">Freight Value (₹)</label>
                  <input id="vehicle-trips-tab-freight-value" name="freight-value" type="number" min={0} value={form.freightRevenue} onChange={(e) => setForm({ ...form, freightRevenue: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-trips-tab-toll-parking-and-driver" className="block text-[11px] font-bold text-slate-600 mb-1">Toll, Parking &amp; Driver Bata (₹)</label>
                  <input id="vehicle-trips-tab-toll-parking-and-driver" name="toll-parking-and-driver" type="number" min={0} value={form.tripExpense} onChange={(e) => setForm({ ...form, tripExpense: Number(e.target.value) })} className="input-light" />
                </div>
              </div>
              <div>
                <label htmlFor="vehicle-trips-tab-cargo-load-description" className="block text-[11px] font-bold text-slate-600 mb-1">Cargo / Load Description</label>
                <input id="vehicle-trips-tab-cargo-load-description" name="cargo-load-description" type="text" value={form.cargoDescription} onChange={(e) => setForm({ ...form, cargoDescription: e.target.value })} placeholder="Goods carried..." className="input-light" />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs disabled:opacity-60">
                  {saving ? 'Saving...' : editing ? 'Save Trip' : 'Dispatch Trip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
