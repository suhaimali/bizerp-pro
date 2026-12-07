import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import { Settings, Vehicle, VehicleFuelRecord } from '../../types';
import { formatDate, formatINR } from '../../utils/format';
import { toLocalDateIso } from '../../utils/attendanceCalc';
import { exportToCsv } from '../../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../../utils/exportPdf';
import { useUI } from '../ToastContext';
import { Download, Edit2, FileDown, Fuel, Plus, Search, Trash2, X } from 'lucide-react';

interface VehicleFuelTabProps {
  vehicles: Vehicle[];
  fuelLogs: VehicleFuelRecord[];
  settings: Settings | null;
  preselectVehicleId?: string | null;
  onClearPreselect?: () => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onReload: () => Promise<void>;
}

/**
 * Vehicle Fuel Fill-Up & Mileage Efficiency Log with automatic cost & km/L calculation.
 */
export default function VehicleFuelTab({
  vehicles,
  fuelLogs,
  settings,
  preselectVehicleId,
  onClearPreselect,
  canCreate,
  canEdit,
  canDelete,
  onReload
}: VehicleFuelTabProps) {
  const { notify, confirmAction } = useUI();
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<VehicleFuelRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const todayIso = toLocalDateIso();
  const [form, setForm] = useState({
    vehicleId: vehicles[0]?._id || '',
    date: todayIso,
    stationName: '',
    fuelType: (vehicles[0]?.fuelType || 'Diesel') as Vehicle['fuelType'],
    litres: 30,
    ratePerLitre: 94.5,
    odometerKm: vehicles[0]?.odometerKm || 0,
    fullTank: true,
    paymentRef: '',
    notes: ''
  });

  const openCreateModal = (vehId?: string) => {
    const target = vehicles.find((v) => v._id === vehId) || vehicles[0];
    setEditing(null);
    setForm({
      vehicleId: target?._id || '',
      date: todayIso,
      stationName: '',
      fuelType: target?.fuelType || 'Diesel',
      litres: 25,
      ratePerLitre: target?.fuelType === 'CNG' ? 80 : target?.fuelType === 'Petrol' ? 104 : 94.5,
      odometerKm: target?.odometerKm || 0,
      fullTank: true,
      paymentRef: '',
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

  const openEditModal = (f: VehicleFuelRecord) => {
    setEditing(f);
    setForm({
      vehicleId: f.vehicleId,
      date: f.date,
      stationName: f.stationName || '',
      fuelType: f.fuelType,
      litres: f.litres,
      ratePerLitre: f.ratePerLitre,
      odometerKm: f.odometerKm,
      fullTank: f.fullTank,
      paymentRef: f.paymentRef || '',
      notes: f.notes || ''
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicleId || form.litres <= 0) {
      notify('Select a vehicle and enter valid fuel quantity', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<VehicleFuelRecord> = {
        ...form,
        litres: Number(form.litres),
        ratePerLitre: Number(form.ratePerLitre),
        totalCost: Number((Number(form.litres) * Number(form.ratePerLitre)).toFixed(2)),
        odometerKm: Number(form.odometerKm)
      };
      if (editing) {
        await api.updateVehicleFuel(editing._id, payload);
        notify('Fuel log updated', 'success');
      } else {
        await api.createVehicleFuel(payload);
        notify('Fuel entry logged & mileage calculated', 'success');
      }
      setShowModal(false);
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Failed to save fuel log', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f: VehicleFuelRecord) => {
    const ok = await confirmAction({
      title: `Delete Fuel Entry (${f.registrationNumber})?`,
      message: `Remove ${f.litres}L fill-up on ${formatDate(f.date)}?`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteVehicleFuel(f._id);
      notify('Fuel log deleted', 'success');
      await onReload();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fuelLogs.filter((f) => {
      if (vehicleFilter !== 'ALL' && f.vehicleId !== vehicleFilter) return false;
      if (q) {
        const hay = `${f.registrationNumber} ${f.vehicleName} ${f.stationName || ''} ${f.paymentRef || ''} ${f.fuelType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fuelLogs, vehicleFilter, search]);

  const stats = useMemo(() => {
    const totalCost = filtered.reduce((s, f) => s + Number(f.totalCost || 0), 0);
    const totalLitres = filtered.reduce((s, f) => s + Number(f.litres || 0), 0);
    const withM = filtered.filter((f) => Number(f.mileageKmpl || 0) > 0);
    const avgMileage = withM.length > 0 ? (withM.reduce((s, f) => s + Number(f.mileageKmpl || 0), 0) / withM.length).toFixed(1) : '—';
    return { totalCost, totalLitres, avgMileage };
  }, [filtered]);

  const handleExportCsv = () => {
    exportToCsv(
      'vehicle-fuel-mileage-log.csv',
      ['Date', 'Reg No', 'Vehicle', 'Station', 'Fuel Type', 'Litres', 'Rate/L (INR)', 'Total Cost (INR)', 'Odometer (km)', 'Mileage (km/L)'],
      filtered.map((f) => [
        f.date,
        f.registrationNumber,
        f.vehicleName,
        f.stationName || '',
        f.fuelType,
        f.litres,
        f.ratePerLitre,
        f.totalCost,
        f.odometerKm,
        f.mileageKmpl || ''
      ])
    );
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'vehicle-fuel-log',
      title: 'Fleet Fuel & Mileage Register',
      subtitle: `${filtered.length} entries · ${stats.totalLitres.toFixed(1)}L · ${pdfMoney(stats.totalCost)}`,
      columns: ['Date', 'Vehicle', 'Fuel', 'Qty (L)', 'Rate', 'Total', 'Odo (km)', 'km/L'],
      rightAlignCols: [3, 4, 5, 6, 7],
      rows: filtered.map((f) => [
        f.date,
        f.registrationNumber,
        f.fuelType,
        Number(f.litres || 0).toFixed(1),
        Number(f.ratePerLitre || 0).toFixed(2),
        pdfMoney(f.totalCost),
        Number(f.odometerKm || 0).toLocaleString('en-IN'),
        f.mileageKmpl ? `${f.mileageKmpl}` : '—'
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
              id="vehicle-fuel-tab-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plate, fuel pump, payment ref..."
              className="input-light pl-9"
            />
          </div>
          <select id="vehicle-fuel-tab-vehicle-filter" name="vehicle-filter" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>{v.registrationNumber} — {v.vehicleName}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
            {stats.totalLitres.toFixed(1)} L · {formatINR(stats.totalCost)} · Avg {stats.avgMileage} km/L
          </span>
          <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={handleExportPdf} className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5">
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          {canCreate && (
            <button type="button" onClick={() => openCreateModal()} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs">
              <Plus className="w-3.5 h-3.5" /> Log Fuel Fill-Up
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Fuel className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No fuel logs recorded</p>
            <p className="text-xs text-slate-400 mt-1">Record diesel, petrol, or CNG fills with odometer readings to auto-track km/L mileage.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[860px]">
              <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date &amp; Station</th>
                  <th className="py-3 px-3.5 font-semibold">Vehicle</th>
                  <th className="py-3 px-3.5 font-semibold">Fuel &amp; Qty</th>
                  <th className="py-3 px-3.5 font-semibold">Odometer</th>
                  <th className="py-3 px-3.5 font-semibold">Mileage (km/L)</th>
                  <th className="py-3 px-3.5 font-semibold text-right">Total Cost</th>
                  {(canEdit || canDelete) && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{formatDate(f.date)}</p>
                      <p className="text-[11px] text-slate-500">{f.stationName || 'Fuel Pump'}{f.paymentRef ? ` · ${f.paymentRef}` : ''}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <p className="font-extrabold text-slate-900">{f.registrationNumber}</p>
                      <p className="text-[11px] text-slate-500">{f.vehicleName}</p>
                    </td>
                    <td className="py-3 px-3.5 tabular-nums">
                      <p className="font-bold text-slate-800">{Number(f.litres || 0).toFixed(1)} L ({f.fuelType})</p>
                      <p className="text-[10.5px] text-slate-400">@ {formatINR(f.ratePerLitre)}/L</p>
                    </td>
                    <td className="py-3 px-3.5 tabular-nums font-bold text-slate-800">
                      {Number(f.odometerKm || 0).toLocaleString('en-IN')} km
                    </td>
                    <td className="py-3 px-3.5">
                      {f.mileageKmpl ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                          {f.mileageKmpl} km/L
                        </span>
                      ) : (
                        <span className="text-slate-400">Baseline</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-right font-extrabold text-slate-900 tabular-nums">{formatINR(f.totalCost)}</td>
                    {(canEdit || canDelete) && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button type="button" onClick={() => openEditModal(f)} aria-label="Edit fuel log" title="Edit fuel log" className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => handleDelete(f)} aria-label="Delete fuel log" title="Delete fuel log" className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition">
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
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Fuel className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{editing ? 'Edit Fuel Entry' : 'Log Vehicle Fuel Fill-Up'}</h3>
                  <p className="text-[11px] text-slate-500">Automatically calculates mileage (km/L) &amp; updates odometer</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vehicle-fuel-tab-vehicle" className="block text-[11px] font-bold text-slate-600 mb-1">Vehicle *</label>
                  <select
                    id="vehicle-fuel-tab-vehicle"
                    name="vehicle"
                    required
                    value={form.vehicleId}
                    onChange={(e) => {
                      const v = vehicles.find((x) => x._id === e.target.value);
                      setForm({
                        ...form,
                        vehicleId: e.target.value,
                        fuelType: v?.fuelType || form.fuelType,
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
                  <label htmlFor="vehicle-fuel-tab-date" className="block text-[11px] font-bold text-slate-600 mb-1">Date *</label>
                  <input id="vehicle-fuel-tab-date" name="date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-fuel-tab-litres-kg" className="block text-[11px] font-bold text-slate-600 mb-1">Litres / kg *</label>
                  <input id="vehicle-fuel-tab-litres-kg" name="litres-kg" type="number" step="0.1" min={0.1} required value={form.litres} onChange={(e) => setForm({ ...form, litres: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-fuel-tab-rate-unit" className="block text-[11px] font-bold text-slate-600 mb-1">Rate / Unit (₹) *</label>
                  <input id="vehicle-fuel-tab-rate-unit" name="rate-unit" type="number" step="0.01" min={1} required value={form.ratePerLitre} onChange={(e) => setForm({ ...form, ratePerLitre: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-fuel-tab-odometer-reading-km" className="block text-[11px] font-bold text-slate-600 mb-1">Odometer Reading (km) *</label>
                  <input id="vehicle-fuel-tab-odometer-reading-km" name="odometer-reading-km" type="number" min={0} required value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: Number(e.target.value) })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-fuel-tab-fuel-pump-station" className="block text-[11px] font-bold text-slate-600 mb-1">Fuel Pump / Station</label>
                  <input id="vehicle-fuel-tab-fuel-pump-station" name="fuel-pump-station" type="text" value={form.stationName} onChange={(e) => setForm({ ...form, stationName: e.target.value })} placeholder="HPCL / IndianOil / BPCL" className="input-light" />
                </div>
                <div>
                  <label htmlFor="vehicle-fuel-tab-payment-ref-upi" className="block text-[11px] font-bold text-slate-600 mb-1">Payment Ref / UPI</label>
                  <input id="vehicle-fuel-tab-payment-ref-upi" name="payment-ref-upi" type="text" value={form.paymentRef} onChange={(e) => setForm({ ...form, paymentRef: e.target.value })} placeholder="UPI / FASTag / Cash" className="input-light" />
                </div>
                <div className="flex items-end pb-1">
                  <div className="w-full px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between">
                    <span className="font-bold text-sky-900">Computed Total:</span>
                    <span className="font-black text-sky-900 text-sm">{formatINR(form.litres * form.ratePerLitre)}</span>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs disabled:opacity-60">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Fuel Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
