import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import {
  Settings,
  Vehicle,
  VehicleDocCategory,
  VehicleDocument,
  VehicleFuelRecord,
  VehicleServiceRecord,
  VehicleStatus,
  VehicleTripRecord,
  VehicleType
} from '../types';
import { formatDate, formatINR } from '../utils/format';
import { getModuleAccess, getStoredUser } from '../utils/rbac';
import VehicleOverviewTab, { FleetTab } from './vehicles/VehicleOverviewTab';
import VehicleServicesTab from './vehicles/VehicleServicesTab';
import VehicleTripsTab from './vehicles/VehicleTripsTab';
import VehicleFuelTab from './vehicles/VehicleFuelTab';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, exportVehiclePdf } from '../utils/exportPdf';
import { useUI } from './ToastContext';
import TablePagination, { usePagination } from './TablePagination';
import PageLoader from './PageLoader';
import {
  Truck,
  Plus,
  Search,
  RotateCcw,
  Download,
  FileDown,
  Edit2,
  Trash2,
  Eye,
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Phone,
  User,
  Gauge,
  ShieldCheck,
  Calendar,
  Paperclip,
  ExternalLink,
  LayoutDashboard,
  Wrench,
  Route,
  Fuel
} from 'lucide-react';

const VEHICLE_STATUSES: VehicleStatus[] = [
  'Active',
  'On Trip',
  'Under Maintenance',
  'Idle',
  'Inactive'
];

const VEHICLE_TYPES: VehicleType[] = [
  'Truck',
  'Mini Truck / Tempo',
  'Delivery Van',
  'Pickup',
  'Car',
  'Two-Wheeler',
  'Heavy Trailer'
];

const FUEL_TYPES: Array<Vehicle['fuelType']> = ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'];

const DOC_CATEGORIES: VehicleDocCategory[] = [
  'RC Book',
  'Insurance',
  'PUC / Pollution',
  'Permit',
  'Fitness Certificate',
  'Driver License',
  'Service Bill',
  'Vehicle Photo',
  'Other'
];

const STATUS_STYLE: Record<VehicleStatus, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Trip': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Under Maintenance': 'bg-amber-50 text-amber-700 border-amber-200',
  Idle: 'bg-slate-100 text-slate-700 border-slate-200',
  Inactive: 'bg-rose-50 text-rose-700 border-rose-200'
};

type ComplianceState = 'Valid' | 'Expiring Soon' | 'Expired';

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

function getExpiryMeta(dateStr?: string): { state: ComplianceState | 'Not Set'; label: string; days: number | null } {
  const days = daysUntil(dateStr);
  if (days === null) return { state: 'Not Set', label: 'Not set', days: null };
  if (days < 0) return { state: 'Expired', label: `Expired ${Math.abs(days)}d ago`, days };
  if (days <= 30) return { state: 'Expiring Soon', label: days === 0 ? 'Expires today' : `Due in ${days}d`, days };
  return { state: 'Valid', label: `Valid (${formatDate(dateStr!)})`, days };
}

function getVehicleCompliance(v: Vehicle): {
  overall: ComplianceState;
  alerts: Array<{ label: string; state: 'Expired' | 'Expiring Soon'; detail: string }>;
} {
  const checks = [
    { label: 'Insurance', date: v.insuranceExpiry },
    { label: 'PUC', date: v.pucExpiry },
    { label: 'Permit', date: v.permitExpiry },
    { label: 'Fitness', date: v.fitnessExpiry }
  ];
  const alerts: Array<{ label: string; state: 'Expired' | 'Expiring Soon'; detail: string }> = [];
  let hasExpired = false;
  let hasSoon = false;

  for (const c of checks) {
    const meta = getExpiryMeta(c.date);
    if (meta.state === 'Expired') {
      hasExpired = true;
      alerts.push({ label: c.label, state: 'Expired', detail: meta.label });
    } else if (meta.state === 'Expiring Soon') {
      hasSoon = true;
      alerts.push({ label: c.label, state: 'Expiring Soon', detail: meta.label });
    }
  }

  return {
    overall: hasExpired ? 'Expired' : hasSoon ? 'Expiring Soon' : 'Valid',
    alerts
  };
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsOptimizedDataUrl(file: File, maxDim = 1280): Promise<{ dataUrl: string; size: number; type: string }> {
  return new Promise((resolve, reject) => {
    if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve({ dataUrl: String(reader.result || ''), size: file.size, type: file.type });
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: String(reader.result || ''), size: file.size, type: file.type });
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve({
            dataUrl: compressed,
            size: Math.round((compressed.length * 3) / 4),
            type: 'image/jpeg'
          });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result || ''),
        size: file.size,
        type: file.type || 'application/octet-stream'
      });
    };
    reader.readAsDataURL(file);
  });
}

function emptyVehicleForm(): Partial<Vehicle> {
  return {
    registrationNumber: '',
    vehicleName: '',
    make: '',
    vehicleType: 'Delivery Van',
    fuelType: 'Diesel',
    year: new Date().getFullYear(),
    color: '',
    loadCapacity: '',
    status: 'Active',
    driverName: '',
    driverPhone: '',
    currentLocation: '',
    odometerKm: 0,
    rcNumber: '',
    chassisNumber: '',
    engineNumber: '',
    insuranceProvider: '',
    insurancePolicyNumber: '',
    insuranceExpiry: '',
    pucExpiry: '',
    permitExpiry: '',
    fitnessExpiry: '',
    lastServiceDate: '',
    nextServiceDate: '',
    purchaseDate: '',
    photoUrl: '',
    documents: [],
    notes: ''
  };
}

export default function Vehicles() {
  const { notify, confirmAction } = useUI();
  const [fleetTab, setFleetTab] = useState<FleetTab>('overview');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [services, setServices] = useState<VehicleServiceRecord[]>([]);
  const [trips, setTrips] = useState<VehicleTripRecord[]>([]);
  const [fuelLogs, setFuelLogs] = useState<VehicleFuelRecord[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [preselectServiceVeh, setPreselectServiceVeh] = useState<string | null>(null);
  const [preselectTripVeh, setPreselectTripVeh] = useState<string | null>(null);
  const [preselectFuelVeh, setPreselectFuelVeh] = useState<string | null>(null);

  const fleetAccess = getModuleAccess(getStoredUser(), 'vehicles');
  const canCreate = fleetAccess.canCreate;
  const canEdit = fleetAccess.canEdit;
  const canDelete = fleetAccess.canDelete;

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [complianceFilter, setComplianceFilter] = useState<'All' | ComplianceState>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'reg' | 'odometer' | 'insurance'>('newest');

  // Add / Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTab, setFormTab] = useState<'basic' | 'compliance' | 'uploads'>('basic');
  const [form, setForm] = useState<Partial<Vehicle>>(emptyVehicleForm());
  const [saving, setSaving] = useState(false);

  // Document Upload draft state (used both inside Form Modal and Details Modal)
  const [docCategory, setDocCategory] = useState<VehicleDocCategory>('RC Book');
  const [docTitle, setDocTitle] = useState('');
  const [docExpiry, setDocExpiry] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // View Details & Quick Upload Modal
  const [viewVehicle, setViewVehicle] = useState<Vehicle | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VehicleDocument | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const formDocInputRef = useRef<HTMLInputElement>(null);
  const quickDocInputRef = useRef<HTMLInputElement>(null);

  const loadData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [vList, srvList, trpList, fuelList, s] = await Promise.all([
        api.getVehicles(),
        api.getVehicleServices().catch(() => [] as VehicleServiceRecord[]),
        api.getVehicleTrips().catch(() => [] as VehicleTripRecord[]),
        api.getVehicleFuel().catch(() => [] as VehicleFuelRecord[]),
        api.getSettings().catch(() => null)
      ]);
      setVehicles(vList);
      setServices(srvList);
      setTrips(trpList);
      setFuelLogs(fuelList);
      if (s) setSettings(s);
    } catch (err: any) {
      notify(err.message || 'Failed to load fleet data', 'error');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (typeFilter !== 'All' && v.vehicleType !== typeFilter) return false;
      if (complianceFilter !== 'All' && getVehicleCompliance(v).overall !== complianceFilter) return false;
      if (q) {
        const hay = [
          v.registrationNumber,
          v.vehicleName,
          v.make,
          v.driverName,
          v.driverPhone,
          v.rcNumber,
          v.currentLocation,
          v.insurancePolicyNumber
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'reg') return a.registrationNumber.localeCompare(b.registrationNumber);
      if (sortBy === 'odometer') return (b.odometerKm || 0) - (a.odometerKm || 0);
      if (sortBy === 'insurance') {
        const da = daysUntil(a.insuranceExpiry) ?? 99999;
        const db = daysUntil(b.insuranceExpiry) ?? 99999;
        return da - db;
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [vehicles, search, statusFilter, typeFilter, complianceFilter, sortBy]);

  const { page, setPage, pageSize, setPageSize, paginatedItems, totalPages } = usePagination(filtered, 10);

  const hasFilters =
    search !== '' ||
    statusFilter !== 'All' ||
    typeFilter !== 'All' ||
    complianceFilter !== 'All' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setTypeFilter('All');
    setComplianceFilter('All');
    setSortBy('newest');
    setPage(1);
  };

  // Summary metrics
  const kpis = useMemo(() => {
    const total = vehicles.length;
    const active = vehicles.filter((v) => v.status === 'Active').length;
    const onTrip = vehicles.filter((v) => v.status === 'On Trip').length;
    const maintenance = vehicles.filter((v) => v.status === 'Under Maintenance').length;
    const idleOrInactive = vehicles.filter((v) => v.status === 'Idle' || v.status === 'Inactive').length;
    const totalDocs = vehicles.reduce((sum, v) => sum + (v.documents?.length || 0), 0);
    const alertVehicles = vehicles.filter((v) => getVehicleCompliance(v).overall !== 'Valid').length;
    const totalServiceSpend = services.filter((s) => s.status !== 'Scheduled').reduce((s, x) => s + Number(x.cost || 0), 0);
    const totalFuelSpend = fuelLogs.reduce((s, x) => s + Number(x.totalCost || 0), 0);
    const openTrips = trips.filter((t) => t.status === 'In Transit' || t.status === 'Scheduled').length;
    return {
      total,
      active,
      onTrip,
      maintenance,
      idleOrInactive,
      totalDocs,
      alertVehicles,
      totalServiceSpend,
      totalFuelSpend,
      openTrips
    };
  }, [vehicles, services, trips, fuelLogs]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyVehicleForm());
    setFormTab('basic');
    setDocCategory('RC Book');
    setDocTitle('');
    setDocExpiry('');
    setShowFormModal(true);
  };

  const openEditModal = (v: Vehicle, startTab: 'basic' | 'compliance' | 'uploads' = 'basic') => {
    setEditingId(v._id);
    setForm({
      ...emptyVehicleForm(),
      ...v,
      documents: Array.isArray(v.documents) ? [...v.documents] : []
    });
    setFormTab(startTab);
    setDocCategory('RC Book');
    setDocTitle('');
    setDocExpiry('');
    setShowFormModal(true);
  };

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select an image file (JPG, PNG, or WEBP)', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify('Photo must be under 8 MB', 'error');
      return;
    }
    setUploadingFile(true);
    try {
      const result = await readFileAsOptimizedDataUrl(file, 960);
      setForm((prev) => ({ ...prev, photoUrl: result.dataUrl }));
      notify('Vehicle photo attached', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not process image', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const buildDocumentFromFile = async (file: File): Promise<VehicleDocument | null> => {
    if (file.size > 6 * 1024 * 1024) {
      notify(`"${file.name}" exceeds the 6 MB limit`, 'error');
      return null;
    }
    const { dataUrl, size, type } = await readFileAsOptimizedDataUrl(file, 1400);
    return {
      id: `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: docTitle.trim() || `${docCategory} - ${file.name.replace(/\.[^/.]+$/, '')}`,
      category: docCategory,
      fileName: file.name,
      fileType: type,
      fileSize: size,
      dataUrl,
      expiryDate: docExpiry || undefined,
      uploadedAt: new Date().toISOString()
    };
  };

  const handleFormDocFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingFile(true);
    try {
      const added: VehicleDocument[] = [];
      for (const file of Array.from(fileList)) {
        const doc = await buildDocumentFromFile(file);
        if (doc) added.push(doc);
      }
      if (added.length > 0) {
        setForm((prev) => ({
          ...prev,
          documents: [...added, ...(prev.documents || [])]
        }));
        setDocTitle('');
        setDocExpiry('');
        notify(`${added.length} document${added.length > 1 ? 's' : ''} added — click Save Vehicle to store`, 'success');
      }
    } catch (err: any) {
      notify(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingFile(false);
      if (formDocInputRef.current) formDocInputRef.current.value = '';
    }
  };

  const handleQuickUploadToVehicle = async (fileList: FileList | null) => {
    if (!viewVehicle || !fileList || fileList.length === 0) return;
    setUploadingFile(true);
    try {
      const added: VehicleDocument[] = [];
      for (const file of Array.from(fileList)) {
        const doc = await buildDocumentFromFile(file);
        if (doc) added.push(doc);
      }
      if (added.length > 0) {
        const nextDocs = [...added, ...(viewVehicle.documents || [])];
        const updated = await api.updateVehicle(viewVehicle._id, { documents: nextDocs });
        setVehicles((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
        setViewVehicle(updated);
        setDocTitle('');
        setDocExpiry('');
        notify(`Uploaded ${added.length} document${added.length > 1 ? 's' : ''} to ${updated.registrationNumber}`, 'success');
      }
    } catch (err: any) {
      notify(err.message || 'Document upload failed', 'error');
    } finally {
      setUploadingFile(false);
      if (quickDocInputRef.current) quickDocInputRef.current.value = '';
    }
  };

  const handleDeleteDocFromView = async (docId: string) => {
    if (!viewVehicle) return;
    const ok = await confirmAction({
      title: 'Delete Document',
      message: 'Remove this uploaded document from the vehicle?',
      confirmLabel: 'Remove',
      danger: true
    });
    if (!ok) return;
    try {
      const nextDocs = (viewVehicle.documents || []).filter((d) => d.id !== docId);
      const updated = await api.updateVehicle(viewVehicle._id, { documents: nextDocs });
      setVehicles((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
      setViewVehicle(updated);
      notify('Document removed', 'info');
    } catch (err: any) {
      notify(err.message || 'Failed to delete document', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registrationNumber?.trim() || !form.vehicleName?.trim()) {
      setFormTab('basic');
      notify('Registration number and vehicle name are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Vehicle> = {
        ...form,
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        odometerKm: Number(form.odometerKm || 0),
        year: form.year ? Number(form.year) : undefined
      };
      if (editingId) {
        const updated = await api.updateVehicle(editingId, payload);
        setVehicles((prev) => prev.map((v) => (v._id === editingId ? updated : v)));
        if (viewVehicle?._id === editingId) setViewVehicle(updated);
        notify(`Updated ${updated.registrationNumber}`, 'success');
      } else {
        const created = await api.createVehicle(payload);
        setVehicles((prev) => [created, ...prev]);
        notify(`Added vehicle ${created.registrationNumber}`, 'success');
      }
      setShowFormModal(false);
    } catch (err: any) {
      notify(err.message || 'Failed to save vehicle', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (vehicle: Vehicle, newStatus: VehicleStatus) => {
    if (vehicle.status === newStatus) return;
    try {
      const updated = await api.updateVehicleStatus(vehicle._id, newStatus);
      setVehicles((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
      if (viewVehicle?._id === updated._id) setViewVehicle(updated);
      notify(`${vehicle.registrationNumber} status updated to ${newStatus}`, 'success');
    } catch (err: any) {
      notify(err.message || 'Status update failed', 'error');
    }
  };

  const handleDeleteVehicle = async (vehicle: Vehicle) => {
    const ok = await confirmAction({
      title: 'Delete Vehicle',
      message: `Delete vehicle ${vehicle.registrationNumber} (${vehicle.vehicleName}) and all its attached documents?`,
      confirmLabel: 'Delete Vehicle',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteVehicle(vehicle._id);
      setVehicles((prev) => prev.filter((v) => v._id !== vehicle._id));
      if (viewVehicle?._id === vehicle._id) setViewVehicle(null);
      notify(`Deleted ${vehicle.registrationNumber}`, 'info');
    } catch (err: any) {
      notify(err.message || 'Failed to delete vehicle', 'error');
    }
  };

  const downloadDocument = (doc: VehicleDocument) => {
    const a = document.createElement('a');
    a.href = doc.dataUrl;
    a.download = doc.fileName || `${doc.title}.file`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'vehicles-fleet-register',
      ['Reg No', 'Vehicle Name', 'Make', 'Type', 'Fuel', 'Capacity', 'Status', 'Driver', 'Driver Phone', 'Location', 'Odometer (km)', 'RC No', 'Insurance Expiry', 'PUC Expiry', 'Permit Expiry', 'Fitness Expiry', 'Uploaded Docs'],
      filtered.map((v) => [
        v.registrationNumber,
        v.vehicleName,
        v.make || '',
        v.vehicleType,
        v.fuelType,
        v.loadCapacity || '',
        v.status,
        v.driverName || '',
        v.driverPhone || '',
        v.currentLocation || '',
        v.odometerKm || 0,
        v.rcNumber || '',
        v.insuranceExpiry || '',
        v.pucExpiry || '',
        v.permitExpiry || '',
        v.fitnessExpiry || '',
        v.documents?.length || 0
      ])
    );
    notify('Fleet register exported to CSV', 'success');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      title: 'VEHICLES & FLEET REGISTER',
      subtitle: `${filtered.length} vehicles listed · Fleet status & document compliance`,
      filename: 'vehicles-fleet-register',
      settings,
      summary: [
        { label: 'Total Vehicles', value: String(kpis.total) },
        { label: 'Active / On Trip', value: `${kpis.active + kpis.onTrip}` },
        { label: 'Maintenance', value: String(kpis.maintenance) },
        { label: 'Compliance Alerts', value: String(kpis.alertVehicles) }
      ],
      columns: ['Reg No', 'Vehicle', 'Type / Fuel', 'Driver', 'Odometer', 'Ins. Expiry', 'Docs', 'Status'],
      rows: filtered.map((v) => [
        v.registrationNumber,
        v.vehicleName,
        `${v.vehicleType} (${v.fuelType})`,
        v.driverName ? `${v.driverName}${v.driverPhone ? ` · ${v.driverPhone}` : ''}` : 'Unassigned',
        `${(v.odometerKm || 0).toLocaleString('en-IN')} km`,
        v.insuranceExpiry ? formatDate(v.insuranceExpiry) : '-',
        String(v.documents?.length || 0),
        v.status
      ])
    });
    notify('Fleet register exported to A4 Portrait PDF', 'success');
  };

  if (loading) {
    return <PageLoader label="vehicles & fleet" variant="table" />;
  }

  return (
    <div className="p-3.5 sm:p-5 space-y-4 w-full">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500">Total Fleet</span>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{kpis.total}</p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
            <strong className="text-slate-700">{kpis.totalDocs}</strong> uploaded compliance documents
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500">Active &amp; On Trip</span>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {kpis.active + kpis.onTrip}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
            <strong className="text-slate-700">{kpis.active}</strong> ready ·{' '}
            <strong className="text-indigo-600">{kpis.onTrip}</strong> currently on trip
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500">Maintenance &amp; Fuel Cost</span>
              <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatINR(kpis.totalServiceSpend + kpis.totalFuelSpend)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
            Service {formatINR(kpis.totalServiceSpend)} · Fuel {formatINR(kpis.totalFuelSpend)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500">Compliance &amp; Due Alerts</span>
              <p className={`text-2xl font-extrabold mt-1 tabular-nums ${kpis.alertVehicles > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {kpis.alertVehicles}
              </p>
            </div>
            <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpis.alertVehicles > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
            <strong className="text-amber-700">{kpis.maintenance}</strong> in service ·{' '}
            <strong className="text-indigo-600">{kpis.openTrips}</strong> active trips
          </p>
        </div>
      </div>

      {/* Modular Fleet Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'overview' as FleetTab, label: 'Fleet Overview', icon: LayoutDashboard },
            { id: 'vehicles' as FleetTab, label: `Vehicles & Docs (${vehicles.length})`, icon: Truck },
            { id: 'services' as FleetTab, label: `Service & Repairs (${services.length})`, icon: Wrench },
            { id: 'trips' as FleetTab, label: `Trips & Dispatch (${trips.length})`, icon: Route },
            { id: 'fuel' as FleetTab, label: `Fuel & Mileage (${fuelLogs.length})`, icon: Fuel }
          ].map((t) => {
            const Icon = t.icon;
            const active = fleetTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFleetTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        {canCreate && fleetTab !== 'vehicles' && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold flex items-center gap-1 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Register Vehicle
          </button>
        )}
      </div>

      {fleetTab === 'overview' && (
        <VehicleOverviewTab
          vehicles={vehicles}
          services={services}
          trips={trips}
          fuelLogs={fuelLogs}
          canCreate={canCreate}
          onNavigateTab={setFleetTab}
          onQuickLogService={(vehicleId) => {
            setPreselectServiceVeh(vehicleId);
            setFleetTab('services');
          }}
          onQuickDispatchTrip={(vehicleId) => {
            setPreselectTripVeh(vehicleId);
            setFleetTab('trips');
          }}
          onQuickAddFuel={(vehicleId) => {
            setPreselectFuelVeh(vehicleId);
            setFleetTab('fuel');
          }}
          onOpenVehicleDetails={(v) => setViewVehicle(v)}
        />
      )}

      {fleetTab === 'services' && (
        <VehicleServicesTab
          vehicles={vehicles}
          services={services}
          settings={settings}
          preselectVehicleId={preselectServiceVeh}
          onClearPreselect={() => setPreselectServiceVeh(null)}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onReload={() => loadData(false)}
        />
      )}

      {fleetTab === 'trips' && (
        <VehicleTripsTab
          vehicles={vehicles}
          trips={trips}
          settings={settings}
          preselectVehicleId={preselectTripVeh}
          onClearPreselect={() => setPreselectTripVeh(null)}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onReload={() => loadData(false)}
        />
      )}

      {fleetTab === 'fuel' && (
        <VehicleFuelTab
          vehicles={vehicles}
          fuelLogs={fuelLogs}
          settings={settings}
          preselectVehicleId={preselectFuelVeh}
          onClearPreselect={() => setPreselectFuelVeh(null)}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onReload={() => loadData(false)}
        />
      )}

      {fleetTab === 'vehicles' && (
        <>
      {/* Filter Toolbar & Actions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vehicles-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search plate no, vehicle, driver, RC, location..."
              className="input-light pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" /> CSV
            </button>
            <button
              onClick={handleExportPdf}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <FileDown className="w-3.5 h-3.5 text-slate-500" /> PDF
            </button>
            {canCreate && (
              <button
                onClick={openCreateModal}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add Vehicle
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <select
            id="vehicles-status-filter"
            name="status-filter"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="select-compact"
          >
            <option value="All">All Statuses</option>
            {VEHICLE_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <select
            id="vehicles-type-filter"
            name="type-filter"
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="select-compact"
          >
            <option value="All">All Vehicle Types</option>
            {VEHICLE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            id="vehicles-compliance-filter"
            name="compliance-filter"
            value={complianceFilter}
            onChange={(e) => { setComplianceFilter(e.target.value as any); setPage(1); }}
            className="select-compact"
          >
            <option value="All">All Compliance</option>
            <option value="Valid">Valid Only</option>
            <option value="Expiring Soon">Expiring Soon (≤30d)</option>
            <option value="Expired">Expired Only</option>
          </select>

          <select
            id="vehicles-sort-by"
            name="sort-by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="select-compact"
          >
            <option value="newest">Sort: Newest Added</option>
            <option value="reg">Sort: Reg No (A–Z)</option>
            <option value="odometer">Sort: Odometer (High–Low)</option>
            <option value="insurance">Sort: Insurance Expiry</option>
          </select>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Main Fleet Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs font-semibold text-slate-400">Loading vehicle register...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Truck className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No vehicles found</p>
            <p className="text-xs text-slate-400 mt-1">
              {hasFilters ? 'Try clearing your search or filters.' : 'Click "Add Vehicle" to register your first vehicle and upload documents.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[920px]">
                <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Vehicle &amp; Plate #</th>
                    <th className="py-3 px-3.5 font-semibold">Driver &amp; Location</th>
                    <th className="py-3 px-3.5 font-semibold">Odometer &amp; Service</th>
                    <th className="py-3 px-3.5 font-semibold">Compliance</th>
                    <th className="py-3 px-3.5 font-semibold">Documents</th>
                    <th className="py-3 px-3.5 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedItems.map((v) => {
                    const comp = getVehicleCompliance(v);
                    const docsCount = v.documents?.length || 0;
                    return (
                      <tr key={v._id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {v.photoUrl ? (
                              <img
                                src={v.photoUrl}
                                alt={v.registrationNumber}
                                onClick={() => setViewVehicle(v)}
                                className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 cursor-pointer"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setViewVehicle(v)}
                                className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0"
                                title="View vehicle details"
                              >
                                <Truck className="w-5 h-5" />
                              </button>
                            )}
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setViewVehicle(v)}
                                className="font-extrabold text-slate-900 hover:text-indigo-600 transition tracking-tight block text-left"
                              >
                                {v.registrationNumber}
                              </button>
                              <p className="text-[11.5px] font-semibold text-slate-700 truncate max-w-[210px]">
                                {v.vehicleName}
                              </p>
                              <p className="text-[10.5px] text-slate-400">
                                {v.vehicleType} · {v.fuelType}{v.loadCapacity ? ` · ${v.loadCapacity}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3.5">
                          <p className="font-semibold text-slate-800 flex items-center gap-1">
                            <User className="w-3 h-3 text-slate-400 shrink-0" />
                            {v.driverName || 'Unassigned'}
                          </p>
                          {v.driverPhone && (
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                              {v.driverPhone}
                            </p>
                          )}
                          {v.currentLocation && (
                            <p className="text-[10.5px] text-slate-400 flex items-center gap-1 mt-0.5 truncate max-w-[175px]">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {v.currentLocation}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3.5">
                          <p className="font-bold text-slate-800 tabular-nums flex items-center gap-1">
                            <Gauge className="w-3.5 h-3.5 text-slate-400" />
                            {(v.odometerKm || 0).toLocaleString('en-IN')} km
                          </p>
                          <p className="text-[10.5px] text-slate-400 mt-0.5">
                            Next service: {v.nextServiceDate ? formatDate(v.nextServiceDate) : '—'}
                          </p>
                        </td>

                        <td className="py-3 px-3.5">
                          {comp.overall === 'Valid' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                              <ShieldCheck className="w-3 h-3" /> All Valid
                            </span>
                          ) : (
                            <div className="space-y-1">
                              {comp.alerts.slice(0, 2).map((a, idx) => (
                                <span
                                  key={idx}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold mr-1 ${
                                    a.state === 'Expired'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200/80'
                                  }`}
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  {a.label}: {a.detail}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3.5">
                          <button
                            type="button"
                            onClick={() => setViewVehicle(v)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                              docsCount > 0
                                ? 'bg-indigo-50/80 text-indigo-700 border-indigo-200/80 hover:bg-indigo-100'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                            title="View or upload vehicle documents"
                          >
                            <Paperclip className="w-3 h-3" />
                            {docsCount > 0 ? `${docsCount} File${docsCount > 1 ? 's' : ''}` : 'Upload'}
                          </button>
                        </td>

                        <td className="py-3 px-3.5">
                          <select
                            name="v-status"
                            disabled={!canEdit}
                            value={v.status}
                            onChange={(e) => handleQuickStatusChange(v, e.target.value as VehicleStatus)}
                            aria-label={`Change status for ${v.registrationNumber}`}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border focus:outline-none transition disabled:cursor-default ${STATUS_STYLE[v.status]}`}
                          >
                            {VEHICLE_STATUSES.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-800">
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setViewVehicle(v)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                              title="View full details & documents"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  onClick={() => openEditModal(v, 'uploads')}
                                  className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                                  title="Upload photo / documents"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => openEditModal(v, 'basic')}
                                  className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                  title="Edit vehicle"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => exportVehiclePdf(v, settings)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
                              title="Download Vehicle Profile PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteVehicle(v)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Delete vehicle"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>
        </>
      )}

      {/* ============================================================
          ADD / EDIT VEHICLE MODAL (3 Easy Tabs: Basic, Compliance, Uploads)
          ============================================================ */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {editingId ? `Edit Vehicle · ${form.registrationNumber}` : 'Register New Vehicle'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Enter vehicle details, compliance dates, status &amp; upload documents</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Step/Section Tabs */}
            <div className="px-5 pt-2.5 bg-slate-50/70 border-b border-slate-200/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {[
                { id: 'basic', label: '1. Basic & Driver' },
                { id: 'compliance', label: '2. RC, Insurance & Service' },
                { id: 'uploads', label: `3. Photo & Documents (${form.documents?.length || 0})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormTab(tab.id as any)}
                  className={`px-3.5 py-2 text-xs font-bold rounded-t-xl border-b-2 whitespace-nowrap transition ${
                    formTab === tab.id
                      ? 'border-indigo-600 text-indigo-700 bg-white'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              {formTab === 'basic' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="vehicles-registration-plate-no" className="block text-[11px] font-bold text-slate-600 mb-1">Registration / Plate No *</label>
                    <input
                      id="vehicles-registration-plate-no"
                      name="registration-plate-no"
                      type="text"
                      required
                      value={form.registrationNumber || ''}
                      onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g. MH-12-TR-4521"
                      className="input-light uppercase font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="vehicles-vehicle-name-model" className="block text-[11px] font-bold text-slate-600 mb-1">Vehicle Name / Model *</label>
                    <input
                      id="vehicles-vehicle-name-model"
                      name="vehicle-name-model"
                      type="text"
                      required
                      value={form.vehicleName || ''}
                      onChange={(e) => setForm({ ...form, vehicleName: e.target.value })}
                      placeholder="e.g. Tata Ace Gold Diesel"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-brand-make" className="block text-[11px] font-bold text-slate-600 mb-1">Brand / Make</label>
                    <input
                      id="vehicles-brand-make"
                      name="brand-make"
                      type="text"
                      value={form.make || ''}
                      onChange={(e) => setForm({ ...form, make: e.target.value })}
                      placeholder="Tata Motors, Mahindra..."
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-vehicle-type" className="block text-[11px] font-bold text-slate-600 mb-1">Vehicle Type</label>
                    <select
                      id="vehicles-vehicle-type"
                      name="vehicle-type"
                      value={form.vehicleType || 'Delivery Van'}
                      onChange={(e) => setForm({ ...form, vehicleType: e.target.value as VehicleType })}
                      className="input-light"
                    >
                      {VEHICLE_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vehicles-current-status" className="block text-[11px] font-bold text-slate-600 mb-1">Current Status</label>
                    <select
                      id="vehicles-current-status"
                      name="current-status"
                      value={form.status || 'Active'}
                      onChange={(e) => setForm({ ...form, status: e.target.value as VehicleStatus })}
                      className="input-light font-semibold"
                    >
                      {VEHICLE_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vehicles-fuel-type" className="block text-[11px] font-bold text-slate-600 mb-1">Fuel Type</label>
                    <select
                      id="vehicles-fuel-type"
                      name="fuel-type"
                      value={form.fuelType || 'Diesel'}
                      onChange={(e) => setForm({ ...form, fuelType: e.target.value as Vehicle['fuelType'] })}
                      className="input-light"
                    >
                      {FUEL_TYPES.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vehicles-load-capacity" className="block text-[11px] font-bold text-slate-600 mb-1">Load Capacity</label>
                    <input
                      id="vehicles-load-capacity"
                      name="load-capacity"
                      type="text"
                      value={form.loadCapacity || ''}
                      onChange={(e) => setForm({ ...form, loadCapacity: e.target.value })}
                      placeholder="e.g. 1,500 kg / 3.5 Ton"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-model-year-color" className="block text-[11px] font-bold text-slate-600 mb-1">Model Year / Color</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="vehicles-model-year-color"
                        name="model-year-color"
                        type="number"
                        value={form.year || ''}
                        onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                        placeholder="2025"
                        className="input-light"
                      />
                      <input
                        id="vehicles-color"
                        name="color"
                        type="text"
                        value={form.color || ''}
                        onChange={(e) => setForm({ ...form, color: e.target.value })}
                        placeholder="White"
                        className="input-light"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="vehicles-assigned-driver-name" className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Driver Name</label>
                    <input
                      id="vehicles-assigned-driver-name"
                      name="assigned-driver-name"
                      type="text"
                      value={form.driverName || ''}
                      onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                      placeholder="Driver full name"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-driver-phone" className="block text-[11px] font-bold text-slate-600 mb-1">Driver Phone</label>
                    <input
                      id="vehicles-driver-phone"
                      name="driver-phone"
                      type="text"
                      value={form.driverPhone || ''}
                      onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                      placeholder="10-digit mobile"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-odometer-reading-km" className="block text-[11px] font-bold text-slate-600 mb-1">Odometer Reading (km)</label>
                    <input
                      id="vehicles-odometer-reading-km"
                      name="odometer-reading-km"
                      type="number"
                      min={0}
                      value={form.odometerKm ?? 0}
                      onChange={(e) => setForm({ ...form, odometerKm: Number(e.target.value) })}
                      placeholder="e.g. 42500"
                      className="input-light"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="vehicles-current-location-route" className="block text-[11px] font-bold text-slate-600 mb-1">Current Location / Route</label>
                    <input
                      id="vehicles-current-location-route"
                      name="current-location-route"
                      type="text"
                      value={form.currentLocation || ''}
                      onChange={(e) => setForm({ ...form, currentLocation: e.target.value })}
                      placeholder="e.g. Main Warehouse Hub, Pune–Mumbai Route..."
                      className="input-light"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="vehicles-notes" className="block text-[11px] font-bold text-slate-600 mb-1">Notes</label>
                    <textarea
                      id="vehicles-notes"
                      name="notes"
                      rows={2}
                      value={form.notes || ''}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Maintenance remarks, route instructions, permit details..."
                      className="input-light resize-none"
                    />
                  </div>
                </div>
              )}

              {formTab === 'compliance' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="vehicles-rc-number" className="block text-[11px] font-bold text-slate-600 mb-1">RC Number</label>
                    <input
                      id="vehicles-rc-number"
                      name="rc-number"
                      type="text"
                      value={form.rcNumber || ''}
                      onChange={(e) => setForm({ ...form, rcNumber: e.target.value })}
                      placeholder="RC-MH12-2024-..."
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-chassis-number" className="block text-[11px] font-bold text-slate-600 mb-1">Chassis Number</label>
                    <input
                      id="vehicles-chassis-number"
                      name="chassis-number"
                      type="text"
                      value={form.chassisNumber || ''}
                      onChange={(e) => setForm({ ...form, chassisNumber: e.target.value })}
                      placeholder="Chassis VIN"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-engine-number" className="block text-[11px] font-bold text-slate-600 mb-1">Engine Number</label>
                    <input
                      id="vehicles-engine-number"
                      name="engine-number"
                      type="text"
                      value={form.engineNumber || ''}
                      onChange={(e) => setForm({ ...form, engineNumber: e.target.value })}
                      placeholder="Engine #..."
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-insurance-provider" className="block text-[11px] font-bold text-slate-600 mb-1">Insurance Provider</label>
                    <input
                      id="vehicles-insurance-provider"
                      name="insurance-provider"
                      type="text"
                      value={form.insuranceProvider || ''}
                      onChange={(e) => setForm({ ...form, insuranceProvider: e.target.value })}
                      placeholder="ICICI Lombard, HDFC ERGO..."
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-insurance-policy-number" className="block text-[11px] font-bold text-slate-600 mb-1">Insurance Policy Number</label>
                    <input
                      id="vehicles-insurance-policy-number"
                      name="insurance-policy-number"
                      type="text"
                      value={form.insurancePolicyNumber || ''}
                      onChange={(e) => setForm({ ...form, insurancePolicyNumber: e.target.value })}
                      placeholder="Policy #..."
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-insurance-expiry-date" className="block text-[11px] font-bold text-slate-600 mb-1">Insurance Expiry Date</label>
                    <input
                      id="vehicles-insurance-expiry-date"
                      name="insurance-expiry-date"
                      type="date"
                      value={form.insuranceExpiry || ''}
                      onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-puc-pollution-expiry" className="block text-[11px] font-bold text-slate-600 mb-1">PUC / Pollution Expiry</label>
                    <input
                      id="vehicles-puc-pollution-expiry"
                      name="puc-pollution-expiry"
                      type="date"
                      value={form.pucExpiry || ''}
                      onChange={(e) => setForm({ ...form, pucExpiry: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-permit-expiry-date" className="block text-[11px] font-bold text-slate-600 mb-1">Permit Expiry Date</label>
                    <input
                      id="vehicles-permit-expiry-date"
                      name="permit-expiry-date"
                      type="date"
                      value={form.permitExpiry || ''}
                      onChange={(e) => setForm({ ...form, permitExpiry: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-fitness-certificate-expiry" className="block text-[11px] font-bold text-slate-600 mb-1">Fitness Certificate Expiry</label>
                    <input
                      id="vehicles-fitness-certificate-expiry"
                      name="fitness-certificate-expiry"
                      type="date"
                      value={form.fitnessExpiry || ''}
                      onChange={(e) => setForm({ ...form, fitnessExpiry: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-purchase-date" className="block text-[11px] font-bold text-slate-600 mb-1">Purchase Date</label>
                    <input
                      id="vehicles-purchase-date"
                      name="purchase-date"
                      type="date"
                      value={form.purchaseDate || ''}
                      onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-last-service-date" className="block text-[11px] font-bold text-slate-600 mb-1">Last Service Date</label>
                    <input
                      id="vehicles-last-service-date"
                      name="last-service-date"
                      type="date"
                      value={form.lastServiceDate || ''}
                      onChange={(e) => setForm({ ...form, lastServiceDate: e.target.value })}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-next-service-due" className="block text-[11px] font-bold text-slate-600 mb-1">Next Service Due</label>
                    <input
                      id="vehicles-next-service-due"
                      name="next-service-due"
                      type="date"
                      value={form.nextServiceDate || ''}
                      onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })}
                      className="input-light"
                    />
                  </div>
                </div>
              )}

              {formTab === 'uploads' && (
                <div className="space-y-4">
                  {/* Vehicle Photo Upload */}
                  <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {form.photoUrl ? (
                        <img
                          src={form.photoUrl}
                          alt="Vehicle preview"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-slate-800">Vehicle Display Photo</p>
                        <p className="text-[11px] text-slate-500">Upload a JPG, PNG, or WEBP photo of the vehicle</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="vehicles-file-33"
                        name="file-33"
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={uploadingFile}
                        className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
                      >
                        <Upload className="w-3.5 h-3.5" /> {form.photoUrl ? 'Change Photo' : 'Upload Photo'}
                      </button>
                      {form.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, photoUrl: '' })}
                          className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Document Upload Zone */}
                  <div className="p-4 rounded-xl border border-slate-200/80 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-800">Upload Vehicle Documents (RC, Insurance, PUC, Permit, License...)</p>
                      <span className="text-[10.5px] text-slate-400">PDF or Image · Max 6 MB/file</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="vehicles-document-type" className="block text-[10.5px] font-bold text-slate-500 mb-1">Document Type</label>
                        <select
                          id="vehicles-document-type"
                          name="document-type"
                          value={docCategory}
                          onChange={(e) => setDocCategory(e.target.value as VehicleDocCategory)}
                          className="input-light"
                        >
                          {DOC_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="vehicles-document-label-optional" className="block text-[10.5px] font-bold text-slate-500 mb-1">Document Label (Optional)</label>
                        <input
                          id="vehicles-document-label-optional"
                          name="document-label-optional"
                          type="text"
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          placeholder="e.g. Comprehensive Policy 2026"
                          className="input-light"
                        />
                      </div>
                      <div>
                        <label htmlFor="vehicles-expiry-date-optional" className="block text-[10.5px] font-bold text-slate-500 mb-1">Expiry Date (Optional)</label>
                        <input
                          id="vehicles-expiry-date-optional"
                          name="expiry-date-optional"
                          type="date"
                          value={docExpiry}
                          onChange={(e) => setDocExpiry(e.target.value)}
                          className="input-light"
                        />
                      </div>
                    </div>

                    <div
                      onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        handleFormDocFiles(e.dataTransfer.files);
                      }}
                      onClick={() => formDocInputRef.current?.click()}
                      className={`p-5 rounded-xl border-2 border-dashed text-center cursor-pointer transition ${
                        dragActive
                          ? 'border-indigo-500 bg-indigo-50/70'
                          : 'border-slate-200 hover:border-indigo-300 bg-slate-50/50'
                      }`}
                    >
                      <input
                        id="vehicles-file-37"
                        name="file-37"
                        ref={formDocInputRef}
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx"
                        className="hidden"
                        onChange={(e) => handleFormDocFiles(e.target.files)}
                      />
                      <Upload className="w-6 h-6 text-indigo-500 mx-auto mb-1.5" />
                      <p className="text-xs font-bold text-slate-700">
                        {uploadingFile ? 'Processing file...' : 'Click to browse or drag & drop documents here'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Supports PDF, JPG, PNG, WEBP, DOC</p>
                    </div>

                    {/* Attached Files List */}
                    {(form.documents || []).length > 0 && (
                      <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                        {(form.documents || []).map((doc) => (
                          <div key={doc.id} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white hover:bg-slate-50/60">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                {doc.fileType.startsWith('image/') ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">{doc.title}</p>
                                <p className="text-[10.5px] text-slate-400 truncate">
                                  <span className="font-semibold text-indigo-600">{doc.category}</span> · {doc.fileName} · {formatFileSize(doc.fileSize)}
                                  {doc.expiryDate ? ` · Exp: ${formatDate(doc.expiryDate)}` : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(doc)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                title="Preview"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadDocument(doc)}
                                className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                                title="Download"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    documents: (prev.documents || []).filter((d) => d.id !== doc.id)
                                  }))
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                title="Remove"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {formTab !== 'basic' && (
                    <button
                      type="button"
                      onClick={() => setFormTab(formTab === 'uploads' ? 'compliance' : 'basic')}
                      className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                    >
                      ← Previous
                    </button>
                  )}
                  {formTab !== 'uploads' && (
                    <button
                      type="button"
                      onClick={() => setFormTab(formTab === 'basic' ? 'compliance' : 'uploads')}
                      className="px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-xl"
                    >
                      Next →
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Register Vehicle'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          VEHICLE DETAILS & INSTANT DOCUMENT UPLOAD MODAL
          ============================================================ */}
      {viewVehicle && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {viewVehicle.photoUrl ? (
                  <img
                    src={viewVehicle.photoUrl}
                    alt={viewVehicle.registrationNumber}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <Truck className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                      {viewVehicle.registrationNumber}
                    </h3>
                    <select
                      id="vehicles-view-vehicle-status"
                      name="view-vehicle-status"
                      value={viewVehicle.status}
                      onChange={(e) => handleQuickStatusChange(viewVehicle, e.target.value as VehicleStatus)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer focus:outline-none ${STATUS_STYLE[viewVehicle.status]}`}
                    >
                      {VEHICLE_STATUSES.map((st) => (
                        <option key={st} value={st} className="bg-white text-slate-800">{st}</option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {viewVehicle.vehicleName} {viewVehicle.make ? `· ${viewVehicle.make}` : ''} · {viewVehicle.vehicleType} ({viewVehicle.fuelType})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => exportVehiclePdf(viewVehicle, settings)}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  onClick={() => {
                    const v = viewVehicle;
                    setViewVehicle(null);
                    openEditModal(v, 'basic');
                  }}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => setViewVehicle(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Compliance Expiry Timeline Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  { title: 'Insurance', date: viewVehicle.insuranceExpiry },
                  { title: 'PUC / Pollution', date: viewVehicle.pucExpiry },
                  { title: 'Permit', date: viewVehicle.permitExpiry },
                  { title: 'Fitness Cert.', date: viewVehicle.fitnessExpiry }
                ].map((item) => {
                  const meta = getExpiryMeta(item.date);
                  const badgeTone =
                    meta.state === 'Expired'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : meta.state === 'Expiring Soon'
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : meta.state === 'Valid'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500';
                  return (
                    <div key={item.title} className={`p-3 rounded-xl border ${badgeTone}`}>
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 block">{item.title}</span>
                      <p className="text-xs font-extrabold mt-1">{meta.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Specifications & Driver Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2 text-xs">
                  <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider mb-2">Vehicle Information</h4>
                  <div className="grid grid-cols-2 gap-y-1.5">
                    <span className="text-slate-500">Load Capacity</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.loadCapacity || '—'}</span>
                    <span className="text-slate-500">Year / Color</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.year || '—'} / {viewVehicle.color || '—'}</span>
                    <span className="text-slate-500">RC Number</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.rcNumber || '—'}</span>
                    <span className="text-slate-500">Chassis No.</span>
                    <span className="font-semibold text-slate-800 text-right truncate">{viewVehicle.chassisNumber || '—'}</span>
                    <span className="text-slate-500">Engine No.</span>
                    <span className="font-semibold text-slate-800 text-right truncate">{viewVehicle.engineNumber || '—'}</span>
                    <span className="text-slate-500">Insurance Provider</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.insuranceProvider || '—'}</span>
                    <span className="text-slate-500">Policy Number</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.insurancePolicyNumber || '—'}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-2 text-xs">
                  <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider mb-2">Driver &amp; Maintenance</h4>
                  <div className="grid grid-cols-2 gap-y-1.5">
                    <span className="text-slate-500">Assigned Driver</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.driverName || 'Unassigned'}</span>
                    <span className="text-slate-500">Driver Mobile</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.driverPhone || '—'}</span>
                    <span className="text-slate-500">Current Location</span>
                    <span className="font-semibold text-slate-800 text-right">{viewVehicle.currentLocation || '—'}</span>
                    <span className="text-slate-500">Odometer</span>
                    <span className="font-bold text-slate-900 text-right tabular-nums">
                      {(viewVehicle.odometerKm || 0).toLocaleString('en-IN')} km
                    </span>
                    <span className="text-slate-500">Purchase Date</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {viewVehicle.purchaseDate ? formatDate(viewVehicle.purchaseDate) : '—'}
                    </span>
                    <span className="text-slate-500">Last Service</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {viewVehicle.lastServiceDate ? formatDate(viewVehicle.lastServiceDate) : '—'}
                    </span>
                    <span className="text-slate-500">Next Service Due</span>
                    <span className="font-semibold text-indigo-600 text-right flex items-center justify-end gap-1">
                      <Calendar className="w-3 h-3" />
                      {viewVehicle.nextServiceDate ? formatDate(viewVehicle.nextServiceDate) : '—'}
                    </span>
                  </div>
                  {viewVehicle.notes && (
                    <div className="pt-2 mt-2 border-t border-slate-200/70 text-[11px] text-slate-600">
                      <strong className="text-slate-700">Notes:</strong> {viewVehicle.notes}
                    </div>
                  )}
                </div>
              </div>

              {/* Instant Document Uploading System */}
              <div className="rounded-xl border border-slate-200/80 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                    Vehicle Documents ({viewVehicle.documents?.length || 0})
                  </h4>
                  <span className="text-[11px] text-slate-500">Upload RC, Insurance, PUC, Permit, License, or Service Bills instantly</span>
                </div>

                {/* Quick Upload Bar */}
                {canEdit && (
                <div className="p-3.5 bg-white border-b border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                  <div>
                    <label htmlFor="vehicles-category" className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category</label>
                    <select
                      id="vehicles-category"
                      name="category"
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value as VehicleDocCategory)}
                      className="input-light"
                    >
                      {DOC_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vehicles-title-optional" className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Title (Optional)</label>
                    <input
                      id="vehicles-title-optional"
                      name="title-optional"
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="e.g. RC Smart Card"
                      className="input-light"
                    />
                  </div>
                  <div>
                    <label htmlFor="vehicles-expiry-optional" className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Expiry (Optional)</label>
                    <input
                      id="vehicles-expiry-optional"
                      name="expiry-optional"
                      type="date"
                      value={docExpiry}
                      onChange={(e) => setDocExpiry(e.target.value)}
                      className="input-light"
                    />
                  </div>
                  <div>
                    <input
                      id="vehicles-file-42"
                      name="file-42"
                      ref={quickDocInputRef}
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => handleQuickUploadToVehicle(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => quickDocInputRef.current?.click()}
                      className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingFile ? 'Uploading...' : 'Upload File'}
                    </button>
                  </div>
                </div>
                )}

                {/* Document List */}
                {(viewVehicle.documents || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No documents uploaded yet. Choose a category above and click <strong>Upload File</strong>.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {(viewVehicle.documents || []).map((doc) => (
                      <div key={doc.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                            {doc.fileType.startsWith('image/') ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{doc.title}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              <span className="font-semibold text-indigo-600">{doc.category}</span> · {doc.fileName} · {formatFileSize(doc.fileSize)}
                              {doc.expiryDate ? ` · Expires ${formatDate(doc.expiryDate)}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDocument(doc)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDocFromView(doc.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          BUILT-IN DOCUMENT PREVIEW MODAL (Images & PDFs)
          ============================================================ */}
      {previewDoc && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px] z-[60] flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-900 truncate">{previewDoc.title}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {previewDoc.category} · {previewDoc.fileName} · {formatFileSize(previewDoc.fileSize)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadDocument(previewDoc)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[340px]">
              {previewDoc.fileType.startsWith('image/') ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[70vh] rounded-xl shadow-md bg-white object-contain"
                />
              ) : previewDoc.fileType === 'application/pdf' ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.title}
                  className="w-full h-[70vh] rounded-xl border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center p-8 bg-white rounded-xl border border-slate-200">
                  <FileText className="w-10 h-10 text-indigo-500 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-800">{previewDoc.fileName}</p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">Direct preview isn&apos;t supported for this file type.</p>
                  <button
                    type="button"
                    onClick={() => downloadDocument(previewDoc)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Download to Open
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
