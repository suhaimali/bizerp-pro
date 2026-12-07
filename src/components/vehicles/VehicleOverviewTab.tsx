import React, { useMemo } from 'react';
import {
  Vehicle,
  VehicleFuelRecord,
  VehicleServiceRecord,
  VehicleStatus,
  VehicleTripRecord
} from '../../types';
import { formatDate, formatINR } from '../../utils/format';
import { exportToCsv } from '../../utils/exportCsv';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Route,
  ShieldAlert,
  Truck,
  User,
  Wrench
} from 'lucide-react';

export type FleetTab = 'overview' | 'vehicles' | 'services' | 'trips' | 'fuel';

interface VehicleOverviewTabProps {
  vehicles: Vehicle[];
  services: VehicleServiceRecord[];
  trips: VehicleTripRecord[];
  fuelLogs: VehicleFuelRecord[];
  canCreate: boolean;
  onNavigateTab: (tab: FleetTab) => void;
  onQuickLogService: (vehicleId: string) => void;
  onQuickDispatchTrip: (vehicleId: string) => void;
  onQuickAddFuel: (vehicleId: string) => void;
  onOpenVehicleDetails: (v: Vehicle) => void;
}

const STATUS_BADGE: Record<VehicleStatus, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Trip': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Under Maintenance': 'bg-amber-50 text-amber-700 border-amber-200',
  Idle: 'bg-slate-100 text-slate-700 border-slate-200',
  Inactive: 'bg-rose-50 text-rose-700 border-rose-200'
};

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

/**
 * Fleet Command Overview page: surfaces compliance & service due alerts,
 * live vehicle utilization cards, operating cost breakdown, and recent activity.
 */
export default function VehicleOverviewTab({
  vehicles,
  services,
  trips,
  fuelLogs,
  canCreate,
  onNavigateTab,
  onQuickLogService,
  onQuickDispatchTrip,
  onQuickAddFuel,
  onOpenVehicleDetails
}: VehicleOverviewTabProps) {
  const analytics = useMemo(() => {
    const serviceSpend = services
      .filter((s) => s.status !== 'Scheduled')
      .reduce((sum, s) => sum + Number(s.cost || 0), 0);
    const fuelSpend = fuelLogs.reduce((sum, f) => sum + Number(f.totalCost || 0), 0);
    const tripExpenses = trips
      .filter((t) => t.status !== 'Cancelled')
      .reduce((sum, t) => sum + Number(t.tripExpense || 0), 0);
    const freightRevenue = trips
      .filter((t) => t.status !== 'Cancelled')
      .reduce((sum, t) => sum + Number(t.freightRevenue || 0), 0);
    const totalOperatingCost = serviceSpend + fuelSpend + tripExpenses;
    const totalDistanceKm = trips
      .filter((t) => t.status !== 'Cancelled')
      .reduce((sum, t) => sum + Number(t.distanceKm || 0), 0);
    const validMileage = fuelLogs.filter((f) => Number(f.mileageKmpl || 0) > 0);
    const avgMileage =
      validMileage.length > 0
        ? (validMileage.reduce((sum, f) => sum + Number(f.mileageKmpl || 0), 0) / validMileage.length).toFixed(1)
        : '—';

    // Collect compliance expiry & periodic service alerts (both date & odometer thresholds)
    const alerts: Array<{
      vehicleId: string;
      registrationNumber: string;
      vehicleName: string;
      category: 'Service' | 'Compliance';
      title: string;
      severity: 'critical' | 'warning';
      detail: string;
    }> = [];

    for (const v of vehicles) {
      const checks: Array<{ label: string; date?: string }> = [
        { label: 'Insurance', date: v.insuranceExpiry },
        { label: 'PUC / Pollution', date: v.pucExpiry },
        { label: 'Permit', date: v.permitExpiry },
        { label: 'Fitness Certificate', date: v.fitnessExpiry }
      ];
      for (const c of checks) {
        const d = daysUntil(c.date);
        if (d !== null && d <= 30) {
          alerts.push({
            vehicleId: v._id,
            registrationNumber: v.registrationNumber,
            vehicleName: v.vehicleName,
            category: 'Compliance',
            title: `${c.label} ${d < 0 ? 'Expired' : 'Expiring Soon'}`,
            severity: d < 0 ? 'critical' : 'warning',
            detail: d < 0 ? `Expired ${Math.abs(d)}d ago (${formatDate(c.date!)})` : d === 0 ? 'Due today' : `Due in ${d}d (${formatDate(c.date!)})`
          });
        }
      }

      const nextSrvDays = daysUntil(v.nextServiceDate);
      if (nextSrvDays !== null && nextSrvDays <= 25) {
        alerts.push({
          vehicleId: v._id,
          registrationNumber: v.registrationNumber,
          vehicleName: v.vehicleName,
          category: 'Service',
          title: nextSrvDays < 0 ? 'Periodic Service Overdue' : 'Periodic Service Due Soon',
          severity: nextSrvDays < 0 ? 'critical' : 'warning',
          detail:
            nextSrvDays < 0
              ? `Overdue by ${Math.abs(nextSrvDays)}d (${formatDate(v.nextServiceDate!)})`
              : `Due in ${nextSrvDays}d (${formatDate(v.nextServiceDate!)})`
        });
      }

      const currentOdo = Number(v.odometerKm || 0);
      if (v.nextServiceOdometerKm && currentOdo >= v.nextServiceOdometerKm - 1000) {
        const rem = v.nextServiceOdometerKm - currentOdo;
        alerts.push({
          vehicleId: v._id,
          registrationNumber: v.registrationNumber,
          vehicleName: v.vehicleName,
          category: 'Service',
          title: rem <= 0 ? 'Odometer Service Threshold Reached' : 'Approaching Service Km Interval',
          severity: rem <= 0 ? 'critical' : 'warning',
          detail:
            rem <= 0
              ? `${currentOdo.toLocaleString('en-IN')} km (target ${v.nextServiceOdometerKm.toLocaleString('en-IN')} km)`
              : `Only ${rem.toLocaleString('en-IN')} km left before ${v.nextServiceOdometerKm.toLocaleString('en-IN')} km service`
        });
      }
    }

    alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));

    const perVehicleCosts = vehicles.map((v) => {
      const sCost = services.filter((s) => s.vehicleId === v._id && s.status !== 'Scheduled').reduce((acc, s) => acc + Number(s.cost || 0), 0);
      const fCost = fuelLogs.filter((f) => f.vehicleId === v._id).reduce((acc, f) => acc + Number(f.totalCost || 0), 0);
      const tCost = trips.filter((t) => t.vehicleId === v._id && t.status !== 'Cancelled').reduce((acc, t) => acc + Number(t.tripExpense || 0), 0);
      const rev = trips.filter((t) => t.vehicleId === v._id && t.status !== 'Cancelled').reduce((acc, t) => acc + Number(t.freightRevenue || 0), 0);
      const km = trips.filter((t) => t.vehicleId === v._id && t.status !== 'Cancelled').reduce((acc, t) => acc + Number(t.distanceKm || 0), 0);
      return {
        vehicle: v,
        sCost,
        fCost,
        tCost,
        totalCost: sCost + fCost + tCost,
        rev,
        km
      };
    });

    return {
      serviceSpend,
      fuelSpend,
      tripExpenses,
      freightRevenue,
      totalOperatingCost,
      totalDistanceKm,
      avgMileage,
      alerts,
      perVehicleCosts
    };
  }, [vehicles, services, trips, fuelLogs]);

  const activeTrips = useMemo(() => trips.filter((t) => t.status === 'In Transit' || t.status === 'Scheduled'), [trips]);
  const openServices = useMemo(() => services.filter((s) => s.status !== 'Completed'), [services]);

  const handleExportFleetOverview = () => {
    exportToCsv(
      'fleet-operating-summary.csv',
      ['Reg No', 'Vehicle', 'Driver', 'Status', 'Odometer (km)', 'Next Service Date', 'Service Cost (INR)', 'Fuel Cost (INR)', 'Trip Expense (INR)', 'Total Cost (INR)', 'Freight Revenue (INR)', 'Logged Distance (km)'],
      analytics.perVehicleCosts.map((row) => [
        row.vehicle.registrationNumber,
        row.vehicle.vehicleName,
        row.vehicle.driverName || '',
        row.vehicle.status,
        row.vehicle.odometerKm || 0,
        row.vehicle.nextServiceDate || '',
        row.sCost,
        row.fCost,
        row.tCost,
        row.totalCost,
        row.rev,
        row.km
      ])
    );
  };

  return (
    <div className="space-y-4">
      {/* Executive Fleet Economics & Efficiency Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Fleet Operating Economics &amp; Cost Breakdown</h3>
              <p className="text-[11px] text-slate-500">Live summary across service bills, fuel fill-ups, tolls &amp; freight trips</p>
            </div>
            <button
              type="button"
              onClick={handleExportFleetOverview}
              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> Export Overview CSV
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
              <p className="text-[10.5px] font-bold text-amber-800 uppercase">Service &amp; Repairs</p>
              <p className="text-lg font-black text-amber-900 mt-1 tabular-nums">{formatINR(analytics.serviceSpend)}</p>
              <p className="text-[10px] text-amber-700 mt-0.5">{services.length} log entries</p>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/70">
              <p className="text-[10.5px] font-bold text-sky-800 uppercase">Fuel Consumed</p>
              <p className="text-lg font-black text-sky-900 mt-1 tabular-nums">{formatINR(analytics.fuelSpend)}</p>
              <p className="text-[10px] text-sky-700 mt-0.5">Avg {analytics.avgMileage} km/L</p>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <p className="text-[10.5px] font-bold text-indigo-800 uppercase">Freight Revenue</p>
              <p className="text-lg font-black text-indigo-900 mt-1 tabular-nums">{formatINR(analytics.freightRevenue)}</p>
              <p className="text-[10px] text-indigo-700 mt-0.5">{analytics.totalDistanceKm.toLocaleString('en-IN')} km logged</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <p className="text-[10.5px] font-bold text-emerald-800 uppercase">Net Fleet Margin</p>
              <p className="text-lg font-black text-emerald-900 mt-1 tabular-nums">
                {formatINR(analytics.freightRevenue - analytics.totalOperatingCost)}
              </p>
              <p className="text-[10px] text-emerald-700 mt-0.5">Cost: {formatINR(analytics.totalOperatingCost)}</p>
            </div>
          </div>

          {/* Per-Vehicle Cost Distribution Bars */}
          <div className="space-y-2 pt-1">
            {analytics.perVehicleCosts.map((row) => {
              const maxSpend = Math.max(1, ...analytics.perVehicleCosts.map((r) => r.totalCost));
              const pct = Math.max(4, Math.round((row.totalCost / maxSpend) * 100));
              return (
                <div key={row.vehicle._id} className="text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <button
                      type="button"
                      onClick={() => onOpenVehicleDetails(row.vehicle)}
                      className="font-bold text-slate-800 hover:text-indigo-600 truncate text-left"
                    >
                      {row.vehicle.registrationNumber} · <span className="font-medium text-slate-500">{row.vehicle.vehicleName}</span>
                    </button>
                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                      {formatINR(row.totalCost)}{' '}
                      <span className="text-[10px] font-medium text-slate-400">
                        (Srv {formatINR(row.sCost)} · Fuel {formatINR(row.fCost)})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Service & Compliance Reminder Radar */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldAlert className={`w-4 h-4 ${analytics.alerts.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
              Service Due &amp; Compliance Radar ({analytics.alerts.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('services')}
              className="text-[11px] font-bold text-indigo-600 hover:underline"
            >
              View Service Log →
            </button>
          </div>

          {analytics.alerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-500 mb-2" />
              <p className="text-xs font-bold text-slate-700">All vehicles compliant &amp; within service schedule</p>
              <p className="text-[11px] text-slate-400 mt-0.5">No overdue insurance, PUC, permit, or maintenance dates</p>
            </div>
          ) : (
            <div className="space-y-2 flex-1">
              {analytics.alerts.map((al, i) => (
                <div
                  key={`${al.vehicleId}-${i}`}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-2.5 ${
                    al.severity === 'critical'
                      ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                      : 'bg-amber-50/70 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-extrabold">{al.registrationNumber}</span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/80 border border-current/20">
                        {al.category}
                      </span>
                    </div>
                    <p className="text-[11.5px] font-bold mt-1">{al.title}</p>
                    <p className="text-[10.5px] opacity-85">{al.detail}</p>
                  </div>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() =>
                        al.category === 'Service'
                          ? onQuickLogService(al.vehicleId)
                          : onNavigateTab('vehicles')
                      }
                      className="px-2.5 py-1 rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 text-[10.5px] font-bold shrink-0 shadow-2xs"
                    >
                      {al.category === 'Service' ? 'Log Service' : 'Renew Doc'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Quick Jump Strip */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigateTab('services')}
              className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200/80 text-center transition"
            >
              <p className="text-[11px] font-extrabold text-amber-900 flex items-center justify-center gap-1">
                <Wrench className="w-3.5 h-3.5" /> {openServices.length} Open
              </p>
              <p className="text-[10px] text-amber-700 font-semibold">Repairs / Sched</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('trips')}
              className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200/80 text-center transition"
            >
              <p className="text-[11px] font-extrabold text-indigo-900 flex items-center justify-center gap-1">
                <Route className="w-3.5 h-3.5" /> {activeTrips.length} Active
              </p>
              <p className="text-[10px] text-indigo-700 font-semibold">Dispatch Trips</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('fuel')}
              className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200/80 text-center transition"
            >
              <p className="text-[11px] font-extrabold text-sky-900 flex items-center justify-center gap-1">
                <Fuel className="w-3.5 h-3.5" /> {fuelLogs.length} Fills
              </p>
              <p className="text-[10px] text-sky-700 font-semibold">Fuel &amp; Mileage</p>
            </button>
          </div>
        </div>
      </div>

      {/* Live Fleet Command Grid (Vehicle-by-Vehicle Readiness & 1-Click Actions) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-indigo-600" /> Live Fleet Status &amp; Dispatch Board
            </h3>
            <p className="text-[11px] text-slate-500">Real-time view of driver assignments, odometer, upcoming service &amp; quick actions</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('vehicles')}
            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition"
          >
            Open Full Register ({vehicles.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {vehicles.map((v) => {
            const activeTrip = trips.find((t) => t.vehicleId === v._id && t.status === 'In Transit');
            const openSrv = services.find((s) => s.vehicleId === v._id && s.status === 'In Progress');
            return (
              <div
                key={v._id}
                className="rounded-xl border border-slate-200/90 p-3.5 hover:border-indigo-300 transition bg-slate-50/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenVehicleDetails(v)}
                      className="text-left group"
                    >
                      <p className="text-xs font-black text-slate-900 group-hover:text-indigo-600 transition">
                        {v.registrationNumber}
                      </p>
                      <p className="text-[11.5px] font-semibold text-slate-700">{v.vehicleName}</p>
                      <p className="text-[10.5px] text-slate-400">
                        {v.vehicleType} · {v.fuelType}{v.loadCapacity ? ` · ${v.loadCapacity}` : ''}
                      </p>
                    </button>
                    <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold shrink-0 ${STATUS_BADGE[v.status]}`}>
                      {v.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200/70">
                    <div>
                      <p className="text-slate-400 flex items-center gap-1">
                        <User className="w-3 h-3" /> Driver
                      </p>
                      <p className="font-bold text-slate-800 truncate">{v.driverName || 'Unassigned'}</p>
                      {v.driverPhone && (
                        <p className="text-[10px] text-slate-500 flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" /> {v.driverPhone}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-slate-400 flex items-center gap-1">
                        <Gauge className="w-3 h-3" /> Odometer
                      </p>
                      <p className="font-bold text-slate-800 tabular-nums">{(v.odometerKm || 0).toLocaleString('en-IN')} km</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        Next srv: {v.nextServiceDate ? formatDate(v.nextServiceDate) : '—'}
                      </p>
                    </div>
                  </div>

                  {activeTrip ? (
                    <div className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200/80 text-[10.5px] text-indigo-800 flex items-center gap-1.5">
                      <Navigation className="w-3 h-3 shrink-0" />
                      <span className="truncate font-semibold">
                        {activeTrip.tripNumber}: {activeTrip.origin} → {activeTrip.destination}
                      </span>
                    </div>
                  ) : openSrv ? (
                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200/80 text-[10.5px] text-amber-800 flex items-center gap-1.5">
                      <Wrench className="w-3 h-3 shrink-0" />
                      <span className="truncate font-semibold">
                        In Workshop: {openSrv.serviceType} ({openSrv.workshopName || 'Service Bay'})
                      </span>
                    </div>
                  ) : v.currentLocation ? (
                    <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-[10.5px] text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{v.currentLocation}</span>
                    </div>
                  ) : null}
                </div>

                {canCreate && (
                  <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200/60">
                    <button
                      type="button"
                      onClick={() => onQuickDispatchTrip(v._id)}
                      className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10.5px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <Plus className="w-3 h-3" /> Trip
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickLogService(v._id)}
                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10.5px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <Wrench className="w-3 h-3" /> Service
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddFuel(v._id)}
                      className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[10.5px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <Fuel className="w-3 h-3" /> Fuel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
