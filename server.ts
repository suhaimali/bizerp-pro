import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { fileURLToPath } from 'url';
import path from 'path';
import {
  DEFAULT_ROLES,
  PERMISSION_MODULES,
  getDefaultPermissionsForRole,
  hasAnyPermission,
  hasPermission,
  normalizePermissionList,
  resolveEffectivePermissions
} from './src/utils/rbac.ts';

dotenv.config({ quiet: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bizerp_pro_jwt_secret_key_2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'bizerp_pro_refresh_secret_key_2026';

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '25mb' }));

// Rate Limiting with validation options bypassed for proxy compatibility
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false, forwardedHeader: false },
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  validate: { xForwardedForHeader: false, forwardedHeader: false },
  message: { error: 'Too many login attempts, please try again later.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// ----------------------------------------------------
// Mongoose Models & Schemas
// ----------------------------------------------------

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'Sales Staff' },
  permissions: [{ type: String }],
  useCustomPermissions: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  refreshToken: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  color: { type: String, default: 'indigo' },
  level: { type: Number, default: 30 },
  isSystem: { type: Boolean, default: false },
  permissions: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
const Role = mongoose.models.Role || mongoose.model('Role', roleSchema);

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String },
  action: { type: String, enum: ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'], required: true },
  collectionName: { type: String, required: true },
  recordId: { type: String },
  details: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  timestamp: { type: Date, default: Date.now }
});

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  alternatePhone: { type: String },
  email: { type: String },
  address: { type: String },
  city: { type: String },
  state: { type: String, default: 'Maharashtra' },
  pinCode: { type: String },
  gstin: { type: String },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  customerType: { type: String, enum: ['Retail', 'Wholesale', 'Distributor'], default: 'Retail' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  state: { type: String, default: 'Maharashtra' },
  gstin: { type: String },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String }
});

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String }
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  barcode: { type: String },
  category: { type: String, required: true },
  brand: { type: String },
  description: { type: String },
  purchasePrice: { type: Number, required: true, default: 0 },
  sellingPrice: { type: Number, required: true, default: 0 },
  wholesalePrice: { type: Number, required: true, default: 0 },
  unit: { type: String, default: 'Pcs' },
  openingStock: { type: Number, default: 0 },
  currentStock: { type: Number, default: 0 },
  minimumStock: { type: Number, default: 5 },
  gstRate: { type: Number, default: 18 },
  hsnCode: { type: String },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  createdAt: { type: Date, default: Date.now }
});

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  description: { type: String },
  price: { type: Number, required: true, default: 0 },
  gstRate: { type: Number, default: 18 },
  category: { type: String, default: 'General' },
  createdAt: { type: Date, default: Date.now }
});

const saleItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
  itemType: { type: String, enum: ['Product', 'Service'], default: 'Product' },
  itemName: { type: String, required: true },
  hsnCode: { type: String },
  quantity: { type: Number, required: true, default: 1 },
  unit: { type: String, default: 'Pcs' },
  price: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 18 },
  taxableAmount: { type: Number, default: 0 },
  cgst: { type: Number, default: 0 },
  sgst: { type: Number, default: 0 },
  igst: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true }
});

const saleSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  invoiceDate: { type: Date, default: Date.now },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerName: { type: String, required: true },
  customerGstin: { type: String },
  items: [saleItemSchema],
  subtotal: { type: Number, required: true },
  totalDiscount: { type: Number, default: 0 },
  totalTax: { type: Number, required: true, default: 0 },
  cgstTotal: { type: Number, default: 0 },
  sgstTotal: { type: Number, default: 0 },
  igstTotal: { type: Number, default: 0 },
  gstEnabled: { type: Boolean, default: true },
  grandTotal: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  balanceDue: { type: Number, default: 0 },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Card', 'Cheque', 'Credit'], default: 'Cash' },
  paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], default: 'Paid' },
  notes: { type: String },
  createdBy: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const purchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  itemName: { type: String, required: true },
  hsnCode: { type: String },
  quantity: { type: Number, required: true },
  purchaseRate: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 18 },
  taxableAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true }
});

const purchaseSchema = new mongoose.Schema({
  purchaseInvoiceNumber: { type: String, required: true, unique: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  supplierName: { type: String, required: true },
  supplierBillNumber: { type: String },
  purchaseDate: { type: Date, default: Date.now },
  items: [purchaseItemSchema],
  subtotal: { type: Number, required: true },
  totalTax: { type: Number, required: true, default: 0 },
  gstEnabled: { type: Boolean, default: true },
  additionalCharges: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  balanceDue: { type: Number, default: 0 },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Credit'], default: 'Cash' },
  paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], default: 'Paid' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const paymentSchema = new mongoose.Schema({
  paymentNumber: { type: String, required: true, unique: true },
  type: { type: String, enum: ['CustomerCollection', 'SupplierPayment'], required: true },
  partyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  partyName: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Google Pay', 'PhonePe', 'Card', 'Cheque', 'Other'], default: 'Cash' },
  referenceNumber: { type: String },
  paymentDate: { type: Date, default: Date.now },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const expenseSchema = new mongoose.Schema({
  expenseNumber: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  paymentAccount: { type: String, default: 'Cash in Hand' },
  paymentMethod: { type: String, default: 'Cash' },
  referenceNumber: { type: String },
  status: { type: String, enum: ['Paid', 'Pending', 'Approved'], default: 'Paid' },
  createdAt: { type: Date, default: Date.now }
});

const incomeSchema = new mongoose.Schema({
  incomeNumber: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  paymentAccount: { type: String, default: 'Cash in Hand' },
  paymentMethod: { type: String, default: 'Bank Transfer' },
  referenceNumber: { type: String },
  status: { type: String, enum: ['Received', 'Pending'], default: 'Received' },
  createdAt: { type: Date, default: Date.now }
});

const accountSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  accountType: { type: String, enum: ['Cash', 'Bank', 'UPI', 'Online'], required: true },
  accountNumber: { type: String },
  bankName: { type: String },
  ifscCode: { type: String },
  balance: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const cashTransactionSchema = new mongoose.Schema({
  transactionNumber: { type: String, required: true, unique: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
  accountName: { type: String, required: true },
  type: { type: String, enum: ['CashIn', 'CashOut', 'Transfer'], required: true },
  amount: { type: Number, required: true },
  referenceId: { type: String },
  description: { type: String },
  date: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
});

const generalLedgerSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  voucherNumber: { type: String, required: true },
  voucherType: { type: String, enum: ['Sale', 'Purchase', 'Payment', 'Receipt', 'Expense', 'Income', 'Journal'], required: true },
  accountHead: { type: String, required: true },
  debit: { type: Number, default: 0 },
  credit: { type: Number, default: 0 },
  narration: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const stockMovementSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  type: { type: String, enum: ['Opening', 'Purchase', 'Sale', 'SalesReturn', 'PurchaseReturn', 'Adjustment'], required: true },
  quantity: { type: Number, required: true },
  referenceNumber: { type: String },
  notes: { type: String },
  date: { type: Date, default: Date.now }
});

const employeeSchema = new mongoose.Schema({
  employeeCode: { type: String },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  department: { type: String, default: 'Operations' },
  designation: { type: String, required: true },
  salary: { type: Number, required: true },
  joiningDate: { type: Date, default: Date.now },
  shiftId: { type: String },
  shiftName: { type: String },
  workMode: { type: String, enum: ['On-Site', 'Remote', 'Hybrid', 'Field'], default: 'On-Site' },
  weeklyOffDays: { type: [Number], default: [0] },
  overtimeHourlyRate: { type: Number },
  leaveQuota: {
    casual: { type: Number, default: 12 },
    sick: { type: Number, default: 8 },
    earned: { type: Number, default: 15 }
  },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
});

const salarySchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  employeeName: { type: String, required: true },
  month: { type: String, required: true },
  basicSalary: { type: Number, required: true },
  allowances: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  netPayable: { type: Number, required: true },
  status: { type: String, enum: ['Paid', 'Pending'], default: 'Pending' },
  paymentDate: { type: Date },
  workingDays: { type: Number },
  presentDays: { type: Number },
  paidLeaveDays: { type: Number },
  halfDays: { type: Number },
  lateDays: { type: Number },
  lopDays: { type: Number },
  lopDeduction: { type: Number },
  overtimeHours: { type: Number },
  overtimePay: { type: Number },
  attendanceSynced: { type: Boolean, default: false },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const gstFilingSchema = new mongoose.Schema({
  returnType: { type: String, enum: ['GSTR-1', 'GSTR-3B', 'GSTR-9'], default: 'GSTR-3B' },
  period: { type: String, required: true },
  taxableValue: { type: Number, default: 0 },
  outputTax: { type: Number, default: 0 },
  inputTaxCredit: { type: Number, default: 0 },
  netPayable: { type: Number, default: 0 },
  status: { type: String, enum: ['Pending', 'Filed', 'Paid'], default: 'Pending' },
  arnNumber: { type: String },
  filedDate: { type: Date },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const DEFAULT_SETTINGS = {
  businessName: 'My Enterprise India Pvt Ltd',
  tagline: 'Wholesale & Retail ERP Solution',
  phone: '+91 98765 43210',
  email: 'support@bizerppro.in',
  address: '104, Commercial Plaza, MG Road, Mumbai',
  state: 'Maharashtra',
  pinCode: '400001',
  gstin: '27AABCU9603R1ZN',
  gstEnabled: true,
  invoicePrefix: 'INV-2026-',
  currencySymbol: '₹',
  financialYear: '2026-2027',
  invoiceFooter: 'Thank you for your business! Goods once sold will not be taken back.'
};

const settingsSchema = new mongoose.Schema({
  businessName: { type: String, default: DEFAULT_SETTINGS.businessName },
  tagline: { type: String, default: DEFAULT_SETTINGS.tagline },
  phone: { type: String, default: DEFAULT_SETTINGS.phone },
  email: { type: String, default: DEFAULT_SETTINGS.email },
  address: { type: String, default: DEFAULT_SETTINGS.address },
  state: { type: String, default: DEFAULT_SETTINGS.state },
  pinCode: { type: String, default: DEFAULT_SETTINGS.pinCode },
  gstin: { type: String, default: DEFAULT_SETTINGS.gstin },
  gstEnabled: { type: Boolean, default: DEFAULT_SETTINGS.gstEnabled },
  invoicePrefix: { type: String, default: DEFAULT_SETTINGS.invoicePrefix },
  currencySymbol: { type: String, default: DEFAULT_SETTINGS.currencySymbol },
  financialYear: { type: String, default: DEFAULT_SETTINGS.financialYear },
  invoiceFooter: { type: String, default: DEFAULT_SETTINGS.invoiceFooter }
});

const vehicleDocumentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'Other' },
    fileName: { type: String, required: true },
    fileType: { type: String, default: 'application/octet-stream' },
    fileSize: { type: Number, default: 0 },
    dataUrl: { type: String, required: true },
    expiryDate: { type: String },
    notes: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema({
  registrationNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  vehicleName: { type: String, required: true, trim: true },
  make: { type: String, trim: true },
  vehicleType: {
    type: String,
    enum: ['Truck', 'Mini Truck / Tempo', 'Delivery Van', 'Pickup', 'Car', 'Two-Wheeler', 'Heavy Trailer'],
    default: 'Delivery Van'
  },
  fuelType: {
    type: String,
    enum: ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'],
    default: 'Diesel'
  },
  year: { type: Number },
  color: { type: String },
  loadCapacity: { type: String },
  status: {
    type: String,
    enum: ['Active', 'On Trip', 'Under Maintenance', 'Idle', 'Inactive'],
    default: 'Active'
  },
  driverName: { type: String },
  driverPhone: { type: String },
  currentLocation: { type: String },
  odometerKm: { type: Number, default: 0 },
  rcNumber: { type: String },
  chassisNumber: { type: String },
  engineNumber: { type: String },
  insuranceProvider: { type: String },
  insurancePolicyNumber: { type: String },
  insuranceExpiry: { type: String },
  pucExpiry: { type: String },
  permitExpiry: { type: String },
  fitnessExpiry: { type: String },
  lastServiceDate: { type: String },
  nextServiceDate: { type: String },
  nextServiceOdometerKm: { type: Number },
  purchaseDate: { type: String },
  photoUrl: { type: String },
  documents: [vehicleDocumentSchema],
  notes: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const vehicleServiceSchema = new mongoose.Schema({
  vehicleId: { type: String, required: true, index: true },
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleName: { type: String, required: true, trim: true },
  serviceType: {
    type: String,
    enum: [
      'Periodic Service',
      'Engine & Mechanical',
      'Tyre & Alignment',
      'Brake & Clutch',
      'AC & Electrical',
      'Bodywork & Accident',
      'Inspection & Fitness'
    ],
    default: 'Periodic Service'
  },
  serviceDate: { type: String, required: true },
  odometerKm: { type: Number, default: 0 },
  nextServiceDate: { type: String },
  nextServiceOdometerKm: { type: Number },
  workshopName: { type: String },
  partsReplaced: { type: String },
  cost: { type: Number, default: 0 },
  billNumber: { type: String },
  status: { type: String, enum: ['Completed', 'In Progress', 'Scheduled'], default: 'Completed' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const vehicleTripSchema = new mongoose.Schema({
  tripNumber: { type: String, required: true, unique: true, trim: true },
  vehicleId: { type: String, required: true, index: true },
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleName: { type: String, required: true, trim: true },
  driverName: { type: String, required: true, trim: true },
  driverPhone: { type: String },
  origin: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  departureDate: { type: String, required: true },
  returnDate: { type: String },
  startOdometerKm: { type: Number, default: 0 },
  endOdometerKm: { type: Number },
  distanceKm: { type: Number, default: 0 },
  cargoDescription: { type: String },
  invoiceRef: { type: String },
  freightRevenue: { type: Number, default: 0 },
  tripExpense: { type: Number, default: 0 },
  status: { type: String, enum: ['Scheduled', 'In Transit', 'Completed', 'Cancelled'], default: 'In Transit' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const vehicleFuelSchema = new mongoose.Schema({
  vehicleId: { type: String, required: true, index: true },
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleName: { type: String, required: true, trim: true },
  date: { type: String, required: true },
  stationName: { type: String },
  fuelType: { type: String, enum: ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'], default: 'Diesel' },
  litres: { type: Number, required: true },
  ratePerLitre: { type: Number, required: true },
  totalCost: { type: Number, required: true },
  odometerKm: { type: Number, required: true },
  previousOdometerKm: { type: Number },
  mileageKmpl: { type: Number },
  fullTank: { type: Boolean, default: true },
  paymentRef: { type: String },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const workShiftSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  startTime: { type: String, required: true, default: '09:30' },
  endTime: { type: String, required: true, default: '18:30' },
  graceMinutes: { type: Number, default: 15 },
  halfDayHours: { type: Number, default: 4.5 },
  fullDayHours: { type: Number, default: 8 },
  breakMinutes: { type: Number, default: 60 },
  overtimeAfterHours: { type: Number, default: 9 },
  overtimeMultiplier: { type: Number, default: 1.5 },
  weeklyOffDays: { type: [Number], default: [0] },
  color: { type: String, enum: ['indigo', 'emerald', 'amber', 'sky', 'violet', 'rose'], default: 'indigo' },
  isDefault: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

const attendanceBreakSchema = new mongoose.Schema(
  {
    start: { type: String, required: true },
    end: { type: String },
    durationMinutes: { type: Number },
    reason: { type: String }
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, index: true },
  employeeName: { type: String, required: true },
  employeeCode: { type: String },
  department: { type: String },
  date: { type: String, required: true, index: true }, // YYYY-MM-DD
  shiftId: { type: String },
  shiftName: { type: String },
  status: {
    type: String,
    enum: ['Present', 'Late', 'Half Day', 'WFH', 'On Duty', 'On Leave', 'Absent', 'Holiday', 'Week Off'],
    default: 'Present'
  },
  checkIn: { type: String },
  checkOut: { type: String },
  breaks: [attendanceBreakSchema],
  totalBreakMinutes: { type: Number, default: 0 },
  workHours: { type: Number, default: 0 },
  lateMinutes: { type: Number, default: 0 },
  earlyLeaveMinutes: { type: Number, default: 0 },
  overtimeHours: { type: Number, default: 0 },
  overtimeApproved: { type: Boolean, default: false },
  workMode: { type: String, enum: ['On-Site', 'Remote', 'Field'], default: 'On-Site' },
  checkInMethod: {
    type: String,
    enum: ['Manual', 'Live Clock', 'Biometric', 'QR / Kiosk', 'Bulk Import', 'Geofence'],
    default: 'Manual'
  },
  location: { type: String },
  geoCoords: {
    lat: { type: Number },
    lng: { type: Number },
    accuracy: { type: Number }
  },
  notes: { type: String },
  regularized: { type: Boolean, default: false },
  regularizationReason: { type: String },
  markedBy: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

const leaveRequestSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, index: true },
  employeeName: { type: String, required: true },
  department: { type: String },
  leaveType: {
    type: String,
    enum: ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Unpaid / LOP', 'Comp Off', 'Maternity / Paternity'],
    default: 'Casual Leave'
  },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  days: { type: Number, required: true },
  isHalfDay: { type: Boolean, default: false },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending' },
  appliedOn: { type: Date, default: Date.now },
  reviewedBy: { type: String },
  reviewedAt: { type: Date },
  reviewerNote: { type: String }
});

const attendanceRegularizationSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, index: true },
  employeeName: { type: String, required: true },
  department: { type: String },
  date: { type: String, required: true },
  requestType: {
    type: String,
    enum: ['Missed Punch', 'Late Arrival Waiver', 'Work From Home', 'On-Duty / Field Visit', 'Shift Correction'],
    default: 'Missed Punch'
  },
  requestedStatus: {
    type: String,
    enum: ['Present', 'Late', 'Half Day', 'WFH', 'On Duty', 'On Leave', 'Absent', 'Holiday', 'Week Off'],
    default: 'Present'
  },
  requestedCheckIn: { type: String },
  requestedCheckOut: { type: String },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  reviewedBy: { type: String },
  reviewedAt: { type: Date },
  reviewerNote: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const holidaySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  date: { type: String, required: true, unique: true },
  type: { type: String, enum: ['National', 'Regional', 'Company', 'Optional'], default: 'National' },
  description: { type: String },
  isPaid: { type: Boolean, default: true }
});

const DEFAULT_ATTENDANCE_POLICY_SERVER = {
  standardWorkingDaysPerMonth: 26,
  lateGraceMinutes: 15,
  lateMarksPerHalfDay: 3,
  enableLatePenalty: true,
  autoMarkAbsentAfterHour: '12:00',
  overtimeEnabled: true,
  overtimeMultiplier: 1.5,
  halfDayThresholdHours: 4.5,
  fullDayThresholdHours: 8,
  requireGeoLocation: false,
  allowWfh: true,
  defaultWeeklyOffDays: [0],
  defaultLeaveQuotas: {
    casual: 12,
    sick: 8,
    earned: 15
  }
};

const attendancePolicySchema = new mongoose.Schema({
  standardWorkingDaysPerMonth: { type: Number, default: 26 },
  lateGraceMinutes: { type: Number, default: 15 },
  lateMarksPerHalfDay: { type: Number, default: 3 },
  enableLatePenalty: { type: Boolean, default: true },
  autoMarkAbsentAfterHour: { type: String, default: '12:00' },
  overtimeEnabled: { type: Boolean, default: true },
  overtimeMultiplier: { type: Number, default: 1.5 },
  halfDayThresholdHours: { type: Number, default: 4.5 },
  fullDayThresholdHours: { type: Number, default: 8 },
  requireGeoLocation: { type: Boolean, default: false },
  allowWfh: { type: Boolean, default: true },
  defaultWeeklyOffDays: { type: [Number], default: [0] },
  defaultLeaveQuotas: {
    casual: { type: Number, default: 12 },
    sick: { type: Number, default: 8 },
    earned: { type: Number, default: 15 }
  }
});

// Compile Models
const User = mongoose.model('User', userSchema);
const AuditLog = mongoose.model('AuditLog', auditLogSchema);
const Customer = mongoose.model('Customer', customerSchema);
const Supplier = mongoose.model('Supplier', supplierSchema);
const Category = mongoose.model('Category', categorySchema);
const Brand = mongoose.model('Brand', brandSchema);
const Product = mongoose.model('Product', productSchema);
const Service = mongoose.model('Service', serviceSchema);
const Sale = mongoose.model('Sale', saleSchema);
const Purchase = mongoose.model('Purchase', purchaseSchema);
const Payment = mongoose.model('Payment', paymentSchema);
const Expense = mongoose.model('Expense', expenseSchema);
const Income = mongoose.model('Income', incomeSchema);
const Account = mongoose.model('Account', accountSchema);
const CashTransaction = mongoose.model('CashTransaction', cashTransactionSchema);
const GeneralLedger = mongoose.model('GeneralLedger', generalLedgerSchema);
const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
const Employee = mongoose.model('Employee', employeeSchema);
const Salary = mongoose.model('Salary', salarySchema);
const GstFiling = mongoose.model('GstFiling', gstFilingSchema);
const Settings = mongoose.model('Settings', settingsSchema);
const Vehicle = mongoose.model('Vehicle', vehicleSchema);
const VehicleService = mongoose.model('VehicleService', vehicleServiceSchema);
const VehicleTrip = mongoose.model('VehicleTrip', vehicleTripSchema);
const VehicleFuel = mongoose.model('VehicleFuel', vehicleFuelSchema);
const WorkShift = mongoose.model('WorkShift', workShiftSchema);
const Attendance = mongoose.model('Attendance', attendanceSchema);
const LeaveRequest = mongoose.model('LeaveRequest', leaveRequestSchema);
const AttendanceRegularization = mongoose.model('AttendanceRegularization', attendanceRegularizationSchema);
const Holiday = mongoose.model('Holiday', holidaySchema);
const AttendancePolicy = mongoose.model('AttendancePolicy', attendancePolicySchema);

// ----------------------------------------------------
// Helpers: Attendance Calculations
// ----------------------------------------------------
function toLocalIsoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalHHMM(d: Date = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function shiftIsoDate(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  return toLocalIsoDate(new Date(y, (m || 1) - 1, (d || 1) + deltaDays));
}

function getIsoDayOfWeek(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

function enumerateIsoDates(startDate: string, endDate: string): string[] {
  const out: string[] = [];
  if (!startDate || !endDate) return out;
  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard < 120) {
    out.push(cur);
    cur = shiftIsoDate(cur, 1);
    guard++;
  }
  return out;
}

function parseTimeMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return null;
  const [h, m] = String(hhmm).trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function calcServerBreaksMinutes(breaks?: any[], fallback?: number): number {
  if (Array.isArray(breaks) && breaks.length > 0) {
    return breaks.reduce((sum, b) => {
      if (typeof b.durationMinutes === 'number' && b.durationMinutes >= 0) return sum + b.durationMinutes;
      const s = parseTimeMinutes(b.start);
      const e = parseTimeMinutes(b.end);
      if (s !== null && e !== null) {
        let diff = e - s;
        if (diff < 0) diff += 24 * 60;
        return sum + diff;
      }
      return sum;
    }, 0);
  }
  return Math.max(0, Number(fallback || 0));
}

function computeServerAttendanceMetrics(input: {
  checkIn?: string;
  checkOut?: string;
  breaks?: any[];
  totalBreakMinutes?: number;
  shift?: any;
  policy?: any;
  explicitStatus?: string;
}) {
  const shiftStart = parseTimeMinutes(input.shift?.startTime || '09:30') ?? 570;
  const shiftEnd = parseTimeMinutes(input.shift?.endTime || '18:30') ?? 1110;
  const grace = input.shift?.graceMinutes ?? input.policy?.lateGraceMinutes ?? 15;
  const halfDayHours = input.shift?.halfDayHours ?? input.policy?.halfDayThresholdHours ?? 4.5;
  const otAfterHours = input.shift?.overtimeAfterHours ?? 9;
  const otEnabled = input.policy?.overtimeEnabled ?? true;

  const inMins = parseTimeMinutes(input.checkIn);
  const outMins = parseTimeMinutes(input.checkOut);
  const totalBreakMinutes = calcServerBreaksMinutes(input.breaks, input.totalBreakMinutes);

  let lateMinutes = 0;
  if (inMins !== null) {
    const diff = inMins - shiftStart;
    if (diff > grace) lateMinutes = diff;
  }

  let earlyLeaveMinutes = 0;
  if (outMins !== null && shiftEnd > shiftStart && outMins < shiftEnd - 5) {
    earlyLeaveMinutes = shiftEnd - outMins;
  }

  let workHours = 0;
  if (inMins !== null && outMins !== null) {
    let gross = outMins - inMins;
    if (gross < 0) gross += 24 * 60;
    workHours = Math.round((Math.max(0, gross - totalBreakMinutes) / 60) * 100) / 100;
  }

  let overtimeHours = 0;
  if (otEnabled && workHours > otAfterHours) {
    overtimeHours = Math.round((workHours - otAfterHours) * 100) / 100;
  }

  let suggestedStatus = input.explicitStatus || 'Present';
  if (!input.explicitStatus) {
    if (inMins !== null && outMins !== null && workHours > 0 && workHours < halfDayHours) {
      suggestedStatus = 'Half Day';
    } else if (lateMinutes > 0) {
      suggestedStatus = 'Late';
    } else if (inMins !== null) {
      suggestedStatus = 'Present';
    } else {
      suggestedStatus = 'Absent';
    }
  }

  return { totalBreakMinutes, workHours, lateMinutes, earlyLeaveMinutes, overtimeHours, suggestedStatus };
}

// ----------------------------------------------------
// Helpers: Unique Number Generator & Accounting Service
// ----------------------------------------------------
async function generateSequenceNumber(Model: any, field: string, prefix: string): Promise<string> {
  const latest = await Model.findOne({ [field]: new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d+$`) })
    .sort({ [field]: -1 })
    .lean();
  let nextNum = 1;
  if (latest && latest[field]) {
    const suffix = String(latest[field]).slice(prefix.length);
    const parsed = parseInt(suffix, 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  let candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
  while (await Model.exists({ [field]: candidate })) {
    nextNum += 1;
    candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
  }
  return candidate;
}

function randomCode(prefix: string): string {
  return `${prefix}-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
}

async function resolveAccountForMethod(paymentMethod: string) {
  if (paymentMethod === 'Cash') {
    return (await Account.findOne({ name: 'Cash in Hand' })) || (await Account.findOne({ accountType: 'Cash' }));
  }
  if (paymentMethod === 'UPI' || paymentMethod === 'Google Pay' || paymentMethod === 'PhonePe') {
    return (
      (await Account.findOne({ accountType: 'UPI' })) ||
      (await Account.findOne({ accountType: 'Bank' })) ||
      (await Account.findOne())
    );
  }
  return (await Account.findOne({ accountType: 'Bank' })) || (await Account.findOne());
}

class AccountingService {
  static async recordTransaction(
    voucherNumber: string,
    voucherType: any,
    entries: Array<{ accountHead: string; debit: number; credit: number }>,
    narration: string
  ) {
    for (const entry of entries) {
      await GeneralLedger.create({
        voucherNumber,
        voucherType,
        accountHead: entry.accountHead,
        debit: entry.debit,
        credit: entry.credit,
        narration
      });
    }
  }

  static async recordCashTransaction(
    accountId: string,
    accountName: string,
    type: 'CashIn' | 'CashOut' | 'Transfer',
    amount: number,
    referenceId: string,
    description: string
  ) {
    const txnNo = randomCode('TXN');
    const created = await CashTransaction.create({
      transactionNumber: txnNo,
      accountId,
      accountName,
      type,
      amount,
      referenceId,
      description
    });
    const delta = type === 'CashIn' ? amount : -amount;
    await Account.findByIdAndUpdate(accountId, { $inc: { balance: delta } });
    return created;
  }
}

// ----------------------------------------------------
// Audit Logging Helper
// ----------------------------------------------------
async function logAudit(
  req: Request,
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT',
  collectionName: string,
  recordId?: string,
  details?: any
) {
  try {
    const user = (req as any).user;
    const xForwarded = req.headers['x-forwarded-for'];
    const ip = Array.isArray(xForwarded) ? xForwarded[0] : (xForwarded || req.ip || '127.0.0.1');

    await AuditLog.create({
      userId: user?.userId || null,
      userName: user?.name || 'System / Guest',
      action,
      collectionName,
      recordId: recordId || '',
      details: details || {},
      ipAddress: ip
    });
  } catch (err) {
    console.error('AuditLog error:', err);
  }
}

// ----------------------------------------------------
// Authentication & Role-Based Access Control (RBAC)
// ----------------------------------------------------
async function ensureDefaultRoles() {
  const existing = await Role.find().lean();
  const byName = new Map(existing.map((r: any) => [String(r.name), r]));
  for (const r of DEFAULT_ROLES) {
    if (!byName.has(r.name)) {
      await Role.create({
        name: r.name,
        description: r.description,
        color: r.color,
        level: r.level,
        isSystem: true,
        permissions: r.permissions
      });
    }
  }
}

async function resolveUserAuthContext(userDoc: any) {
  const roles = await Role.find().lean();
  const catalog = roles.length > 0 ? (roles as any[]) : DEFAULT_ROLES;
  const permissions = resolveEffectivePermissions(userDoc, catalog);
  return {
    id: userDoc._id.toString(),
    userId: userDoc._id.toString(),
    email: userDoc.email,
    name: userDoc.name,
    role: userDoc.role,
    useCustomPermissions: Boolean(userDoc.useCustomPermissions),
    permissions
  };
}

function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required', code: 'AUTH_REQUIRED' });

  jwt.verify(token, JWT_SECRET, async (err: any, decoded: any) => {
    if (err || !decoded?.userId) {
      return res.status(401).json({ error: 'Invalid or expired access token', code: 'TOKEN_EXPIRED' });
    }
    try {
      const userDoc: any = await User.findById(decoded.userId).select('-password -refreshToken').lean();
      if (!userDoc || userDoc.isActive === false) {
        return res.status(401).json({ error: 'Account is inactive or no longer exists', code: 'ACCOUNT_INACTIVE' });
      }
      (req as any).user = await resolveUserAuthContext(userDoc);
      next();
    } catch (lookupErr: any) {
      return res.status(500).json({ error: lookupErr?.message || 'Authentication check failed' });
    }
  });
}

type RbacAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'manage';

function requirePermission(moduleId: string, action: RbacAction = 'view') {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = (req as any).user;
    if (!u) return res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
    if (hasPermission(u, moduleId, action)) return next();
    const modMeta = PERMISSION_MODULES.find((m) => m.id === moduleId);
    return res.status(403).json({
      error: `Access denied: '${u.role}' role does not have ${action} permission for ${modMeta?.label || moduleId}`,
      code: 'FORBIDDEN',
      requiredPermission: `${moduleId}:${action}`
    });
  };
}

function requireAnyPermission(checks: Array<[string, RbacAction]>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = (req as any).user;
    if (!u) return res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
    if (hasAnyPermission(u, checks)) return next();
    return res.status(403).json({
      error: `Access denied: '${u.role}' role is not permitted to access this resource`,
      code: 'FORBIDDEN'
    });
  };
}

// ----------------------------------------------------
// Ensure all built-in demo logins and linked employee profiles exist even on existing databases
async function ensureSeededDemoAccounts() {
  const existingUsers = await User.find({}, { email: 1 }).lean();
  const existingEmails = new Set(existingUsers.map((u: any) => String(u.email || '').toLowerCase()));

  const demoSpecs = [
    { name: 'Super Admin', email: 'admin@bizerppro.in', plainPass: 'admin123', role: 'Business Owner', useCustomPermissions: false, permissions: ['ALL'] },
    { name: 'Priya Sharma', email: 'priya@bizerppro.in', plainPass: 'user123', role: 'Accountant', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Accountant') },
    { name: 'Arjun Deshmukh', email: 'arjun@bizerppro.in', plainPass: 'user123', role: 'Manager', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Manager') },
    { name: 'Sneha Kulkarni', email: 'sneha@bizerppro.in', plainPass: 'user123', role: 'Sales Staff', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Sales Staff') },
    { name: 'Vikram Joshi', email: 'vikram@bizerppro.in', plainPass: 'user123', role: 'Inventory Officer', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Inventory Officer') },
    { name: 'Suresh Jadhav', email: 'suresh@bizerppro.in', plainPass: 'user123', role: 'Fleet Coordinator', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Fleet Coordinator') }
  ];

  const missingUsers = demoSpecs.filter((u) => !existingEmails.has(u.email));
  if (missingUsers.length > 0) {
    const adminPass = await bcrypt.hash('admin123', 10);
    const staffPass = await bcrypt.hash('user123', 10);
    await User.create(
      missingUsers.map((u) => ({
        name: u.name,
        email: u.email,
        password: u.plainPass === 'admin123' ? adminPass : staffPass,
        role: u.role,
        useCustomPermissions: u.useCustomPermissions,
        permissions: u.permissions,
        isActive: true
      }))
    );
  }

  const empCount = await Employee.countDocuments();
  if (empCount > 0) {
    const empSpecs = [
      { employeeCode: 'EMP-007', name: 'Vikram Joshi', phone: '9844556677', email: 'vikram@bizerppro.in', department: 'Warehouse', designation: 'Inventory Officer', salary: 27000, workMode: 'On-Site' as const, weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' as const },
      { employeeCode: 'EMP-008', name: 'Suresh Jadhav', phone: '9822114455', email: 'suresh@bizerppro.in', department: 'Logistics', designation: 'Fleet Coordinator', salary: 25500, workMode: 'Field' as const, weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' as const }
    ];
    for (const spec of empSpecs) {
      const exists = await Employee.exists({ $or: [{ email: spec.email }, { employeeCode: spec.employeeCode }] });
      if (!exists) await Employee.create(spec);
    }
  }
}

// Seed Initial Data
// ----------------------------------------------------
async function seedDatabase(forceReset = false) {
  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Role.deleteMany({}),
      Account.deleteMany({}),
      Settings.deleteMany({}),
      Category.deleteMany({}),
      Brand.deleteMany({}),
      Customer.deleteMany({}),
      Supplier.deleteMany({}),
      Product.deleteMany({}),
      Service.deleteMany({}),
      Sale.deleteMany({}),
      Purchase.deleteMany({}),
      Payment.deleteMany({}),
      Expense.deleteMany({}),
      Income.deleteMany({}),
      CashTransaction.deleteMany({}),
      GeneralLedger.deleteMany({}),
      StockMovement.deleteMany({}),
      Employee.deleteMany({}),
      Salary.deleteMany({}),
      GstFiling.deleteMany({}),
      Vehicle.deleteMany({}),
      VehicleService.deleteMany({}),
      VehicleTrip.deleteMany({}),
      VehicleFuel.deleteMany({}),
      WorkShift.deleteMany({}),
      Attendance.deleteMany({}),
      LeaveRequest.deleteMany({}),
      AttendanceRegularization.deleteMany({}),
      Holiday.deleteMany({}),
      AttendancePolicy.deleteMany({}),
      AuditLog.deleteMany({})
    ]);
  }

  await ensureDefaultRoles();

  const userCount = await User.countDocuments();
  if (userCount > 0 && !forceReset) {
    await ensureSeededDemoAccounts();
  }
  if (userCount === 0 || forceReset) {
    const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
    const makeDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 11, 30);

    const adminPass = await bcrypt.hash('admin123', 10);
    const staffPass = await bcrypt.hash('user123', 10);
    await User.create([
      { name: 'Super Admin', email: 'admin@bizerppro.in', password: adminPass, role: 'Business Owner', useCustomPermissions: false, permissions: ['ALL'], isActive: true },
      { name: 'Priya Sharma', email: 'priya@bizerppro.in', password: staffPass, role: 'Accountant', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Accountant'), isActive: true },
      { name: 'Arjun Deshmukh', email: 'arjun@bizerppro.in', password: staffPass, role: 'Manager', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Manager'), isActive: true },
      { name: 'Sneha Kulkarni', email: 'sneha@bizerppro.in', password: staffPass, role: 'Sales Staff', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Sales Staff'), isActive: true },
      { name: 'Vikram Joshi', email: 'vikram@bizerppro.in', password: staffPass, role: 'Inventory Officer', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Inventory Officer'), isActive: true },
      { name: 'Suresh Jadhav', email: 'suresh@bizerppro.in', password: staffPass, role: 'Fleet Coordinator', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Fleet Coordinator'), isActive: true }
    ]);

    const [cashAcc, bankAcc, iciciAcc, upiAcc] = await Account.create([
      { name: 'Cash in Hand', accountType: 'Cash', balance: 84500 },
      { name: 'HDFC Current Account', accountType: 'Bank', accountNumber: '50200012345678', bankName: 'HDFC Bank', ifscCode: 'HDFC0001234', balance: 485200 },
      { name: 'ICICI Business Savings', accountType: 'Bank', accountNumber: '004205009871', bankName: 'ICICI Bank', ifscCode: 'ICIC0000042', balance: 192500 },
      { name: 'UPI / Google Pay', accountType: 'UPI', accountNumber: 'bizerppro@okhdfcbank', balance: 46800 }
    ]);

    await Settings.create({});

    await Category.create([
      { name: 'Electronics', description: 'Computers, Monitors, Peripherals' },
      { name: 'Networking', description: 'Routers, Switches, Cables' },
      { name: 'Office Supplies', description: 'Printers, Toners, Stationery' },
      { name: 'Accessories', description: 'Hubs, Docks, Stands, Bags' },
      { name: 'Power & Backup', description: 'UPS, Surge Protectors, Inverters' }
    ]);

    await Brand.create([
      { name: 'Dell', description: 'Enterprise computing' },
      { name: 'Samsung', description: 'Displays & SSD storage' },
      { name: 'HP', description: 'Printers & business hardware' },
      { name: 'Logitech', description: 'Office peripherals' },
      { name: 'TP-Link', description: 'Networking hardware' },
      { name: 'APC', description: 'Power backup solutions' }
    ]);

    const [cust1, cust2, cust3, cust4, cust5, cust6, cust7, cust8] = await Customer.create([
      { name: 'Rahul Traders', phone: '9876543210', email: 'rahul@traders.in', address: 'Shop 12, Market Yard', city: 'Pune', state: 'Maharashtra', pinCode: '411001', gstin: '27AAAAA0000A1Z5', openingBalance: 0, currentBalance: 14500, customerType: 'Wholesale' },
      { name: 'Mehta Digital Solutions', phone: '9820112233', email: 'billing@mehtadigital.in', address: '205 Tech Park, Andheri East', city: 'Mumbai', state: 'Maharashtra', pinCode: '400069', gstin: '27AABCM1234F1Z8', openingBalance: 0, currentBalance: 0, customerType: 'Distributor' },
      { name: 'Shree Ganesh Enterprises', phone: '9765001122', email: 'accounts@shreeganesh.in', address: 'Plot 8, Satpur MIDC', city: 'Nashik', state: 'Maharashtra', pinCode: '422007', gstin: '27AAECS4455K1Z2', openingBalance: 5000, currentBalance: 22800, customerType: 'Wholesale' },
      { name: 'Kiran Retail Mart', phone: '9890123456', email: 'kiran.mart@gmail.com', address: 'MG Road, Camp', city: 'Bengaluru', state: 'Karnataka', pinCode: '560001', gstin: '29AABCK9911M1Z4', openingBalance: 0, currentBalance: 6400, customerType: 'Retail' },
      { name: 'Patel Tech Distributors', phone: '9825098250', email: 'orders@pateltech.in', address: 'CG Road, Navrangpura', city: 'Ahmedabad', state: 'Gujarat', pinCode: '380009', gstin: '24AAACP7788N1Z6', openingBalance: 0, currentBalance: 0, customerType: 'Distributor' },
      { name: 'Vikas Office Systems', phone: '9811223344', email: 'vikas@officesys.in', address: 'Nehru Place, Block B', city: 'New Delhi', state: 'Delhi', pinCode: '110019', gstin: '07AABCV3322P1Z1', openingBalance: 0, currentBalance: 18900, customerType: 'Wholesale' },
      { name: 'Ananya Studio & Print', phone: '9922334455', email: 'hello@ananyastudio.in', address: 'FC Road, Deccan', city: 'Pune', state: 'Maharashtra', pinCode: '411004', gstin: '', openingBalance: 0, currentBalance: 0, customerType: 'Retail' },
      { name: 'Deccan Logistics Hub', phone: '9849011223', email: 'finance@deccanlogistics.in', address: 'Hitech City, Phase 2', city: 'Hyderabad', state: 'Telangana', pinCode: '500081', gstin: '36AABCD8899Q1Z3', openingBalance: 0, currentBalance: 9200, customerType: 'Distributor' }
    ]);

    const [supp1, supp2, supp3, supp4, supp5, supp6] = await Supplier.create([
      { name: 'Apex Distributors', phone: '9123456789', email: 'sales@apexdist.in', address: 'Plot 44, MIDC Industrial Area', state: 'Maharashtra', gstin: '27BBBBB1111B1Z2', openingBalance: 0, currentBalance: 18500 },
      { name: 'Vertex Tech Imports', phone: '9898765432', email: 'orders@vertextech.in', address: 'Bandra Kurla Complex', state: 'Maharashtra', gstin: '27CCCVT2222C1Z9', openingBalance: 0, currentBalance: 0 },
      { name: 'Global Micro Components', phone: '9845012345', email: 'supply@globalmicro.in', address: 'Electronic City Phase 1', state: 'Karnataka', gstin: '29AABCG5566D1Z7', openingBalance: 0, currentBalance: 24000 },
      { name: 'Surya Office Wholesale', phone: '9826054321', email: 'billing@suryaoffice.in', address: 'Lamington Road', state: 'Maharashtra', gstin: '27AAACS6677E1Z5', openingBalance: 0, currentBalance: 7200 },
      { name: 'NetLink India Pvt Ltd', phone: '9810987654', email: 'sales@netlinkindia.in', address: 'Okhla Industrial Estate', state: 'Delhi', gstin: '07AABCN1122F1Z3', openingBalance: 0, currentBalance: 0 },
      { name: 'PowerGrid Backup Systems', phone: '9825112233', email: 'support@powergrid.in', address: 'GIDC Vatva', state: 'Gujarat', gstin: '24AAACP9988G1Z1', openingBalance: 0, currentBalance: 11400 }
    ]);

    const [prod1, prod2, prod3, prod4, prod5, prod6, prod7, prod8, prod9, prod10] = await Product.create([
      { name: 'Wireless Bluetooth Keyboard', code: 'PRD-001', barcode: '8901234567890', category: 'Electronics', brand: 'Dell', description: 'Ergonomic dual-mode wireless keyboard', purchasePrice: 800, sellingPrice: 1299, wholesalePrice: 1100, unit: 'Pcs', openingStock: 60, currentStock: 42, minimumStock: 10, gstRate: 18, hsnCode: '8471', supplierId: supp1._id },
      { name: '24" Full HD IPS Business Monitor', code: 'PRD-002', barcode: '8901234567891', category: 'Electronics', brand: 'Samsung', description: '75Hz borderless HDMI/DP display', purchasePrice: 7800, sellingPrice: 10500, wholesalePrice: 9600, unit: 'Pcs', openingStock: 15, currentStock: 3, minimumStock: 5, gstRate: 18, hsnCode: '8528', supplierId: supp2._id },
      { name: 'LaserJet Pro Toner Cartridge 88A', code: 'PRD-003', barcode: '8901234567892', category: 'Office Supplies', brand: 'HP', description: 'High-yield black laser toner', purchasePrice: 1450, sellingPrice: 2150, wholesalePrice: 1900, unit: 'Pcs', openingStock: 40, currentStock: 26, minimumStock: 8, gstRate: 12, hsnCode: '8443', supplierId: supp4._id },
      { name: 'Ergonomic Wireless Mouse M331', code: 'PRD-004', barcode: '8901234567893', category: 'Accessories', brand: 'Logitech', description: 'Silent click optical wireless mouse', purchasePrice: 520, sellingPrice: 899, wholesalePrice: 750, unit: 'Pcs', openingStock: 80, currentStock: 58, minimumStock: 15, gstRate: 18, hsnCode: '8471', supplierId: supp1._id },
      { name: 'Gigabit 8-Port Managed Switch', code: 'PRD-005', barcode: '8901234567894', category: 'Networking', brand: 'TP-Link', description: 'Metal chassis desktop rack switch', purchasePrice: 1650, sellingPrice: 2499, wholesalePrice: 2200, unit: 'Pcs', openingStock: 25, currentStock: 4, minimumStock: 6, gstRate: 18, hsnCode: '8517', supplierId: supp5._id },
      { name: '1TB NVMe Gen4 SSD Drive', code: 'PRD-006', barcode: '8901234567895', category: 'Electronics', brand: 'Samsung', description: 'High-speed internal M.2 solid state drive', purchasePrice: 4900, sellingPrice: 6850, wholesalePrice: 6200, unit: 'Pcs', openingStock: 30, currentStock: 19, minimumStock: 6, gstRate: 18, hsnCode: '8471', supplierId: supp3._id },
      { name: '600VA Line-Interactive UPS', code: 'PRD-007', barcode: '8901234567896', category: 'Power & Backup', brand: 'APC', description: 'Desktop battery backup with AVR', purchasePrice: 2300, sellingPrice: 3250, wholesalePrice: 2950, unit: 'Pcs', openingStock: 20, currentStock: 2, minimumStock: 5, gstRate: 18, hsnCode: '8504', supplierId: supp6._id },
      { name: 'USB-C 7-in-1 Multiport Hub', code: 'PRD-008', barcode: '8901234567897', category: 'Accessories', brand: 'Dell', description: 'HDMI 4K, PD 100W, Gigabit LAN, SD', purchasePrice: 1200, sellingPrice: 1999, wholesalePrice: 1750, unit: 'Pcs', openingStock: 45, currentStock: 31, minimumStock: 10, gstRate: 18, hsnCode: '8544', supplierId: supp2._id },
      { name: 'A4 Copier Paper Box (5 Reams)', code: 'PRD-009', barcode: '8901234567898', category: 'Office Supplies', brand: 'HP', description: '75 GSM bright white office paper', purchasePrice: 1100, sellingPrice: 1480, wholesalePrice: 1350, unit: 'Boxes', openingStock: 50, currentStock: 37, minimumStock: 10, gstRate: 12, hsnCode: '4802', supplierId: supp4._id },
      { name: 'Dual-Band Wi-Fi 6 Business Router', code: 'PRD-010', barcode: '8901234567899', category: 'Networking', brand: 'TP-Link', description: 'AX3000 Gigabit enterprise router', purchasePrice: 3100, sellingPrice: 4450, wholesalePrice: 4000, unit: 'Pcs', openingStock: 18, currentStock: 12, minimumStock: 4, gstRate: 18, hsnCode: '8517', supplierId: supp5._id }
    ]);

    const [srv1, srv2, srv3] = await Service.create([
      { name: 'Computer Annual Maintenance (AMC)', code: 'SRV-001', description: 'Yearly hardware, OS, and preventive support per workstation', price: 5000, gstRate: 18, category: 'IT Services' },
      { name: 'Office Network Setup & Audit', code: 'SRV-002', description: 'Structured LAN cabling, Wi-Fi tuning & firewall hardening', price: 8500, gstRate: 18, category: 'Networking' },
      { name: 'Cloud Backup & Server Migration', code: 'SRV-003', description: 'Automated daily encrypted backup configuration', price: 12000, gstRate: 18, category: 'Cloud & IT' },
      { name: 'ERP & GST Billing Staff Training', code: 'SRV-004', description: 'Full-day hands-on onboarding workshop for accounting staff', price: 6500, gstRate: 18, category: 'Consulting' },
      { name: 'Printer & Toner Preventive Servicing', code: 'SRV-005', description: 'Laser printer drum cleaning and roller calibration', price: 1200, gstRate: 18, category: 'Maintenance' },
      { name: 'On-Site Hardware Diagnostic Visit', code: 'SRV-006', description: 'Same-day technician visit within city limits', price: 950, gstRate: 18, category: 'Support' }
    ]);

    const seededSales = await Sale.create([
      {
        invoiceNumber: 'INV-2026-0001', invoiceDate: makeDate(2026, 7, 14), customerId: cust5._id, customerName: cust5.name, customerGstin: cust5.gstin,
        items: [{ productId: prod6._id, itemType: 'Product', itemName: prod6.name, hsnCode: prod6.hsnCode, quantity: 5, unit: 'Pcs', price: 6850, discount: 0, gstRate: 18, taxableAmount: 34250, cgst: 3082.5, sgst: 3082.5, igst: 0, totalAmount: 40415 }],
        subtotal: 34250, totalDiscount: 0, totalTax: 6165, cgstTotal: 3082.5, sgstTotal: 3082.5, igstTotal: 0,
        grandTotal: 40415, amountPaid: 40415, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Dispatched via BlueDart', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0002', invoiceDate: makeDate(2026, 8, 19), customerId: cust2._id, customerName: cust2.name, customerGstin: cust2.gstin,
        items: [
          { productId: prod2._id, itemType: 'Product', itemName: prod2.name, hsnCode: prod2.hsnCode, quantity: 4, unit: 'Pcs', price: 10500, discount: 1000, gstRate: 18, taxableAmount: 41000, cgst: 3690, sgst: 3690, igst: 0, totalAmount: 48380 },
          { serviceId: srv2._id, itemType: 'Service', itemName: srv2.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: 8500, discount: 0, gstRate: 18, taxableAmount: 8500, cgst: 765, sgst: 765, igst: 0, totalAmount: 10030 }
        ],
        subtotal: 49500, totalDiscount: 1000, totalTax: 8910, cgstTotal: 4455, sgstTotal: 4455, igstTotal: 0,
        grandTotal: 58410, amountPaid: 58410, balanceDue: 0, paymentMethod: 'UPI', paymentStatus: 'Paid', notes: 'Complete workstation rollout', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0003', invoiceDate: makeDate(2026, 9, 11), customerId: cust3._id, customerName: cust3.name, customerGstin: cust3.gstin,
        items: [{ productId: prod10._id, itemType: 'Product', itemName: prod10.name, hsnCode: prod10.hsnCode, quantity: 6, unit: 'Pcs', price: 4450, discount: 0, gstRate: 18, taxableAmount: 26700, cgst: 2403, sgst: 2403, igst: 0, totalAmount: 31506 }],
        subtotal: 26700, totalDiscount: 0, totalTax: 4806, cgstTotal: 2403, sgstTotal: 2403, igstTotal: 0,
        grandTotal: 31506, amountPaid: 8706, balanceDue: 22800, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance due within 30 days', createdBy: 'Arjun Deshmukh'
      },
      {
        invoiceNumber: 'INV-2026-0004', invoiceDate: makeDate(2026, 10, 8), customerId: cust1._id, customerName: cust1.name, customerGstin: cust1.gstin,
        items: [
          { productId: prod1._id, itemType: 'Product', itemName: prod1.name, hsnCode: prod1.hsnCode, quantity: 12, unit: 'Pcs', price: 1299, discount: 0, gstRate: 18, taxableAmount: 15588, cgst: 1402.92, sgst: 1402.92, igst: 0, totalAmount: 18393.84 },
          { productId: prod4._id, itemType: 'Product', itemName: prod4.name, hsnCode: prod4.hsnCode, quantity: 15, unit: 'Pcs', price: 899, discount: 0, gstRate: 18, taxableAmount: 13485, cgst: 1213.65, sgst: 1213.65, igst: 0, totalAmount: 15912.3 }
        ],
        subtotal: 29073, totalDiscount: 0, totalTax: 5233.14, cgstTotal: 2616.57, sgstTotal: 2616.57, igstTotal: 0,
        grandTotal: 34306.14, amountPaid: 19806.14, balanceDue: 14500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Festive wholesale lot', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0005', invoiceDate: makeDate(2026, 10, 25), customerId: cust7._id, customerName: cust7.name, customerGstin: cust7.gstin,
        items: [
          { productId: prod3._id, itemType: 'Product', itemName: prod3.name, hsnCode: prod3.hsnCode, quantity: 8, unit: 'Pcs', price: 2150, discount: 0, gstRate: 12, taxableAmount: 17200, cgst: 1032, sgst: 1032, igst: 0, totalAmount: 19264 },
          { productId: prod9._id, itemType: 'Product', itemName: prod9.name, hsnCode: prod9.hsnCode, quantity: 10, unit: 'Boxes', price: 1480, discount: 0, gstRate: 12, taxableAmount: 14800, cgst: 888, sgst: 888, igst: 0, totalAmount: 16576 }
        ],
        subtotal: 32000, totalDiscount: 0, totalTax: 3840, cgstTotal: 1920, sgstTotal: 1920, igstTotal: 0,
        grandTotal: 35840, amountPaid: 35840, balanceDue: 0, paymentMethod: 'Cash', paymentStatus: 'Paid', notes: 'Paid in full on delivery', createdBy: 'Sneha Kulkarni'
      },
      {
        invoiceNumber: 'INV-2026-0006', invoiceDate: makeDate(2026, 11, 9), customerId: cust6._id, customerName: cust6.name, customerGstin: cust6.gstin,
        items: [
          { productId: prod5._id, itemType: 'Product', itemName: prod5.name, hsnCode: prod5.hsnCode, quantity: 8, unit: 'Pcs', price: 2499, discount: 0, gstRate: 18, taxableAmount: 19992, cgst: 1799.28, sgst: 1799.28, igst: 0, totalAmount: 23590.56 },
          { serviceId: srv3._id, itemType: 'Service', itemName: srv3.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: 12000, discount: 0, gstRate: 18, taxableAmount: 12000, cgst: 1080, sgst: 1080, igst: 0, totalAmount: 14160 }
        ],
        subtotal: 31992, totalDiscount: 0, totalTax: 5758.56, cgstTotal: 2879.28, sgstTotal: 2879.28, igstTotal: 0,
        grandTotal: 37750.56, amountPaid: 18850.56, balanceDue: 18900, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '50% advance received', createdBy: 'Priya Sharma'
      },
      {
        invoiceNumber: 'INV-2026-0007', invoiceDate: makeDate(2026, 11, 24), customerId: cust4._id, customerName: cust4.name, customerGstin: cust4.gstin,
        items: [{ productId: prod7._id, itemType: 'Product', itemName: prod7.name, hsnCode: prod7.hsnCode, quantity: 6, unit: 'Pcs', price: 3250, discount: 0, gstRate: 18, taxableAmount: 19500, cgst: 1755, sgst: 1755, igst: 0, totalAmount: 23010 }],
        subtotal: 19500, totalDiscount: 0, totalTax: 3510, cgstTotal: 1755, sgstTotal: 1755, igstTotal: 0,
        grandTotal: 23010, amountPaid: 16610, balanceDue: 6400, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'UPI installment settled', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0008', invoiceDate: makeDate(2026, 12, 1), customerId: cust8._id, customerName: cust8.name, customerGstin: cust8.gstin,
        items: [
          { productId: prod8._id, itemType: 'Product', itemName: prod8.name, hsnCode: prod8.hsnCode, quantity: 10, unit: 'Pcs', price: 1999, discount: 0, gstRate: 18, taxableAmount: 19990, cgst: 1799.1, sgst: 1799.1, igst: 0, totalAmount: 23588.2 },
          { serviceId: srv1._id, itemType: 'Service', itemName: srv1.name, hsnCode: '9987', quantity: 3, unit: 'Nos', price: 5000, discount: 0, gstRate: 18, taxableAmount: 15000, cgst: 1350, sgst: 1350, igst: 0, totalAmount: 17700 }
        ],
        subtotal: 34990, totalDiscount: 0, totalTax: 6298.2, cgstTotal: 3149.1, sgstTotal: 3149.1, igstTotal: 0,
        grandTotal: 41288.2, amountPaid: 0, balanceDue: 41288.2, paymentMethod: 'Credit', paymentStatus: 'Unpaid', notes: 'Net 15 Corporate PO #DLH-884', createdBy: 'Super Admin'
      }
    ]);

    await Purchase.create([
      {
        purchaseInvoiceNumber: 'PUR-2026-0001', supplierId: supp1._id, supplierName: supp1.name, supplierBillNumber: 'APX-26-441', purchaseDate: makeDate(2026, 8, 5),
        items: [
          { productId: prod1._id, itemName: prod1.name, hsnCode: prod1.hsnCode, quantity: 30, purchaseRate: 800, discount: 0, gstRate: 18, taxableAmount: 24000, totalAmount: 28320 },
          { productId: prod4._id, itemName: prod4.name, hsnCode: prod4.hsnCode, quantity: 40, purchaseRate: 520, discount: 0, gstRate: 18, taxableAmount: 20800, totalAmount: 24544 }
        ],
        subtotal: 44800, totalTax: 8064, additionalCharges: 0, grandTotal: 52864, amountPaid: 34364, balanceDue: 18500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance payable end of quarter'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0002', supplierId: supp2._id, supplierName: supp2.name, supplierBillNumber: 'VTX-9012', purchaseDate: makeDate(2026, 9, 2),
        items: [{ productId: prod2._id, itemName: prod2.name, hsnCode: prod2.hsnCode, quantity: 6, purchaseRate: 7800, discount: 0, gstRate: 18, taxableAmount: 46800, totalAmount: 55224 }],
        subtotal: 46800, totalTax: 8424, additionalCharges: 500, grandTotal: 55724, amountPaid: 55724, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Settled via RTGS'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0003', supplierId: supp3._id, supplierName: supp3.name, supplierBillNumber: 'GMC-2026-88', purchaseDate: makeDate(2026, 10, 12),
        items: [{ productId: prod6._id, itemName: prod6.name, hsnCode: prod6.hsnCode, quantity: 10, purchaseRate: 4900, discount: 0, gstRate: 18, taxableAmount: 49000, totalAmount: 57820 }],
        subtotal: 49000, totalTax: 8820, additionalCharges: 0, grandTotal: 57820, amountPaid: 33820, balanceDue: 24000, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '30-day credit window'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0004', supplierId: supp4._id, supplierName: supp4.name, supplierBillNumber: 'SOW-512', purchaseDate: makeDate(2026, 11, 3),
        items: [
          { productId: prod3._id, itemName: prod3.name, hsnCode: prod3.hsnCode, quantity: 15, purchaseRate: 1450, discount: 0, gstRate: 12, taxableAmount: 21750, totalAmount: 24360 },
          { productId: prod9._id, itemName: prod9.name, hsnCode: prod9.hsnCode, quantity: 20, purchaseRate: 1100, discount: 0, gstRate: 12, taxableAmount: 22000, totalAmount: 24640 }
        ],
        subtotal: 43750, totalTax: 5250, additionalCharges: 0, grandTotal: 49000, amountPaid: 41800, balanceDue: 7200, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'Paper & toner restock'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0005', supplierId: supp5._id, supplierName: supp5.name, supplierBillNumber: 'NLI-7740', purchaseDate: makeDate(2026, 11, 18),
        items: [{ productId: prod10._id, itemName: prod10.name, hsnCode: prod10.hsnCode, quantity: 8, purchaseRate: 3100, discount: 0, gstRate: 18, taxableAmount: 24800, totalAmount: 29264 }],
        subtotal: 24800, totalTax: 4464, additionalCharges: 0, grandTotal: 29264, amountPaid: 29264, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Immediate payment discount applied'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0006', supplierId: supp6._id, supplierName: supp6.name, supplierBillNumber: 'PGB-310', purchaseDate: makeDate(2026, 11, 29),
        items: [{ productId: prod7._id, itemName: prod7.name, hsnCode: prod7.hsnCode, quantity: 5, purchaseRate: 2300, discount: 0, gstRate: 18, taxableAmount: 11500, totalAmount: 13570 }],
        subtotal: 11500, totalTax: 2070, additionalCharges: 0, grandTotal: 13570, amountPaid: 2170, balanceDue: 11400, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: 'Pending testing confirmation'
      }
    ]);

    await Payment.create([
      { paymentNumber: 'PAY-202601', type: 'CustomerCollection', partyId: cust5._id, partyName: cust5.name, amount: 40415, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT88234101', paymentDate: daysAgo(35), notes: 'Full settlement INV-2026-0001' },
      { paymentNumber: 'PAY-202602', type: 'CustomerCollection', partyId: cust2._id, partyName: cust2.name, amount: 58410, paymentMethod: 'UPI', referenceNumber: 'UPI442019881', paymentDate: daysAgo(28), notes: 'Instant UPI settlement' },
      { paymentNumber: 'PAY-202603', type: 'SupplierPayment', partyId: supp2._id, partyName: supp2.name, amount: 55724, paymentMethod: 'Bank Transfer', referenceNumber: 'RTGS00912442', paymentDate: daysAgo(22), notes: 'Against PUR-2026-0002' },
      { paymentNumber: 'PAY-202604', type: 'CustomerCollection', partyId: cust1._id, partyName: cust1.name, amount: 19806.14, paymentMethod: 'Bank Transfer', referenceNumber: 'IMPS55210044', paymentDate: daysAgo(16), notes: 'Part payment INV-2026-0004' },
      { paymentNumber: 'PAY-202605', type: 'SupplierPayment', partyId: supp1._id, partyName: supp1.name, amount: 34364, paymentMethod: 'Cheque', referenceNumber: 'CHQ-004819', paymentDate: daysAgo(12), notes: 'HDFC Cheque cleared' },
      { paymentNumber: 'PAY-202606', type: 'CustomerCollection', partyId: cust7._id, partyName: cust7.name, amount: 35840, paymentMethod: 'Cash', referenceNumber: 'CASH-RC-81', paymentDate: daysAgo(6), notes: 'Counter cash receipt' },
      { paymentNumber: 'PAY-202607', type: 'SupplierPayment', partyId: supp5._id, partyName: supp5.name, amount: 29264, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT99102218', paymentDate: daysAgo(2), notes: 'Router batch payment' }
    ]);

    await Expense.create([
      { expenseNumber: 'EXP-2601', category: 'Rent', description: 'Monthly commercial office & godown lease', amount: 24000, date: daysAgo(27), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'RENT-NOV26', status: 'Paid' },
      { expenseNumber: 'EXP-2602', category: 'Electricity', description: 'MSEB commercial power & AC bill', amount: 6850, date: daysAgo(21), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'ELEC-8812', status: 'Paid' },
      { expenseNumber: 'EXP-2603', category: 'Internet', description: 'Airtel Xstream 300Mbps Business Fiber', amount: 2499, date: daysAgo(18), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'AIR-4410', status: 'Paid' },
      { expenseNumber: 'EXP-2604', category: 'Transportation', description: 'Local tempo & courier shipping charges', amount: 4320, date: daysAgo(13), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'LOG-109', status: 'Approved' },
      { expenseNumber: 'EXP-2605', category: 'Marketing', description: 'Google Ads & festive catalog printing', amount: 8500, date: daysAgo(9), paymentAccount: 'HDFC Current Account', paymentMethod: 'Card', referenceNumber: 'MKT-221', status: 'Paid' },
      { expenseNumber: 'EXP-2606', category: 'Office', description: 'Pantry, tea, water cans & stationery', amount: 3150, date: daysAgo(5), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'OFF-332', status: 'Pending' },
      { expenseNumber: 'EXP-2607', category: 'Maintenance', description: 'Office AC servicing & CCTV tune-up', amount: 2800, date: daysAgo(2), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'MNT-044', status: 'Pending' }
    ]);

    await Income.create([
      { incomeNumber: 'INC-2601', category: 'Commission', description: 'Dell Partner quarterly target incentive', amount: 12500, date: daysAgo(24), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'DELL-Q4', status: 'Received' },
      { incomeNumber: 'INC-2602', category: 'Service Revenue', description: 'Priority warranty facilitation & RMA fee', amount: 4200, date: daysAgo(15), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'RMA-442', status: 'Received' },
      { incomeNumber: 'INC-2603', category: 'Interest', description: 'ICICI quarterly business sweep interest', amount: 3850, date: daysAgo(10), paymentAccount: 'ICICI Business Savings', paymentMethod: 'Bank Transfer', referenceNumber: 'INT-Q4', status: 'Received' },
      { incomeNumber: 'INC-2604', category: 'Scrap Sales', description: 'Old cardboard packaging & e-waste recycling', amount: 1950, date: daysAgo(4), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'SCR-019', status: 'Pending' }
    ]);

    await CashTransaction.create([
      { transactionNumber: 'TXN-601001', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashIn', amount: 40415, referenceId: seededSales[0]._id.toString(), description: 'Collection for Sale INV-2026-0001 (Patel Tech)', date: daysAgo(35) },
      { transactionNumber: 'TXN-601002', accountId: upiAcc._id, accountName: upiAcc.name, type: 'CashIn', amount: 58410, referenceId: seededSales[1]._id.toString(), description: 'UPI receipt for Sale INV-2026-0002 (Mehta Digital)', date: daysAgo(28) },
      { transactionNumber: 'TXN-601003', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashOut', amount: 24000, description: 'Expense: Rent - Commercial office lease', date: daysAgo(27) },
      { transactionNumber: 'TXN-601004', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashIn', amount: 12500, description: 'Other Income: Dell Partner incentive', date: daysAgo(24) },
      { transactionNumber: 'TXN-601005', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashOut', amount: 55724, description: 'Purchase payment to Vertex Tech Imports', date: daysAgo(22) },
      { transactionNumber: 'TXN-601006', accountId: upiAcc._id, accountName: upiAcc.name, type: 'CashOut', amount: 9349, description: 'Utilities: Electricity & Fiber Internet', date: daysAgo(18) },
      { transactionNumber: 'TXN-601007', accountId: iciciAcc._id, accountName: iciciAcc.name, type: 'Transfer', amount: 25000, description: 'Bank sweep transfer from HDFC Current Account', date: daysAgo(14) },
      { transactionNumber: 'TXN-601008', accountId: cashAcc._id, accountName: cashAcc.name, type: 'CashIn', amount: 35840, description: 'Cash Sale INV-2026-0005 (Ananya Studio)', date: daysAgo(6) },
      { transactionNumber: 'TXN-601009', accountId: cashAcc._id, accountName: cashAcc.name, type: 'CashOut', amount: 5950, description: 'Office pantry & AC maintenance cash payout', date: daysAgo(2) }
    ]);

    await GeneralLedger.create([
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'HDFC Current Account', debit: 40415, credit: 0, narration: 'Sales Invoice INV-2026-0001 for Patel Tech' },
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 34250, narration: 'Taxable sales revenue INV-2026-0001' },
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 6165, narration: 'GST output tax INV-2026-0001' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'UPI / Google Pay', debit: 58410, credit: 0, narration: 'Sales Invoice INV-2026-0002 for Mehta Digital' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 49500, narration: 'Taxable sales revenue INV-2026-0002' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 8910, narration: 'GST output tax INV-2026-0002' },
      { date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'Expense - Rent', debit: 24000, credit: 0, narration: 'Monthly commercial office lease' },
      { date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'HDFC Current Account', debit: 0, credit: 24000, narration: 'Bank transfer for rent' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Purchase Inventory', debit: 46800, credit: 0, narration: 'Monitors purchased from Vertex Tech' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Input GST Receivable', debit: 8424, credit: 0, narration: 'ITC on PUR-2026-0002' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'HDFC Current Account', debit: 0, credit: 55224, narration: 'RTGS settlement to Vertex Tech' },
      { date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Office Equipment Asset', debit: 15000, credit: 0, narration: 'Capitalized barcode scanner & thermal printer' },
      { date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Owner Capital Account', debit: 0, credit: 15000, narration: 'Owner asset contribution entry' }
    ]);

    await StockMovement.create([
      { productId: prod1._id, productName: prod1.name, type: 'Opening', quantity: 54, referenceNumber: 'OPEN-001', notes: 'FY Opening inventory count', date: daysAgo(60) },
      { productId: prod2._id, productName: prod2.name, type: 'Purchase', quantity: 6, referenceNumber: 'PUR-2026-0002', notes: 'Received from Vertex Tech Imports', date: daysAgo(40) },
      { productId: prod2._id, productName: prod2.name, type: 'Sale', quantity: -4, referenceNumber: 'INV-2026-0002', notes: 'Sold to Mehta Digital Solutions', date: daysAgo(28) },
      { productId: prod1._id, productName: prod1.name, type: 'Sale', quantity: -12, referenceNumber: 'INV-2026-0004', notes: 'Wholesale dispatch to Rahul Traders', date: daysAgo(20) },
      { productId: prod6._id, productName: prod6.name, type: 'Purchase', quantity: 10, referenceNumber: 'PUR-2026-0003', notes: 'Batch received from Global Micro', date: daysAgo(16) },
      { productId: prod3._id, productName: prod3.name, type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0005', notes: 'Sold to Ananya Studio & Print', date: daysAgo(11) },
      { productId: prod5._id, productName: prod5.name, type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0006', notes: 'Sold to Vikas Office Systems', date: daysAgo(8) },
      { productId: prod7._id, productName: prod7.name, type: 'Sale', quantity: -6, referenceNumber: 'INV-2026-0007', notes: 'Sold to Kiran Retail Mart', date: daysAgo(5) },
      { productId: prod8._id, productName: prod8.name, type: 'Adjustment', quantity: 2, referenceNumber: 'ADJ-2611', notes: 'Found extra boxed units during rack audit', date: daysAgo(2) }
    ]);

    const [emp1, emp2, emp3, emp4, emp5] = await Employee.create([
      { employeeCode: 'EMP-001', name: 'Priya Sharma', phone: '9822334455', email: 'priya@bizerppro.in', department: 'Accounts', designation: 'Senior Accounts Manager', salary: 48000, workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-002', name: 'Arjun Deshmukh', phone: '9765432109', email: 'arjun@bizerppro.in', department: 'Sales', designation: 'Sales & Channel Lead', salary: 38000, workMode: 'Hybrid', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-003', name: 'Sneha Kulkarni', phone: '9890445566', email: 'sneha@bizerppro.in', department: 'Accounts', designation: 'GST Billing Executive', salary: 26000, workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-004', name: 'Rohan Patil', phone: '9730112244', email: 'rohan@bizerppro.in', department: 'Warehouse', designation: 'Inventory & Warehouse Officer', salary: 24000, workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-005', name: 'Amit Joshi', phone: '9850667788', email: 'amit@bizerppro.in', department: 'Field IT', designation: 'Field IT & AMC Technician', salary: 29000, workMode: 'Field', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-006', name: 'Neha Verma', phone: '9819223344', email: 'neha@bizerppro.in', department: 'Support', designation: 'Customer Support Associate', salary: 22000, workMode: 'Remote', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Inactive' },
      { employeeCode: 'EMP-007', name: 'Vikram Joshi', phone: '9844556677', email: 'vikram@bizerppro.in', department: 'Warehouse', designation: 'Inventory Officer', salary: 27000, workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
      { employeeCode: 'EMP-008', name: 'Suresh Jadhav', phone: '9822114455', email: 'suresh@bizerppro.in', department: 'Logistics', designation: 'Fleet Coordinator', salary: 25500, workMode: 'Field', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' }
    ]);

    await Salary.create([
      { employeeId: emp1._id, employeeName: emp1.name, month: '2026-11', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp2._id, employeeName: emp2.name, month: '2026-11', basicSalary: 38000, allowances: 5500, deductions: 1200, netPayable: 42300, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp3._id, employeeName: emp3.name, month: '2026-11', basicSalary: 26000, allowances: 2000, deductions: 600, netPayable: 27400, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp4._id, employeeName: emp4.name, month: '2026-11', basicSalary: 24000, allowances: 1500, deductions: 500, netPayable: 25000, status: 'Pending' },
      { employeeId: emp5._id, employeeName: emp5.name, month: '2026-11', basicSalary: 29000, allowances: 3000, deductions: 800, netPayable: 31200, status: 'Pending' },
      { employeeId: emp1._id, employeeName: emp1.name, month: '2026-12', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Pending' }
    ]);

    await GstFiling.create([
      { returnType: 'GSTR-1', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260911204', filedDate: makeDate(2026, 9, 10), notes: 'Filed & reconciled on GST portal' },
      { returnType: 'GSTR-3B', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260988741', filedDate: makeDate(2026, 9, 18), notes: 'Challan paid via HDFC NetBanking' },
      { returnType: 'GSTR-1', period: 'Sep 2026', taxableValue: 26700, outputTax: 4806, inputTaxCredit: 8424, netPayable: 0, status: 'Filed', arnNumber: 'AA2709260512890', filedDate: makeDate(2026, 10, 9), notes: 'Excess ITC carried forward' },
      { returnType: 'GSTR-3B', period: 'Oct 2026', taxableValue: 61073, outputTax: 9073.14, inputTaxCredit: 8820, netPayable: 253.14, status: 'Paid', arnNumber: 'AA2710260744312', filedDate: makeDate(2026, 11, 16), notes: 'Zero late fee' },
      { returnType: 'GSTR-1', period: 'Nov 2026', taxableValue: 51492, outputTax: 9268.56, inputTaxCredit: 9714, netPayable: 0, status: 'Filed', arnNumber: 'AA2711260991234', filedDate: makeDate(2026, 11, 30), notes: 'B2B invoices uploaded' },
      { returnType: 'GSTR-3B', period: 'Dec 2026', taxableValue: 34990, outputTax: 6298.2, inputTaxCredit: 2070, netPayable: 4228.2, status: 'Pending', notes: 'Due by 20th Jan 2027' }
    ]);

    await AuditLog.create([
      { userName: 'Super Admin', action: 'LOGIN', collectionName: 'User', details: { email: 'admin@bizerppro.in', device: 'Chrome Desktop' }, ipAddress: '127.0.0.1', timestamp: daysAgo(0) },
      { userName: 'Super Admin', action: 'CREATE', collectionName: 'Sale', details: { invoiceNumber: 'INV-2026-0008', grandTotal: 41288.2, customerName: 'Deccan Logistics Hub' }, ipAddress: '127.0.0.1', timestamp: daysAgo(1) },
      { userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'GstFiling', details: { returnType: 'GSTR-1', period: 'Nov 2026', status: 'Filed' }, ipAddress: '192.168.1.18', timestamp: daysAgo(1) },
      { userName: 'Arjun Deshmukh', action: 'CREATE', collectionName: 'StockMovement', details: { productName: 'USB-C 7-in-1 Multiport Hub', quantity: 2, type: 'Adjustment' }, ipAddress: '192.168.1.24', timestamp: daysAgo(2) },
      { userName: 'Super Admin', action: 'CREATE', collectionName: 'Payment', details: { paymentNumber: 'PAY-202607', amount: 29264, partyName: 'NetLink India Pvt Ltd' }, ipAddress: '127.0.0.1', timestamp: daysAgo(2) },
      { userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'Salary', details: { employeeName: 'Priya Sharma', status: 'Paid', netPayable: 50200 }, ipAddress: '192.168.1.18', timestamp: daysAgo(5) },
      { userName: 'Sneha Kulkarni', action: 'CREATE', collectionName: 'Sale', details: { invoiceNumber: 'INV-2026-0005', grandTotal: 35840 }, ipAddress: '192.168.1.31', timestamp: daysAgo(6) },
      { userName: 'System', action: 'CREATE', collectionName: 'Database', details: { message: 'Full enterprise dummy dataset seeded across all 16 modules' }, ipAddress: '127.0.0.1', timestamp: daysAgo(10) }
    ]);

    console.log('Database seeded successfully with full dummy records across all modules.');
  }

  const vehicleCount = await Vehicle.countDocuments();
  if (vehicleCount === 0 || forceReset) {
    const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    await Vehicle.create([
      {
        registrationNumber: 'MH-12-TR-4521',
        vehicleName: 'Tata Ace Gold Diesel',
        make: 'Tata Motors',
        vehicleType: 'Mini Truck / Tempo',
        fuelType: 'Diesel',
        year: 2024,
        color: 'Arctic White',
        loadCapacity: '750 kg',
        status: 'On Trip',
        driverName: 'Suresh Jadhav',
        driverPhone: '9822114455',
        currentLocation: 'Pune — Nashik Highway',
        odometerKm: 28450,
        rcNumber: 'RC-MH12-2024-88412',
        chassisNumber: 'MAT445055P8E12451',
        engineNumber: '275IDI06EYZS44120',
        insuranceProvider: 'ICICI Lombard',
        insurancePolicyNumber: 'ILG-CV-9928410',
        insuranceExpiry: addDaysIso(165),
        pucExpiry: addDaysIso(74),
        permitExpiry: addDaysIso(240),
        fitnessExpiry: addDaysIso(310),
        lastServiceDate: addDaysIso(-22),
        nextServiceDate: addDaysIso(68),
        purchaseDate: '2024-03-14',
        documents: [],
        notes: 'Primary intra-city wholesale delivery tempo'
      },
      {
        registrationNumber: 'KL-07-CZ-8890',
        vehicleName: 'Ashok Leyland Dost+ LE',
        make: 'Ashok Leyland',
        vehicleType: 'Pickup',
        fuelType: 'Diesel',
        year: 2023,
        color: 'Silver White',
        loadCapacity: '1,500 kg',
        status: 'Active',
        driverName: 'Manoj Nair',
        driverPhone: '9847001122',
        currentLocation: 'Main Warehouse Hub',
        odometerKm: 44120,
        rcNumber: 'RC-KL07-2023-55210',
        chassisNumber: 'MB1AA22E8PR902114',
        engineNumber: 'ZD30DDTi-771209',
        insuranceProvider: 'HDFC ERGO',
        insurancePolicyNumber: 'HEG-231098441',
        insuranceExpiry: addDaysIso(18),
        pucExpiry: addDaysIso(42),
        permitExpiry: addDaysIso(190),
        fitnessExpiry: addDaysIso(215),
        lastServiceDate: addDaysIso(-40),
        nextServiceDate: addDaysIso(20),
        purchaseDate: '2023-07-20',
        documents: [],
        notes: 'Insurance renewal due in 18 days'
      },
      {
        registrationNumber: 'MH-04-DK-7104',
        vehicleName: 'Eicher Pro 2049 Box Truck',
        make: 'Eicher Motors',
        vehicleType: 'Truck',
        fuelType: 'Diesel',
        year: 2022,
        color: 'Pearl White',
        loadCapacity: '3.5 Ton',
        status: 'Active',
        driverName: 'Rajesh Shinde',
        driverPhone: '9765332211',
        currentLocation: 'Mumbai Bhiwandi Depot',
        odometerKm: 76890,
        rcNumber: 'RC-MH04-2022-33198',
        chassisNumber: 'MC2F7HRC0NC218904',
        engineNumber: 'E366CD-991043',
        insuranceProvider: 'New India Assurance',
        insurancePolicyNumber: 'NIA-2026-441092',
        insuranceExpiry: addDaysIso(220),
        pucExpiry: addDaysIso(12),
        permitExpiry: addDaysIso(320),
        fitnessExpiry: addDaysIso(185),
        lastServiceDate: addDaysIso(-14),
        nextServiceDate: addDaysIso(76),
        purchaseDate: '2022-11-05',
        documents: [],
        notes: 'National Permit active for inter-state cargo'
      },
      {
        registrationNumber: 'KA-01-MN-3312',
        vehicleName: 'Mahindra Bolero Pik-Up ExtraLong',
        make: 'Mahindra',
        vehicleType: 'Pickup',
        fuelType: 'Diesel',
        year: 2023,
        color: 'Diamond White',
        loadCapacity: '1,700 kg',
        status: 'Under Maintenance',
        driverName: 'Prakash Gowda',
        driverPhone: '9900445566',
        currentLocation: 'Authorized Service Center',
        odometerKm: 52340,
        rcNumber: 'RC-KA01-2023-71920',
        chassisNumber: 'MA1ZN2TBKP1B33120',
        engineNumber: 'M2DiCR-558901',
        insuranceProvider: 'Bajaj Allianz',
        insurancePolicyNumber: 'BAJ-OG-26-11904',
        insuranceExpiry: addDaysIso(95),
        pucExpiry: addDaysIso(-5),
        permitExpiry: addDaysIso(140),
        fitnessExpiry: addDaysIso(110),
        lastServiceDate: addDaysIso(-1),
        nextServiceDate: addDaysIso(90),
        purchaseDate: '2023-02-18',
        documents: [],
        notes: 'Scheduled brake pad replacement & clutch service; renew PUC'
      },
      {
        registrationNumber: 'MH-01-EV-9055',
        vehicleName: 'Maruti Suzuki Eeco Cargo CNG',
        make: 'Maruti Suzuki',
        vehicleType: 'Delivery Van',
        fuelType: 'CNG',
        year: 2025,
        color: 'Solid White',
        loadCapacity: '920 kg',
        status: 'Idle',
        driverName: 'Deepak Sawant',
        driverPhone: '9892556677',
        currentLocation: 'Head Office Parking',
        odometerKm: 11280,
        rcNumber: 'RC-MH01-2025-10445',
        chassisNumber: 'MA3ERLF1S00890551',
        engineNumber: 'K12N-1192044',
        insuranceProvider: 'TATA AIG',
        insurancePolicyNumber: 'TAIG-2025-883102',
        insuranceExpiry: addDaysIso(280),
        pucExpiry: addDaysIso(140),
        permitExpiry: addDaysIso(340),
        fitnessExpiry: addDaysIso(420),
        lastServiceDate: addDaysIso(-18),
        nextServiceDate: addDaysIso(72),
        purchaseDate: '2025-01-10',
        documents: [],
        notes: 'Express city delivery van for electronics & parcels'
      },
      {
        registrationNumber: 'GJ-01-HT-6208',
        vehicleName: 'TVS XL100 Heavy Duty Dispatch',
        make: 'TVS Motor',
        vehicleType: 'Two-Wheeler',
        fuelType: 'Petrol',
        year: 2024,
        color: 'Titanium Grey',
        loadCapacity: '130 kg',
        status: 'Active',
        driverName: 'Ketan Patel',
        driverPhone: '9825112233',
        currentLocation: 'Retail Dispatch Desk',
        odometerKm: 8420,
        rcNumber: 'RC-GJ01-2024-92011',
        chassisNumber: 'MD621BD29R1G62081',
        engineNumber: 'BD2R-441098',
        insuranceProvider: 'Digit Insurance',
        insurancePolicyNumber: 'DGT-TW-7741209',
        insuranceExpiry: addDaysIso(195),
        pucExpiry: addDaysIso(115),
        permitExpiry: '',
        fitnessExpiry: addDaysIso(520),
        lastServiceDate: addDaysIso(-10),
        nextServiceDate: addDaysIso(80),
        purchaseDate: '2024-06-01',
        documents: [],
        notes: 'Local urgent spares & invoice document runner'
      }
    ]);
  }

  // Seed Attendance Policy, Shifts, Holidays, Attendance History, Leaves & Regularizations
  const policyCount = await AttendancePolicy.countDocuments();
  let activePolicy: any = await AttendancePolicy.findOne();
  if (policyCount === 0 || forceReset) {
    activePolicy = await AttendancePolicy.create(DEFAULT_ATTENDANCE_POLICY_SERVER);
  }

  const shiftCount = await WorkShift.countDocuments();
  let seededShifts: any[] = [];
  if (shiftCount === 0 || forceReset) {
    seededShifts = await WorkShift.create([
      {
        name: 'General Day Shift',
        code: 'GEN',
        startTime: '09:30',
        endTime: '18:30',
        graceMinutes: 15,
        halfDayHours: 4.5,
        fullDayHours: 8,
        breakMinutes: 60,
        overtimeAfterHours: 8.5,
        overtimeMultiplier: 1.5,
        weeklyOffDays: [0],
        color: 'indigo',
        isDefault: true,
        isActive: true
      },
      {
        name: 'Morning Warehouse Shift',
        code: 'MRN',
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 10,
        halfDayHours: 4.5,
        fullDayHours: 8,
        breakMinutes: 60,
        overtimeAfterHours: 8.5,
        overtimeMultiplier: 1.5,
        weeklyOffDays: [0],
        color: 'emerald',
        isDefault: false,
        isActive: true
      },
      {
        name: 'Field Service Flex',
        code: 'FLD',
        startTime: '10:00',
        endTime: '19:00',
        graceMinutes: 20,
        halfDayHours: 4.5,
        fullDayHours: 8,
        breakMinutes: 60,
        overtimeAfterHours: 8.5,
        overtimeMultiplier: 1.75,
        weeklyOffDays: [0],
        color: 'amber',
        isDefault: false,
        isActive: true
      }
    ]);
  } else {
    seededShifts = await WorkShift.find().sort({ isDefault: -1 });
  }

  // Ensure existing employees have codes, departments, and default shifts linked
  const allEmps = await Employee.find().sort({ name: 1 });
  const genShift = seededShifts.find((s) => s.code === 'GEN') || seededShifts[0];
  const mrnShift = seededShifts.find((s) => s.code === 'MRN') || genShift;
  const fldShift = seededShifts.find((s) => s.code === 'FLD') || genShift;
  for (let i = 0; i < allEmps.length; i++) {
    const e: any = allEmps[i];
    const targetShift =
      /warehouse|inventory/i.test(e.designation || '') ? mrnShift :
      /field|technician/i.test(e.designation || '') ? fldShift : genShift;
    let changed = false;
    if (!e.employeeCode) { e.employeeCode = `EMP-${String(i + 1).padStart(3, '0')}`; changed = true; }
    if (!e.department) {
      e.department = /account|gst/i.test(e.designation || '') ? 'Accounts'
        : /sales/i.test(e.designation || '') ? 'Sales'
        : /warehouse|inventory/i.test(e.designation || '') ? 'Warehouse'
        : /field|tech/i.test(e.designation || '') ? 'Field IT' : 'Operations';
      changed = true;
    }
    if (!e.shiftId && targetShift) {
      e.shiftId = targetShift._id.toString();
      e.shiftName = targetShift.name;
      changed = true;
    }
    if (changed) await e.save();
  }

  const holidayCount = await Holiday.countDocuments();
  if (holidayCount === 0 || forceReset) {
    const yr = new Date().getFullYear();
    await Holiday.create([
      { name: 'Republic Day', date: `${yr}-01-26`, type: 'National', description: 'National Holiday - Republic Day of India', isPaid: true },
      { name: 'Holi Festival', date: `${yr}-03-04`, type: 'Regional', description: 'Festival of Colors', isPaid: true },
      { name: 'Maharashtra / Labour Day', date: `${yr}-05-01`, type: 'Regional', description: 'State Foundation & Workers Day', isPaid: true },
      { name: 'Independence Day', date: `${yr}-08-15`, type: 'National', description: 'National Holiday - Independence Day', isPaid: true },
      { name: 'Gandhi Jayanti', date: `${yr}-10-02`, type: 'National', description: 'National Holiday', isPaid: true },
      { name: 'Diwali (Lakshmi Pujan)', date: `${yr}-11-08`, type: 'National', description: 'Festival of Lights', isPaid: true },
      { name: 'Christmas Day', date: `${yr}-12-25`, type: 'National', description: 'Christmas Holiday', isPaid: true },
      { name: 'New Year Day', date: `${yr + 1}-01-01`, type: 'Company', description: 'Company Annual Holiday', isPaid: true }
    ]);
  }

  const attCount = await Attendance.countDocuments();
  if (attCount === 0 || forceReset) {
    const activeEmps = allEmps.filter((e: any) => e.status === 'Active');
    const holidays = await Holiday.find().lean();
    const holidayDates = new Set(holidays.map((h: any) => h.date));
    const todayIso = toLocalIsoDate();
    const recordsToInsert: any[] = [];

    for (let offset = 25; offset >= 0; offset--) {
      const dt = shiftIsoDate(todayIso, -offset);
      const dow = getIsoDayOfWeek(dt);
      const isHoliday = holidayDates.has(dt);

      for (let idx = 0; idx < activeEmps.length; idx++) {
        const emp: any = activeEmps[idx];
        const shift = seededShifts.find((s) => s._id.toString() === emp.shiftId) || genShift;

        if (isHoliday) {
          recordsToInsert.push({
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeCode: emp.employeeCode,
            department: emp.department,
            date: dt,
            shiftId: shift?._id?.toString(),
            shiftName: shift?.name,
            status: 'Holiday',
            totalBreakMinutes: 0,
            workHours: 0,
            lateMinutes: 0,
            earlyLeaveMinutes: 0,
            overtimeHours: 0,
            overtimeApproved: false,
            workMode: 'On-Site',
            checkInMethod: 'Manual',
            location: 'Company Holiday',
            markedBy: 'System'
          });
          continue;
        }

        if (dow === 0) {
          recordsToInsert.push({
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeCode: emp.employeeCode,
            department: emp.department,
            date: dt,
            shiftId: shift?._id?.toString(),
            shiftName: shift?.name,
            status: 'Week Off',
            totalBreakMinutes: 0,
            workHours: 0,
            lateMinutes: 0,
            earlyLeaveMinutes: 0,
            overtimeHours: 0,
            overtimeApproved: false,
            workMode: 'On-Site',
            checkInMethod: 'Manual',
            location: 'Weekly Off',
            markedBy: 'System'
          });
          continue;
        }

        // Today (offset === 0): realistic live state (some checked in, one WFH, one late, one on leave)
        if (offset === 0) {
          if (idx === 4) {
            recordsToInsert.push({
              employeeId: emp._id.toString(),
              employeeName: emp.name,
              employeeCode: emp.employeeCode,
              department: emp.department,
              date: dt,
              shiftId: shift?._id?.toString(),
              shiftName: shift?.name,
              status: 'On Duty',
              checkIn: '10:05',
              totalBreakMinutes: 0,
              workHours: 0,
              lateMinutes: 0,
              earlyLeaveMinutes: 0,
              overtimeHours: 0,
              overtimeApproved: false,
              workMode: 'Field',
              checkInMethod: 'Geofence',
              location: 'Client Site — Andheri East, Mumbai',
              geoCoords: { lat: 19.1136, lng: 72.8697, accuracy: 18 },
              notes: 'On-site AMC installation visit',
              markedBy: 'Live Clock'
            });
          } else if (idx === 1) {
            const m = computeServerAttendanceMetrics({ checkIn: '09:34', shift, policy: activePolicy, explicitStatus: 'WFH' });
            recordsToInsert.push({
              employeeId: emp._id.toString(),
              employeeName: emp.name,
              employeeCode: emp.employeeCode,
              department: emp.department,
              date: dt,
              shiftId: shift?._id?.toString(),
              shiftName: shift?.name,
              status: 'WFH',
              checkIn: '09:34',
              ...m,
              overtimeApproved: false,
              workMode: 'Remote',
              checkInMethod: 'Live Clock',
              location: 'Remote / Home Office',
              markedBy: 'Live Clock'
            });
          } else if (idx === 3) {
            const m = computeServerAttendanceMetrics({ checkIn: '08:28', shift, policy: activePolicy, explicitStatus: 'Late' });
            recordsToInsert.push({
              employeeId: emp._id.toString(),
              employeeName: emp.name,
              employeeCode: emp.employeeCode,
              department: emp.department,
              date: dt,
              shiftId: shift?._id?.toString(),
              shiftName: shift?.name,
              status: 'Late',
              checkIn: '08:28',
              ...m,
              overtimeApproved: false,
              workMode: 'On-Site',
              checkInMethod: 'Biometric',
              location: 'Main Warehouse Gate 1',
              markedBy: 'Biometric Sync'
            });
          } else {
            const checkIn = idx === 0 ? '09:24' : '09:29';
            const m = computeServerAttendanceMetrics({ checkIn, shift, policy: activePolicy, explicitStatus: 'Present' });
            recordsToInsert.push({
              employeeId: emp._id.toString(),
              employeeName: emp.name,
              employeeCode: emp.employeeCode,
              department: emp.department,
              date: dt,
              shiftId: shift?._id?.toString(),
              shiftName: shift?.name,
              status: 'Present',
              checkIn,
              ...m,
              overtimeApproved: false,
              workMode: 'On-Site',
              checkInMethod: 'Live Clock',
              location: 'Head Office — MG Road, Mumbai',
              markedBy: 'Live Clock'
            });
          }
          continue;
        }

        // Historical deterministic variety for past days
        const seedHash = (offset * 7 + idx * 13) % 23;
        let status: string = 'Present';
        let checkIn = shift?.code === 'MRN' ? '07:56' : shift?.code === 'FLD' ? '09:58' : '09:26';
        let checkOut = shift?.code === 'MRN' ? '17:08' : shift?.code === 'FLD' ? '19:10' : '18:38';
        let workMode: string = shift?.code === 'FLD' ? 'Field' : 'On-Site';
        let method = 'Biometric';
        let otApproved = false;
        let notes = '';

        if (seedHash === 2) {
          status = 'Late';
          checkIn = shift?.code === 'MRN' ? '08:35' : shift?.code === 'FLD' ? '10:38' : '10:04';
          checkOut = shift?.code === 'MRN' ? '17:15' : shift?.code === 'FLD' ? '19:20' : '18:45';
          notes = 'Delayed due to local traffic';
        } else if (seedHash === 5 && idx === 1) {
          status = 'WFH';
          workMode = 'Remote';
          method = 'Live Clock';
          checkIn = '09:32';
          checkOut = '18:40';
        } else if (seedHash === 9 && idx === 3) {
          status = 'Half Day';
          checkIn = '08:04';
          checkOut = '13:10';
          notes = 'Left after morning dispatch';
        } else if (seedHash === 13 && idx === 2) {
          status = 'Absent';
          checkIn = '';
          checkOut = '';
          notes = 'Unscheduled absence';
        } else if (seedHash === 17 && idx === 0) {
          status = 'On Leave';
          checkIn = '';
          checkOut = '';
          notes = 'Approved Casual Leave';
        } else if (seedHash === 4 || seedHash === 19 || (offset === 1 && idx !== 2)) {
          // Overtime day (always ensure realistic current-month OT records!)
          if (offset === 1) {
            checkOut = shift?.code === 'MRN' ? '19:45' : shift?.code === 'FLD' ? '21:15' : idx === 0 ? '20:45' : '20:15';
            otApproved = idx === 0 || idx === 4;
            notes = idx === 0
              ? 'Month-start GST reconciliation & ledger closing OT'
              : idx === 1
              ? 'Urgent distributor order dispatch & billing support'
              : idx === 3
              ? 'Evening warehouse inventory stock-take & rack audit'
              : 'Extended client server deployment & testing';
          } else {
            checkOut = shift?.code === 'MRN' ? '19:30' : shift?.code === 'FLD' ? '21:15' : '20:45';
            otApproved = seedHash === 4;
            notes = 'Month-end closing & dispatch overtime';
          }
        }

        const metrics =
          checkIn && checkOut
            ? computeServerAttendanceMetrics({
                checkIn,
                checkOut,
                totalBreakMinutes: status === 'Half Day' ? 15 : 60,
                shift,
                policy: activePolicy,
                explicitStatus: status
              })
            : { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: status };

        recordsToInsert.push({
          employeeId: emp._id.toString(),
          employeeName: emp.name,
          employeeCode: emp.employeeCode,
          department: emp.department,
          date: dt,
          shiftId: shift?._id?.toString(),
          shiftName: shift?.name,
          status,
          checkIn: checkIn || undefined,
          checkOut: checkOut || undefined,
          totalBreakMinutes: metrics.totalBreakMinutes,
          workHours: metrics.workHours,
          lateMinutes: metrics.lateMinutes,
          earlyLeaveMinutes: metrics.earlyLeaveMinutes,
          overtimeHours: metrics.overtimeHours,
          overtimeApproved: metrics.overtimeHours > 0 ? otApproved : false,
          workMode,
          checkInMethod: method,
          location: workMode === 'Remote' ? 'Remote / WFH' : workMode === 'Field' ? 'Client Site Visit' : 'Head Office — Mumbai',
          notes: notes || undefined,
          markedBy: 'Biometric Sync'
        });
      }
    }

    if (recordsToInsert.length > 0) {
      await Attendance.insertMany(recordsToInsert, { ordered: false }).catch(() => {});
    }
  }

  // Ensure current month always has realistic Approved & Pending Overtime entries for Overtime Approval Queue
  const curMonthPrefix = toLocalIsoDate().slice(0, 7);
  const curMonthOtCount = await Attendance.countDocuments({
    date: new RegExp(`^${curMonthPrefix}`),
    overtimeHours: { $gt: 0 }
  });
  if (curMonthOtCount === 0 && allEmps.length > 0) {
    const activeEmps = allEmps.filter((e: any) => e.status === 'Active');
    const otDate = shiftIsoDate(toLocalIsoDate(), -1).startsWith(curMonthPrefix)
      ? shiftIsoDate(toLocalIsoDate(), -1)
      : toLocalIsoDate();
    for (let idx = 0; idx < Math.min(4, activeEmps.length); idx++) {
      const emp: any = activeEmps[idx];
      const shift = seededShifts.find((s) => s._id.toString() === emp.shiftId) || genShift;
      const checkIn = shift?.code === 'MRN' ? '07:55' : shift?.code === 'FLD' ? '09:55' : '09:25';
      const checkOut = shift?.code === 'MRN' ? '19:45' : shift?.code === 'FLD' ? '21:15' : idx === 0 ? '20:45' : '20:15';
      const metrics = computeServerAttendanceMetrics({
        checkIn,
        checkOut,
        totalBreakMinutes: 60,
        shift,
        policy: activePolicy,
        explicitStatus: 'Present'
      });
      await Attendance.findOneAndUpdate(
        { employeeId: emp._id.toString(), date: otDate },
        {
          $set: {
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeCode: emp.employeeCode,
            department: emp.department || 'Operations',
            date: otDate,
            shiftId: shift?._id?.toString(),
            shiftName: shift?.name || 'General Day Shift',
            status: 'Present',
            checkIn,
            checkOut,
            totalBreakMinutes: metrics.totalBreakMinutes,
            workHours: metrics.workHours,
            lateMinutes: metrics.lateMinutes,
            earlyLeaveMinutes: metrics.earlyLeaveMinutes,
            overtimeHours: metrics.overtimeHours,
            overtimeApproved: idx % 2 === 0,
            workMode: shift?.code === 'FLD' ? 'Field' : 'On-Site',
            checkInMethod: 'Biometric',
            location: 'Head Office — Mumbai',
            notes: idx % 2 === 0 ? 'Approved overtime for monthly closing & dispatch' : 'Pending manager review — extended evening shift',
            markedBy: 'Biometric Sync',
            updatedAt: new Date()
          }
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }
  }

  const leaveCount = await LeaveRequest.countDocuments();
  if ((leaveCount === 0 || forceReset) && allEmps.length >= 4) {
    const todayIso = toLocalIsoDate();
    await LeaveRequest.create([
      {
        employeeId: allEmps[0]._id.toString(),
        employeeName: allEmps[0].name,
        department: allEmps[0].department || 'Accounts',
        leaveType: 'Casual Leave',
        startDate: shiftIsoDate(todayIso, -12),
        endDate: shiftIsoDate(todayIso, -11),
        days: 2,
        isHalfDay: false,
        reason: 'Family function out of station',
        status: 'Approved',
        reviewedBy: 'Super Admin',
        reviewedAt: new Date(Date.now() - 13 * 86400000),
        reviewerNote: 'Approved — handover completed'
      },
      {
        employeeId: allEmps[2]._id.toString(),
        employeeName: allEmps[2].name,
        department: allEmps[2].department || 'Accounts',
        leaveType: 'Sick Leave',
        startDate: shiftIsoDate(todayIso, -6),
        endDate: shiftIsoDate(todayIso, -6),
        days: 1,
        isHalfDay: false,
        reason: 'Viral fever and medical rest',
        status: 'Approved',
        reviewedBy: 'Super Admin',
        reviewedAt: new Date(Date.now() - 6 * 86400000),
        reviewerNote: 'Take rest'
      },
      {
        employeeId: allEmps[1]._id.toString(),
        employeeName: allEmps[1].name,
        department: allEmps[1].department || 'Sales',
        leaveType: 'Earned Leave',
        startDate: shiftIsoDate(todayIso, 4),
        endDate: shiftIsoDate(todayIso, 6),
        days: 3,
        isHalfDay: false,
        reason: 'Planned annual family vacation',
        status: 'Pending'
      },
      {
        employeeId: allEmps[3]._id.toString(),
        employeeName: allEmps[3].name,
        department: allEmps[3].department || 'Warehouse',
        leaveType: 'Casual Leave',
        startDate: shiftIsoDate(todayIso, 2),
        endDate: shiftIsoDate(todayIso, 2),
        days: 0.5,
        isHalfDay: true,
        reason: 'Personal banking work in afternoon',
        status: 'Pending'
      }
    ]);
  }

  const regCount = await AttendanceRegularization.countDocuments();
  if ((regCount === 0 || forceReset) && allEmps.length >= 4) {
    const todayIso = toLocalIsoDate();
    await AttendanceRegularization.create([
      {
        employeeId: allEmps[3]._id.toString(),
        employeeName: allEmps[3].name,
        department: allEmps[3].department || 'Warehouse',
        date: shiftIsoDate(todayIso, -2),
        requestType: 'Missed Punch',
        requestedStatus: 'Present',
        requestedCheckIn: '08:02',
        requestedCheckOut: '17:12',
        reason: 'Biometric scanner offline during morning truck unloading',
        status: 'Pending'
      },
      {
        employeeId: allEmps[4]._id.toString(),
        employeeName: allEmps[4].name,
        department: allEmps[4].department || 'Field IT',
        date: shiftIsoDate(todayIso, -1),
        requestType: 'On-Duty / Field Visit',
        requestedStatus: 'On Duty',
        requestedCheckIn: '09:50',
        requestedCheckOut: '19:30',
        reason: 'Full-day server migration at Mehta Digital Solutions client site',
        status: 'Pending'
      }
    ]);
  }

  // Seed Enterprise Fleet Logs: Service & Repairs, Trips & Dispatch Sheets, Fuel & Mileage
  const allSeededVehicles = await Vehicle.find().lean();
  if (allSeededVehicles.length > 0) {
    const vByReg = new Map<string, any>(allSeededVehicles.map((v: any) => [String(v.registrationNumber), v]));
    const v1 = vByReg.get('MH-12-TR-4521') || allSeededVehicles[0];
    const v2 = vByReg.get('KL-07-CZ-8890') || allSeededVehicles[1] || v1;
    const v3 = vByReg.get('MH-04-DK-7104') || allSeededVehicles[2] || v1;
    const v4 = vByReg.get('KA-01-MN-3312') || allSeededVehicles[3] || v1;
    const v5 = vByReg.get('MH-01-EV-9055') || allSeededVehicles[4] || v1;
    const todayIsoFleet = toLocalIsoDate();

    const svcCount = await VehicleService.countDocuments();
    if (svcCount === 0 || forceReset) {
      await VehicleService.create([
        {
          vehicleId: v1._id.toString(),
          registrationNumber: v1.registrationNumber,
          vehicleName: v1.vehicleName,
          serviceType: 'Periodic Service',
          serviceDate: shiftIsoDate(todayIsoFleet, -22),
          odometerKm: 26800,
          nextServiceDate: shiftIsoDate(todayIsoFleet, 68),
          nextServiceOdometerKm: 32000,
          workshopName: 'Tata Commercial Authorized Motors, Pune',
          partsReplaced: 'Engine Oil 15W40, Oil Filter, Air Filter, Coolant Top-up',
          cost: 6450,
          billNumber: 'SRV-2026-104',
          status: 'Completed',
          notes: '10k km preventive maintenance & belt check'
        },
        {
          vehicleId: v2._id.toString(),
          registrationNumber: v2.registrationNumber,
          vehicleName: v2.vehicleName,
          serviceType: 'Tyre & Alignment',
          serviceDate: shiftIsoDate(todayIsoFleet, -40),
          odometerKm: 41800,
          nextServiceDate: shiftIsoDate(todayIsoFleet, 20),
          nextServiceOdometerKm: 45000,
          workshopName: 'Apollo Commercial Tyre Care, Kochi',
          partsReplaced: 'Rear Left Tyre Valve, 4-Wheel Alignment & Balancing',
          cost: 4200,
          billNumber: 'SRV-2026-089',
          status: 'Completed',
          notes: 'Next full oil service due at 45,000 km'
        },
        {
          vehicleId: v3._id.toString(),
          registrationNumber: v3.registrationNumber,
          vehicleName: v3.vehicleName,
          serviceType: 'Engine & Mechanical',
          serviceDate: shiftIsoDate(todayIsoFleet, -14),
          odometerKm: 75400,
          nextServiceDate: shiftIsoDate(todayIsoFleet, 76),
          nextServiceOdometerKm: 85000,
          workshopName: 'Eicher Highway Care Center, Bhiwandi',
          partsReplaced: 'Diesel Fuel Filter, Turbo Hose Clamp, Synthetic Engine Oil',
          cost: 12800,
          billNumber: 'SRV-2026-112',
          status: 'Completed',
          notes: 'Full highway readiness inspection cleared'
        },
        {
          vehicleId: v4._id.toString(),
          registrationNumber: v4.registrationNumber,
          vehicleName: v4.vehicleName,
          serviceType: 'Brake & Clutch',
          serviceDate: shiftIsoDate(todayIsoFleet, -1),
          odometerKm: 52340,
          nextServiceDate: shiftIsoDate(todayIsoFleet, 90),
          nextServiceOdometerKm: 60000,
          workshopName: 'Mahindra Commercial Workshop, Bengaluru',
          partsReplaced: 'Front Brake Pads, Clutch Plate Assembly & Flywheel Skimming',
          cost: 15900,
          billNumber: 'SRV-2026-129',
          status: 'In Progress',
          notes: 'Vehicle under workshop bay — road test pending'
        },
        {
          vehicleId: v5._id.toString(),
          registrationNumber: v5.registrationNumber,
          vehicleName: v5.vehicleName,
          serviceType: 'Inspection & Fitness',
          serviceDate: shiftIsoDate(todayIsoFleet, 7),
          odometerKm: 11280,
          nextServiceDate: shiftIsoDate(todayIsoFleet, 72),
          nextServiceOdometerKm: 16000,
          workshopName: 'CNG Kit Safety & Periodic Center, Mumbai',
          partsReplaced: 'CNG Cylinder Valve Leak Check & Injector Cleaning',
          cost: 3200,
          billNumber: 'SCH-2026-135',
          status: 'Scheduled',
          notes: 'Upcoming scheduled CNG safety check'
        }
      ]);
    }

    const tripCount = await VehicleTrip.countDocuments();
    if (tripCount === 0 || forceReset) {
      await VehicleTrip.create([
        {
          tripNumber: 'TRP-2026-041',
          vehicleId: v1._id.toString(),
          registrationNumber: v1.registrationNumber,
          vehicleName: v1.vehicleName,
          driverName: 'Suresh Jadhav',
          driverPhone: '9822114455',
          origin: 'Pune Chakan Hub',
          destination: 'Nashik MIDC Client Depot',
          departureDate: todayIsoFleet,
          startOdometerKm: 28240,
          distanceKm: 210,
          cargoDescription: '42 Cartons POS Thermal Printers & Network Switches',
          invoiceRef: 'INV-2026-0011',
          freightRevenue: 14500,
          tripExpense: 1850,
          status: 'In Transit',
          notes: 'En route via NH-60 — ETA evening'
        },
        {
          tripNumber: 'TRP-2026-040',
          vehicleId: v3._id.toString(),
          registrationNumber: v3.registrationNumber,
          vehicleName: v3.vehicleName,
          driverName: 'Rajesh Shinde',
          driverPhone: '9765332211',
          origin: 'Mumbai Bhiwandi Warehouse',
          destination: 'Surat Textile & Tech Park',
          departureDate: shiftIsoDate(todayIsoFleet, -3),
          returnDate: shiftIsoDate(todayIsoFleet, -2),
          startOdometerKm: 76310,
          endOdometerKm: 76890,
          distanceKm: 580,
          cargoDescription: '18 Pallets UPS Backups & Rack Servers',
          invoiceRef: 'INV-2026-0008',
          freightRevenue: 28400,
          tripExpense: 4100,
          status: 'Completed',
          notes: 'POD signed by Deccan Logistics Hub'
        },
        {
          tripNumber: 'TRP-2026-039',
          vehicleId: v2._id.toString(),
          registrationNumber: v2.registrationNumber,
          vehicleName: v2.vehicleName,
          driverName: 'Manoj Nair',
          driverPhone: '9847001122',
          origin: 'Main Warehouse Hub',
          destination: 'Kottayam Retail Cluster',
          departureDate: shiftIsoDate(todayIsoFleet, -6),
          returnDate: shiftIsoDate(todayIsoFleet, -5),
          startOdometerKm: 43800,
          endOdometerKm: 44120,
          distanceKm: 320,
          cargoDescription: 'Barcode Scanners, Laptops & Accessories',
          invoiceRef: 'INV-2026-0006',
          freightRevenue: 16200,
          tripExpense: 2150,
          status: 'Completed',
          notes: 'Delivered on time without shortages'
        },
        {
          tripNumber: 'TRP-2026-038',
          vehicleId: v5._id.toString(),
          registrationNumber: v5.registrationNumber,
          vehicleName: v5.vehicleName,
          driverName: 'Deepak Sawant',
          driverPhone: '9892556677',
          origin: 'Head Office Mumbai',
          destination: 'Navi Mumbai Vashi Infotech',
          departureDate: shiftIsoDate(todayIsoFleet, 1),
          startOdometerKm: 11280,
          distanceKm: 76,
          cargoDescription: 'Office Monitors & Docking Stations Batch #19',
          invoiceRef: 'INV-2026-0012',
          freightRevenue: 6800,
          tripExpense: 650,
          status: 'Scheduled',
          notes: 'Morning 08:30 AM loading dock bay #2'
        }
      ]);
    }

    const fuelCount = await VehicleFuel.countDocuments();
    if (fuelCount === 0 || forceReset) {
      await VehicleFuel.create([
        {
          vehicleId: v1._id.toString(),
          registrationNumber: v1.registrationNumber,
          vehicleName: v1.vehicleName,
          date: shiftIsoDate(todayIsoFleet, -1),
          stationName: 'HPCL Highway Plaza, Chakan',
          fuelType: 'Diesel',
          litres: 32.5,
          ratePerLitre: 94.2,
          totalCost: 3061.5,
          odometerKm: 28240,
          previousOdometerKm: 27710,
          mileageKmpl: 16.3,
          fullTank: true,
          paymentRef: 'UPI-HP-99210',
          notes: 'Filled prior to Pune–Nashik trip'
        },
        {
          vehicleId: v3._id.toString(),
          registrationNumber: v3.registrationNumber,
          vehicleName: v3.vehicleName,
          date: shiftIsoDate(todayIsoFleet, -3),
          stationName: 'IndianOil Coco Pump, Bhiwandi',
          fuelType: 'Diesel',
          litres: 68,
          ratePerLitre: 93.8,
          totalCost: 6378.4,
          odometerKm: 76310,
          previousOdometerKm: 75700,
          mileageKmpl: 9.0,
          fullTank: true,
          paymentRef: 'FASTAG-IOC-4412',
          notes: 'Surat trunk route full-tank fill'
        },
        {
          vehicleId: v2._id.toString(),
          registrationNumber: v2.registrationNumber,
          vehicleName: v2.vehicleName,
          date: shiftIsoDate(todayIsoFleet, -6),
          stationName: 'BPCL Express Fuel, Kochi',
          fuelType: 'Diesel',
          litres: 28,
          ratePerLitre: 95.1,
          totalCost: 2662.8,
          odometerKm: 43800,
          previousOdometerKm: 43390,
          mileageKmpl: 14.6,
          fullTank: true,
          paymentRef: 'CASH-BP-1092',
          notes: 'Monthly efficiency within spec'
        },
        {
          vehicleId: v5._id.toString(),
          registrationNumber: v5.registrationNumber,
          vehicleName: v5.vehicleName,
          date: shiftIsoDate(todayIsoFleet, -8),
          stationName: 'Mahanagar Gas CNG Pump, Andheri',
          fuelType: 'CNG',
          litres: 14.2,
          ratePerLitre: 79.5,
          totalCost: 1128.9,
          odometerKm: 11210,
          previousOdometerKm: 10910,
          mileageKmpl: 21.1,
          fullTank: true,
          paymentRef: 'UPI-MGL-7821',
          notes: 'Best cost/km van in fleet'
        }
      ]);
    }
  }

  // Migrate existing persisted users from legacy ['ALL'] bug when not explicitly Business Owner / Custom
  if (!forceReset && userCount > 0) {
    const allUsers = await User.find();
    for (const u of allUsers) {
      if (u.role !== 'Business Owner' && !u.useCustomPermissions && Array.isArray(u.permissions) && u.permissions.includes('ALL')) {
        u.permissions = getDefaultPermissionsForRole(u.role);
        await u.save();
      }
    }
  }
}

// ----------------------------------------------------
// Auth Routes
// ----------------------------------------------------
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) return res.status(400).json({ error: 'User already exists with this email' });

    await ensureDefaultRoles();
    const userCount = await User.countDocuments();
    // Prevent public privilege escalation when accounts already exist
    const safeRole = userCount === 0 ? 'Business Owner' : role === 'Viewer' || role === 'Sales Staff' ? role : 'Sales Staff';
    const roleDoc: any = await Role.findOne({ name: safeRole }).lean();
    const rolePerms = roleDoc ? normalizePermissionList(roleDoc.permissions) : getDefaultPermissionsForRole(safeRole);

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: safeRole,
      useCustomPermissions: false,
      permissions: rolePerms
    });

    await logAudit(req, 'CREATE', 'User', user._id.toString(), { name, email, role: safeRole });
    res.status(201).json({ message: 'User registered successfully', userId: user._id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user: any = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });
    if (user.isActive === false) return res.status(401).json({ error: 'Account deactivated — contact Business Owner' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Invalid email or password' });

    await ensureDefaultRoles();
    const authCtx = await resolveUserAuthContext(user);

    const accessToken = jwt.sign(
      { userId: user._id, email: user.email, role: user.role, name: user.name, permissions: authCtx.permissions },
      JWT_SECRET,
      { expiresIn: '1d' }
    );
    const refreshToken = jwt.sign({ userId: user._id }, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    user.refreshToken = refreshToken;
    await user.save();

    await logAudit(req, 'LOGIN', 'User', user._id.toString(), { email: user.email, role: user.role });

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        useCustomPermissions: authCtx.useCustomPermissions,
        permissions: authCtx.permissions
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ error: 'Refresh token required' });

    jwt.verify(refreshToken, JWT_REFRESH_SECRET, async (err: any, payload: any) => {
      if (err) return res.status(401).json({ error: 'Invalid refresh token' });
      const user: any = await User.findById(payload.userId);
      if (!user || user.isActive === false || user.refreshToken !== refreshToken) {
        return res.status(401).json({ error: 'Session expired or account inactive' });
      }

      const authCtx = await resolveUserAuthContext(user);
      const accessToken = jwt.sign(
        { userId: user._id, email: user.email, role: user.role, name: user.name, permissions: authCtx.permissions },
        JWT_SECRET,
        { expiresIn: '1d' }
      );
      res.json({ accessToken });
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const u = (req as any).user;
    const roleDoc = await Role.findOne({ name: u.role }).lean();
    res.json({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      useCustomPermissions: Boolean(u.useCustomPermissions),
      permissions: u.permissions,
      roleDetails: roleDoc || DEFAULT_ROLES.find((r) => r.name === u.role) || null
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Global Search & Dashboard Stats
// ----------------------------------------------------
app.get('/api/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const u = (req as any).user;

    const [customers, suppliers, products, services, sales, purchases, employees] = await Promise.all([
      hasPermission(u, 'customers', 'view') ? Customer.find({ $or: [{ name: rx }, { phone: rx }, { email: rx }] }).limit(4).lean() : [],
      hasPermission(u, 'suppliers', 'view') ? Supplier.find({ $or: [{ name: rx }, { phone: rx }] }).limit(4).lean() : [],
      hasPermission(u, 'products', 'view') ? Product.find({ $or: [{ name: rx }, { code: rx }, { category: rx }] }).limit(4).lean() : [],
      hasPermission(u, 'services', 'view') ? Service.find({ $or: [{ name: rx }, { code: rx }] }).limit(3).lean() : [],
      hasPermission(u, 'sales', 'view') ? Sale.find({ $or: [{ invoiceNumber: rx }, { customerName: rx }] }).limit(4).lean() : [],
      hasPermission(u, 'purchases', 'view') ? Purchase.find({ $or: [{ purchaseInvoiceNumber: rx }, { supplierName: rx }] }).limit(4).lean() : [],
      hasPermission(u, 'staff', 'view') ? Employee.find({ $or: [{ name: rx }, { designation: rx }] }).limit(3).lean() : []
    ]);

    const results = [
      ...sales.map((s: any) => ({ id: s._id, title: s.invoiceNumber, subtitle: `${s.customerName} • ₹${s.grandTotal.toLocaleString('en-IN')}`, module: 'sales', badge: 'Sale' })),
      ...purchases.map((p: any) => ({ id: p._id, title: p.purchaseInvoiceNumber, subtitle: `${p.supplierName} • ₹${p.grandTotal.toLocaleString('en-IN')}`, module: 'purchases', badge: 'Purchase' })),
      ...customers.map((c: any) => ({ id: c._id, title: c.name, subtitle: `${c.phone} • ${c.customerType}`, module: 'customers', badge: 'Customer' })),
      ...suppliers.map((s: any) => ({ id: s._id, title: s.name, subtitle: `${s.phone} • ${s.state || 'India'}`, module: 'suppliers', badge: 'Supplier' })),
      ...products.map((p: any) => ({ id: p._id, title: p.name, subtitle: `${p.code} • Stock: ${p.currentStock} ${p.unit}`, module: 'products', badge: 'Product' })),
      ...services.map((s: any) => ({ id: s._id, title: s.name, subtitle: `${s.code} • ₹${s.price}`, module: 'services', badge: 'Service' })),
      ...employees.map((e: any) => ({ id: e._id, title: e.name, subtitle: `${e.designation} • ${e.phone}`, module: 'staff', badge: 'Staff' }))
    ];
    res.json(results);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard/stats', authenticateToken, requireAnyPermission([['dashboard', 'view'], ['reports', 'view']]), async (req: Request, res: Response) => {
  try {
    const caller = (req as any).user;
    const canSales = hasPermission(caller, 'sales', 'view');
    const canPurchases = hasPermission(caller, 'purchases', 'view');
    const canFinance = hasPermission(caller, 'reports', 'view');
    const canExpenses = hasPermission(caller, 'expenses', 'view');
    const canAccounts = hasPermission(caller, 'accounts', 'view');
    const canCustomers = hasPermission(caller, 'customers', 'view');
    const canSuppliers = hasPermission(caller, 'suppliers', 'view');
    const canProducts = hasAnyPermission(caller, [['products', 'view'], ['inventory', 'view']]);
    const canFleet = hasPermission(caller, 'vehicles', 'view');
    const canTeamAtt = isAttendanceTeamScope(caller);
    const canStaffView = hasPermission(caller, 'staff', 'view');

    const [
      totalSalesAgg,
      totalPurchasesAgg,
      totalExpensesAgg,
      totalIncomesAgg,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      lowStockList,
      unpaidSalesCount,
      pendingSalariesCount,
      custBalanceAgg,
      suppBalanceAgg,
      accounts,
      recentSales,
      recentPurchases,
      monthlySales,
      activeEmployeesCount,
      todayAttendanceDocs,
      pendingLeavesCount,
      pendingRegularizationsCount,
      allVehicles,
      activeTripsCount,
      openServicesCount
    ] = await Promise.all([
      canSales || canFinance ? Sale.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]) : [],
      canPurchases || canFinance ? Purchase.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]) : [],
      canFinance || canExpenses ? Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]) : [],
      canFinance ? Income.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]) : [],
      canCustomers ? Customer.countDocuments() : 0,
      canSuppliers ? Supplier.countDocuments() : 0,
      canProducts ? Product.countDocuments() : 0,
      canProducts ? Product.find({ $expr: { $lte: ['$currentStock', '$minimumStock'] } }).limit(10) : [],
      canSales ? Sale.countDocuments({ paymentStatus: { $ne: 'Paid' } }) : 0,
      canStaffView ? Salary.countDocuments({ status: 'Pending' }) : 0,
      canSales || canCustomers || canFinance ? Customer.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]) : [],
      canPurchases || canSuppliers || canFinance ? Supplier.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]) : [],
      canAccounts ? Account.find() : [],
      canSales ? Sale.find().sort({ invoiceDate: -1, createdAt: -1 }).limit(6) : [],
      canPurchases ? Purchase.find().sort({ purchaseDate: -1, createdAt: -1 }).limit(6) : [],
      canSales ? Sale.aggregate([
        { $match: { invoiceDate: { $ne: null } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$invoiceDate' } },
            totalSales: { $sum: '$grandTotal' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: -1 } },
        { $limit: 6 },
        { $sort: { _id: 1 } }
      ]) : [],
      canTeamAtt ? Employee.countDocuments({ status: 'Active' }) : 0,
      canTeamAtt ? Attendance.find({ date: toLocalIsoDate() }).lean() : [],
      canTeamAtt ? LeaveRequest.countDocuments({ status: 'Pending' }) : 0,
      canTeamAtt ? AttendanceRegularization.countDocuments({ status: 'Pending' }) : 0,
      canFleet ? Vehicle.find().select('status').lean() : [],
      canFleet ? VehicleTrip.countDocuments({ status: { $in: ['In Transit', 'Scheduled'] } }) : 0,
      canFleet ? VehicleService.countDocuments({ status: { $ne: 'Completed' } }) : 0
    ]);

    const todayStr = toLocalIsoDate();
    const attCounts = {
      present: 0, late: 0, wfh: 0, halfDay: 0, onLeave: 0, absent: 0, onDuty: 0, holiday: 0, weekOff: 0
    };
    for (const r of todayAttendanceDocs as any[]) {
      if (r.status === 'Present') attCounts.present++;
      else if (r.status === 'Late') attCounts.late++;
      else if (r.status === 'WFH') attCounts.wfh++;
      else if (r.status === 'Half Day') attCounts.halfDay++;
      else if (r.status === 'On Leave') attCounts.onLeave++;
      else if (r.status === 'Absent') attCounts.absent++;
      else if (r.status === 'On Duty') attCounts.onDuty++;
      else if (r.status === 'Holiday') attCounts.holiday++;
      else if (r.status === 'Week Off') attCounts.weekOff++;
    }
    const markedToday = todayAttendanceDocs.length;
    const unmarkedToday = canTeamAtt ? Math.max(0, activeEmployeesCount - markedToday) : 0;
    const inToday = attCounts.present + attCounts.late + attCounts.wfh + attCounts.onDuty + attCounts.halfDay * 0.5;
    const attendanceRate = canTeamAtt && activeEmployeesCount > 0 ? Math.round((inToday / activeEmployeesCount) * 1000) / 10 : 0;

    const cashInHand = (accounts as any[]).filter(a => a.accountType === 'Cash').reduce((sum, a) => sum + a.balance, 0);
    const bankBalance = (accounts as any[]).filter(a => a.accountType === 'Bank').reduce((sum, a) => sum + a.balance, 0);
    const onlineBalance = (accounts as any[]).filter(a => a.accountType === 'UPI' || a.accountType === 'Online').reduce((sum, a) => sum + a.balance, 0);

    const totalSalesAmount = (totalSalesAgg as any[])[0]?.total || 0;
    const totalPurchasesAmount = (totalPurchasesAgg as any[])[0]?.total || 0;
    const totalExpenseAmount = (totalExpensesAgg as any[])[0]?.total || 0;
    const totalIncomeAmount = (totalIncomesAgg as any[])[0]?.total || 0;
    const grossProfit = canFinance ? totalSalesAmount - totalPurchasesAmount : 0;
    const netProfit = canFinance ? grossProfit + totalIncomeAmount - totalExpenseAmount : 0;

    res.json({
      totalSales: totalSalesAmount,
      totalPurchases: totalPurchasesAmount,
      totalRevenue: canFinance || canSales ? totalSalesAmount + totalIncomeAmount : 0,
      totalExpenses: totalExpenseAmount,
      grossProfit,
      netProfit,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      lowStockProducts: lowStockList.length,
      lowStockList,
      unpaidSalesCount,
      pendingSalariesCount,
      pendingLeavesCount,
      pendingRegularizationsCount,
      attendanceToday: canTeamAtt
        ? {
            date: todayStr,
            totalActive: activeEmployeesCount,
            ...attCounts,
            unmarked: unmarkedToday,
            attendanceRate
          }
        : undefined,
      fleetSummary: canFleet
        ? {
            totalVehicles: (allVehicles as any[]).length,
            active: (allVehicles as any[]).filter((v) => v.status === 'Active').length,
            onTrip: (allVehicles as any[]).filter((v) => v.status === 'On Trip').length,
            maintenance: (allVehicles as any[]).filter((v) => v.status === 'Under Maintenance').length,
            activeTrips: activeTripsCount,
            openServices: openServicesCount
          }
        : undefined,
      customerOutstanding: (custBalanceAgg as any[])[0]?.total || 0,
      supplierOutstanding: (suppBalanceAgg as any[])[0]?.total || 0,
      cashInHand,
      bankBalance,
      onlinePaymentBalance: onlineBalance,
      recentSales,
      recentPurchases,
      monthlySales
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Roles & Permissions Management (RBAC)
// ----------------------------------------------------
app.get('/api/roles/catalog', authenticateToken, (_req, res) => {
  res.json(PERMISSION_MODULES);
});

app.get('/api/roles', authenticateToken, requireAnyPermission([['team-users', 'view'], ['settings', 'view']]), async (_req, res) => {
  try {
    await ensureDefaultRoles();
    const [roles, users] = await Promise.all([
      Role.find().sort({ level: -1, name: 1 }).lean(),
      User.find().select('role').lean()
    ]);
    const counts = new Map<string, number>();
    for (const u of users as any[]) {
      counts.set(u.role, (counts.get(u.role) || 0) + 1);
    }
    res.json(roles.map((r: any) => ({ ...r, userCount: counts.get(r.name) || 0 })));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

app.post('/api/roles', authenticateToken, requirePermission('team-users', 'manage'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Role name is required' });
    const existing = await Role.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (existing) return res.status(400).json({ error: `Role "${name}" already exists` });

    const permissions = normalizePermissionList(req.body.permissions);
    const created = await Role.create({
      name,
      description: String(req.body.description || '').trim(),
      color: req.body.color || 'indigo',
      level: Number(req.body.level ?? 45),
      isSystem: false,
      permissions
    });
    await logAudit(req, 'CREATE', 'Role', created._id.toString(), { name: created.name, count: permissions.length });
    res.status(201).json({ ...created.toObject(), userCount: 0 });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.put('/api/roles/:id', authenticateToken, requirePermission('team-users', 'manage'), async (req, res) => {
  try {
    const roleDoc: any = await Role.findById(req.params.id);
    if (!roleDoc) return res.status(404).json({ error: 'Role not found' });

    const oldName = roleDoc.name;
    const isOwnerRole = oldName === 'Business Owner';

    if (isOwnerRole && req.body.name && req.body.name.trim() !== 'Business Owner') {
      return res.status(400).json({ error: 'Cannot rename the Business Owner role' });
    }

    const nextName = !isOwnerRole && !roleDoc.isSystem && req.body.name ? String(req.body.name).trim() : oldName;
    if (nextName !== oldName) {
      const dup = await Role.findOne({ _id: { $ne: roleDoc._id }, name: new RegExp(`^${nextName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      if (dup) return res.status(400).json({ error: `Role "${nextName}" already exists` });
    }

    const nextPermissions = isOwnerRole
      ? ['ALL']
      : req.body.permissions !== undefined
      ? normalizePermissionList(req.body.permissions)
      : roleDoc.permissions;

    roleDoc.name = nextName;
    if (req.body.description !== undefined) roleDoc.description = String(req.body.description).trim();
    if (req.body.color !== undefined) roleDoc.color = req.body.color;
    if (req.body.level !== undefined) roleDoc.level = Number(req.body.level);
    roleDoc.permissions = nextPermissions;
    roleDoc.updatedAt = new Date();
    await roleDoc.save();

    if (nextName !== oldName) {
      await User.updateMany({ role: oldName }, { $set: { role: nextName } });
    }
    await User.updateMany(
      { role: nextName, useCustomPermissions: { $ne: true } },
      { $set: { permissions: nextPermissions } }
    );

    const userCount = await User.countDocuments({ role: nextName });
    await logAudit(req, 'UPDATE', 'Role', roleDoc._id.toString(), { name: nextName, permissionCount: nextPermissions.length });
    res.json({ ...roleDoc.toObject(), userCount });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.delete('/api/roles/:id', authenticateToken, requirePermission('team-users', 'manage'), async (req, res) => {
  try {
    const roleDoc: any = await Role.findById(req.params.id);
    if (!roleDoc) return res.status(404).json({ error: 'Role not found' });
    if (roleDoc.isSystem || roleDoc.name === 'Business Owner') {
      return res.status(400).json({ error: 'Built-in system roles cannot be deleted' });
    }
    const assignedCount = await User.countDocuments({ role: roleDoc.name });
    if (assignedCount > 0) {
      return res.status(400).json({ error: `Cannot delete role "${roleDoc.name}": ${assignedCount} user(s) still assigned to it` });
    }
    await Role.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Role', req.params.id, { name: roleDoc.name });
    res.json({ message: 'Custom role deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/api/roles/reset', authenticateToken, requirePermission('team-users', 'manage'), async (req, res) => {
  try {
    for (const def of DEFAULT_ROLES) {
      await Role.findOneAndUpdate(
        { name: def.name },
        {
          $set: {
            description: def.description,
            color: def.color,
            level: def.level,
            isSystem: true,
            permissions: def.permissions,
            updatedAt: new Date()
          }
        },
        { upsert: true }
      );
      await User.updateMany(
        { role: def.name, useCustomPermissions: { $ne: true } },
        { $set: { permissions: def.permissions } }
      );
    }
    await logAudit(req, 'UPDATE', 'Role', 'SYSTEM_RESET', { message: 'Restored default permissions on system roles' });
    const roles = await Role.find().sort({ level: -1, name: 1 }).lean();
    res.json(roles);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ----------------------------------------------------
// Users CRUD (Team Management & RBAC Assignment)
// ----------------------------------------------------
app.get('/api/users', authenticateToken, requirePermission('team-users', 'view'), async (_req, res) => {
  const [users, roles] = await Promise.all([
    User.find().select('-password -refreshToken').sort({ createdAt: -1 }).lean(),
    Role.find().lean()
  ]);
  const catalog = roles.length > 0 ? (roles as any[]) : DEFAULT_ROLES;
  res.json(
    users.map((u: any) => ({
      ...u,
      permissions: resolveEffectivePermissions(u, catalog)
    }))
  );
});

app.post('/api/users', authenticateToken, requirePermission('team-users', 'create'), async (req, res) => {
  try {
    const caller = (req as any).user;
    const { name, email, password, role, isActive, useCustomPermissions, permissions } = req.body;
    const targetRole = String(role || 'Sales Staff').trim();

    if (targetRole === 'Business Owner' && caller.role !== 'Business Owner') {
      return res.status(403).json({ error: 'Only a Business Owner can create another Business Owner account' });
    }

    const existing = await User.findOne({ email: (email || '').toLowerCase().trim() });
    if (existing) return res.status(400).json({ error: 'Email already in use' });

    const roleDoc: any = await Role.findOne({ name: targetRole }).lean();
    const rolePerms = roleDoc ? normalizePermissionList(roleDoc.permissions) : getDefaultPermissionsForRole(targetRole);
    const canOverride = Boolean(useCustomPermissions) && hasPermission(caller, 'team-users', 'manage') && targetRole !== 'Business Owner';
    const effectivePerms = targetRole === 'Business Owner' ? ['ALL'] : canOverride ? normalizePermissionList(permissions) : rolePerms;

    const hashedPassword = await bcrypt.hash(password || 'user123', 10);
    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: targetRole,
      isActive: isActive !== undefined ? isActive : true,
      useCustomPermissions: canOverride,
      permissions: effectivePerms
    });
    await logAudit(req, 'CREATE', 'User', user._id.toString(), { name, email, role: targetRole, useCustomPermissions: canOverride });
    const obj = user.toObject();
    delete (obj as any).password;
    delete (obj as any).refreshToken;
    res.status(201).json(obj);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.put('/api/users/:id', authenticateToken, requirePermission('team-users', 'edit'), async (req, res) => {
  try {
    const caller = (req as any).user;
    const existing: any = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'User not found' });

    const nextRole = req.body.role !== undefined ? String(req.body.role).trim() : existing.role;
    if ((existing.role === 'Business Owner' || nextRole === 'Business Owner') && caller.role !== 'Business Owner') {
      return res.status(403).json({ error: 'Only a Business Owner can modify or assign the Business Owner role' });
    }

    const isSelf = String(caller.userId) === String(req.params.id);
    if (isSelf && req.body.isActive === false) {
      return res.status(400).json({ error: 'You cannot deactivate your own currently signed-in account' });
    }
    if (existing.role === 'Business Owner' && (nextRole !== 'Business Owner' || req.body.isActive === false)) {
      const activeOwners = await User.countDocuments({ role: 'Business Owner', isActive: true, _id: { $ne: existing._id } });
      if (activeOwners === 0) {
        return res.status(400).json({ error: 'At least one active Business Owner account must remain' });
      }
    }

    const update: any = {
      name: req.body.name,
      email: req.body.email?.toLowerCase().trim(),
      role: nextRole,
      isActive: req.body.isActive
    };

    const roleDoc: any = await Role.findOne({ name: nextRole }).lean();
    const rolePerms = roleDoc ? normalizePermissionList(roleDoc.permissions) : getDefaultPermissionsForRole(nextRole);

    if (nextRole === 'Business Owner') {
      update.useCustomPermissions = false;
      update.permissions = ['ALL'];
    } else if (req.body.useCustomPermissions !== undefined || req.body.permissions !== undefined) {
      if (!hasPermission(caller, 'team-users', 'manage')) {
        return res.status(403).json({ error: 'Managing custom per-user permissions requires Team Manage Role permission' });
      }
      const nextCustom = Boolean(req.body.useCustomPermissions ?? existing.useCustomPermissions);
      update.useCustomPermissions = nextCustom;
      update.permissions = nextCustom ? normalizePermissionList(req.body.permissions ?? existing.permissions) : rolePerms;
    } else if (req.body.role !== undefined && !existing.useCustomPermissions) {
      update.permissions = rolePerms;
    }

    if (req.body.password && req.body.password.trim()) {
      update.password = await bcrypt.hash(req.body.password, 10);
    }
    Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);
    const user: any = await User.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' }).select('-password -refreshToken').lean();
    if (!user) return res.status(404).json({ error: 'User not found' });

    const resolved = await resolveUserAuthContext(user);
    await logAudit(req, 'UPDATE', 'User', req.params.id, { name: update.name || user.name, role: user.role, isActive: user.isActive, useCustomPermissions: user.useCustomPermissions });
    res.json({ ...user, permissions: resolved.permissions });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.delete('/api/users/:id', authenticateToken, requirePermission('team-users', 'delete'), async (req, res) => {
  try {
    const caller = (req as any).user;
    if (String(caller.userId) === String(req.params.id)) {
      return res.status(400).json({ error: 'You cannot delete the currently signed-in account' });
    }
    const target: any = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role === 'Business Owner') {
      if (caller.role !== 'Business Owner') {
        return res.status(403).json({ error: 'Only a Business Owner can remove a Business Owner account' });
      }
      const otherOwners = await User.countDocuments({ role: 'Business Owner', isActive: true, _id: { $ne: target._id } });
      if (otherOwners === 0) {
        return res.status(400).json({ error: 'Cannot delete the last active Business Owner account' });
      }
    }
    await User.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'User', req.params.id, { name: target.name, email: target.email });
    res.json({ message: 'User deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Customers CRUD
// ----------------------------------------------------
app.get('/api/customers', authenticateToken, requireAnyPermission([['customers', 'view'], ['sales', 'view'], ['payments', 'view']]), async (req, res) => {
  res.json(await Customer.find().sort({ createdAt: -1 }));
});
app.post('/api/customers', authenticateToken, requirePermission('customers', 'create'), async (req, res) => {
  try {
    const payload = {
      ...req.body,
      openingBalance: Number(req.body.openingBalance || 0),
      currentBalance: req.body.currentBalance !== undefined ? Number(req.body.currentBalance) : Number(req.body.openingBalance || 0)
    };
    const item = await Customer.create(payload);
    await logAudit(req, 'CREATE', 'Customer', item._id.toString(), { name: item.name, phone: item.phone });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/customers/:id', authenticateToken, requirePermission('customers', 'edit'), async (req, res) => {
  try {
    const item = await Customer.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Customer not found' });
    await logAudit(req, 'UPDATE', 'Customer', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/customers/:id', authenticateToken, requirePermission('customers', 'delete'), async (req, res) => {
  try {
    await Customer.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Customer', req.params.id);
    res.json({ message: 'Customer deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Suppliers CRUD
// ----------------------------------------------------
app.get('/api/suppliers', authenticateToken, requireAnyPermission([['suppliers', 'view'], ['purchases', 'view'], ['payments', 'view'], ['vehicles', 'view']]), async (req, res) => {
  res.json(await Supplier.find().sort({ createdAt: -1 }));
});
app.post('/api/suppliers', authenticateToken, requirePermission('suppliers', 'create'), async (req, res) => {
  try {
    const payload = {
      ...req.body,
      openingBalance: Number(req.body.openingBalance || 0),
      currentBalance: req.body.currentBalance !== undefined ? Number(req.body.currentBalance) : Number(req.body.openingBalance || 0)
    };
    const item = await Supplier.create(payload);
    await logAudit(req, 'CREATE', 'Supplier', item._id.toString(), { name: item.name });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/suppliers/:id', authenticateToken, requirePermission('suppliers', 'edit'), async (req, res) => {
  try {
    const item = await Supplier.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Supplier not found' });
    await logAudit(req, 'UPDATE', 'Supplier', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/suppliers/:id', authenticateToken, requirePermission('suppliers', 'delete'), async (req, res) => {
  try {
    await Supplier.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Supplier', req.params.id);
    res.json({ message: 'Supplier deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Categories & Brands CRUD
// ----------------------------------------------------
app.get('/api/categories', authenticateToken, requireAnyPermission([['products', 'view'], ['sales', 'view'], ['inventory', 'view']]), async (req, res) => { res.json(await Category.find().sort({ name: 1 })); });
app.post('/api/categories', authenticateToken, requirePermission('products', 'create'), async (req, res) => {
  try { res.status(201).json(await Category.create(req.body)); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/categories/:id', authenticateToken, requirePermission('products', 'delete'), async (req, res) => {
  try { await Category.findByIdAndDelete(req.params.id); res.json({ message: 'Category deleted' }); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/brands', authenticateToken, requireAnyPermission([['products', 'view'], ['sales', 'view'], ['inventory', 'view']]), async (req, res) => { res.json(await Brand.find().sort({ name: 1 })); });
app.post('/api/brands', authenticateToken, requirePermission('products', 'create'), async (req, res) => {
  try { res.status(201).json(await Brand.create(req.body)); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/brands/:id', authenticateToken, requirePermission('products', 'delete'), async (req, res) => {
  try { await Brand.findByIdAndDelete(req.params.id); res.json({ message: 'Brand deleted' }); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Products CRUD
// ----------------------------------------------------
app.get('/api/products', authenticateToken, requireAnyPermission([['products', 'view'], ['sales', 'view'], ['purchases', 'view'], ['inventory', 'view']]), async (req, res) => {
  res.json(await Product.find().sort({ createdAt: -1 }));
});
app.post('/api/products', authenticateToken, requirePermission('products', 'create'), async (req, res) => {
  try {
    const opening = Number(req.body.openingStock || 0);
    const data = {
      ...req.body,
      openingStock: opening,
      currentStock: req.body.currentStock !== undefined ? Number(req.body.currentStock) : opening
    };
    const item = await Product.create(data);
    if (item.currentStock > 0) {
      await StockMovement.create({
        productId: item._id,
        productName: item.name,
        type: 'Opening',
        quantity: item.currentStock,
        referenceNumber: item.code,
        notes: 'Opening Stock Entry'
      });
    }
    await logAudit(req, 'CREATE', 'Product', item._id.toString(), { name: item.name, code: item.code });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/products/:id', authenticateToken, requirePermission('products', 'edit'), async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const oldStock = existing.currentStock;
    const item = await Product.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (item && req.body.currentStock !== undefined && Number(req.body.currentStock) !== oldStock) {
      const diff = Number(req.body.currentStock) - oldStock;
      await StockMovement.create({
        productId: item._id,
        productName: item.name,
        type: 'Adjustment',
        quantity: diff,
        referenceNumber: item.code,
        notes: 'Direct product stock update'
      });
    }
    await logAudit(req, 'UPDATE', 'Product', req.params.id, { name: item?.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/products/:id', authenticateToken, requirePermission('products', 'delete'), async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Product', req.params.id);
    res.json({ message: 'Product deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Services CRUD
// ----------------------------------------------------
app.get('/api/services', authenticateToken, requireAnyPermission([['services', 'view'], ['sales', 'view']]), async (req, res) => {
  res.json(await Service.find().sort({ createdAt: -1 }));
});
app.post('/api/services', authenticateToken, requirePermission('services', 'create'), async (req, res) => {
  try {
    const item = await Service.create(req.body);
    await logAudit(req, 'CREATE', 'Service', item._id.toString(), { name: item.name, code: item.code });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/services/:id', authenticateToken, requirePermission('services', 'edit'), async (req, res) => {
  try {
    const item = await Service.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Service not found' });
    await logAudit(req, 'UPDATE', 'Service', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/services/:id', authenticateToken, requirePermission('services', 'delete'), async (req, res) => {
  try {
    await Service.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Service', req.params.id);
    res.json({ message: 'Service deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Sales CRUD (Standalone MongoDB Safe)
// ----------------------------------------------------
app.get('/api/sales', authenticateToken, requireAnyPermission([['sales', 'view'], ['gst', 'view']]), async (req, res) => {
  res.json(await Sale.find().sort({ createdAt: -1 }));
});

app.post('/api/sales', authenticateToken, requirePermission('sales', 'create'), async (req, res) => {
  try {
    const {
      customerId, items, subtotal, totalDiscount = 0, totalTax = 0, cgstTotal = 0, sgstTotal = 0, igstTotal = 0,
      grandTotal, amountPaid = 0, paymentMethod = 'Cash', notes, invoiceDate
    } = req.body;

    const paid = Math.max(0, Number(amountPaid));
    const total = Math.max(0, Number(grandTotal));
    const taxAmount = Math.max(0, Number(totalTax || 0));
    const balanceDue = Math.max(0, Number((total - paid).toFixed(2)));
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';

    const settings = await Settings.findOne();
    const gstEnabled =
      req.body.gstEnabled !== undefined
        ? Boolean(req.body.gstEnabled)
        : taxAmount > 0 || (settings?.gstEnabled ?? true);
    const prefix = settings?.invoicePrefix || 'INV-2026-';
    const invoiceNumber = await generateSequenceNumber(Sale, 'invoiceNumber', prefix);

    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const newSale = await Sale.create({
      invoiceNumber,
      invoiceDate: invoiceDate || new Date(),
      customerId,
      customerName: customer.name,
      customerGstin: customer.gstin,
      items,
      subtotal,
      totalDiscount,
      totalTax: taxAmount,
      cgstTotal,
      sgstTotal,
      igstTotal,
      gstEnabled,
      grandTotal: total,
      amountPaid: paid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes,
      createdBy: (req as any).user?.name || 'Admin'
    });

    for (const item of items) {
      if (item.itemType === 'Product' && item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock = Number(prod.currentStock) - Number(item.quantity);
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'Sale',
            quantity: -Number(item.quantity),
            referenceNumber: invoiceNumber,
            notes: `Sold to ${customer.name}`
          });
        }
      }
    }

    if (balanceDue > 0) {
      customer.currentBalance = Number((customer.currentBalance + balanceDue).toFixed(2));
      await customer.save();
    }

    const debitAccount = paid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Receivable';
    const accountingEntries = [
      { accountHead: debitAccount, debit: total, credit: 0 },
      { accountHead: 'Sales Revenue', debit: 0, credit: subtotal }
    ];
    if (taxAmount > 0) {
      accountingEntries.push({ accountHead: 'Output GST Payable', debit: 0, credit: taxAmount });
    }
    await AccountingService.recordTransaction(invoiceNumber, 'Sale', accountingEntries, `Sales Invoice ${invoiceNumber} for ${customer.name}`);

    if (paid > 0) {
      const acc = await resolveAccountForMethod(paymentMethod);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', paid, newSale._id.toString(), `Collection for Sale ${invoiceNumber}`);
      }
    }

    await logAudit(req, 'CREATE', 'Sale', newSale._id.toString(), { invoiceNumber, grandTotal: total, customerName: customer.name });
    res.status(201).json(newSale);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/sales/:id', authenticateToken, requirePermission('sales', 'edit'), async (req, res) => {
  try {
    const existing = await Sale.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Sale invoice not found' });

    // Reverse old stock impact
    for (const oldItem of existing.items) {
      if (oldItem.itemType === 'Product' && oldItem.productId) {
        await Product.findByIdAndUpdate(oldItem.productId, { $inc: { currentStock: Number(oldItem.quantity) } });
      }
    }
    // Reverse old customer balance due
    if (existing.customerId && existing.balanceDue > 0) {
      const oldCust = await Customer.findById(existing.customerId);
      if (oldCust) {
        oldCust.currentBalance = Math.max(0, Number((oldCust.currentBalance - existing.balanceDue).toFixed(2)));
        await oldCust.save();
      }
    }
    // Reverse old cash received
    if (existing.amountPaid > 0) {
      const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
      if (oldAcc) {
        await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amountPaid } });
      }
    }

    const customerId = req.body.customerId || existing.customerId;
    const customer = await Customer.findById(customerId);
    const items = req.body.items || existing.items;
    const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : existing.subtotal;
    const totalDiscount = req.body.totalDiscount !== undefined ? Number(req.body.totalDiscount) : existing.totalDiscount;
    const totalTax = req.body.totalTax !== undefined ? Number(req.body.totalTax) : existing.totalTax;
    const cgstTotal = req.body.cgstTotal !== undefined ? Number(req.body.cgstTotal) : existing.cgstTotal;
    const sgstTotal = req.body.sgstTotal !== undefined ? Number(req.body.sgstTotal) : existing.sgstTotal;
    const igstTotal = req.body.igstTotal !== undefined ? Number(req.body.igstTotal) : existing.igstTotal;
    const grandTotal = req.body.grandTotal !== undefined ? Number(req.body.grandTotal) : existing.grandTotal;
    const amountPaid = req.body.amountPaid !== undefined ? Math.max(0, Number(req.body.amountPaid)) : existing.amountPaid;
    const balanceDue = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));
    const paymentMethod = req.body.paymentMethod || existing.paymentMethod;
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    existing.customerId = customerId;
    existing.customerName = customer ? customer.name : existing.customerName;
    existing.customerGstin = customer ? customer.gstin : existing.customerGstin;
    existing.items = items;
    existing.subtotal = subtotal;
    existing.totalDiscount = totalDiscount;
    existing.totalTax = totalTax;
    existing.cgstTotal = cgstTotal;
    existing.sgstTotal = sgstTotal;
    existing.igstTotal = igstTotal;
    if (req.body.gstEnabled !== undefined) existing.gstEnabled = Boolean(req.body.gstEnabled);
    existing.grandTotal = grandTotal;
    existing.amountPaid = amountPaid;
    existing.balanceDue = balanceDue;
    existing.paymentMethod = paymentMethod;
    existing.paymentStatus = paymentStatus;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;
    if (req.body.invoiceDate) existing.invoiceDate = req.body.invoiceDate;
    await existing.save();

    // Apply updated stock impact
    for (const item of existing.items) {
      if (item.itemType === 'Product' && item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: -Number(item.quantity) } });
      }
    }
    if (customer && balanceDue > 0) {
      customer.currentBalance = Number((customer.currentBalance + balanceDue).toFixed(2));
      await customer.save();
    }
    if (amountPaid > 0) {
      const newAcc = await resolveAccountForMethod(paymentMethod);
      if (newAcc) {
        await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: amountPaid } });
      }
    }

    await logAudit(req, 'UPDATE', 'Sale', existing._id.toString(), { invoiceNumber: existing.invoiceNumber, grandTotal, paymentStatus });
    res.json(existing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/sales/:id', authenticateToken, requirePermission('sales', 'delete'), async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale invoice not found' });

    for (const item of sale.items) {
      if (item.itemType === 'Product' && item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock += Number(item.quantity);
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'SalesReturn',
            quantity: Number(item.quantity),
            referenceNumber: sale.invoiceNumber,
            notes: `Stock restored after deleting invoice ${sale.invoiceNumber}`
          });
        }
      }
    }

    if (sale.customerId && sale.balanceDue > 0) {
      const cust = await Customer.findById(sale.customerId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - sale.balanceDue).toFixed(2)));
        await cust.save();
      }
    }

    if (sale.amountPaid > 0) {
      const acc = await resolveAccountForMethod(sale.paymentMethod);
      if (acc) {
        await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -sale.amountPaid } });
      }
      await CashTransaction.deleteMany({ referenceId: sale._id.toString() });
    }

    await GeneralLedger.deleteMany({ voucherNumber: sale.invoiceNumber });
    await Sale.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Sale', req.params.id, { invoiceNumber: sale.invoiceNumber });
    res.json({ message: 'Sales invoice deleted and inventory/ledgers restored' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Purchases CRUD
// ----------------------------------------------------
app.get('/api/purchases', authenticateToken, requireAnyPermission([['purchases', 'view'], ['gst', 'view']]), async (req, res) => {
  res.json(await Purchase.find().sort({ createdAt: -1 }));
});

app.post('/api/purchases', authenticateToken, requirePermission('purchases', 'create'), async (req, res) => {
  try {
    const {
      supplierId, supplierBillNumber, items, subtotal, totalTax = 0, additionalCharges = 0,
      grandTotal, amountPaid = 0, paymentMethod = 'Cash', notes, purchaseDate
    } = req.body;

    const paid = Math.max(0, Number(amountPaid));
    const total = Math.max(0, Number(grandTotal));
    const taxAmount = Math.max(0, Number(totalTax || 0));
    const balanceDue = Math.max(0, Number((total - paid).toFixed(2)));
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';

    const purchaseInvoiceNumber = await generateSequenceNumber(Purchase, 'purchaseInvoiceNumber', 'PUR-2026-');
    const settings = await Settings.findOne();
    const gstEnabled =
      req.body.gstEnabled !== undefined
        ? Boolean(req.body.gstEnabled)
        : taxAmount > 0 || (settings?.gstEnabled ?? true);

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const newPurchase = await Purchase.create({
      purchaseInvoiceNumber,
      purchaseDate: purchaseDate || new Date(),
      supplierId,
      supplierName: supplier.name,
      supplierBillNumber,
      items,
      subtotal,
      totalTax: taxAmount,
      gstEnabled,
      additionalCharges,
      grandTotal: total,
      amountPaid: paid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes
    });

    for (const item of items) {
      const prod = await Product.findById(item.productId);
      if (prod) {
        prod.currentStock = Number(prod.currentStock) + Number(item.quantity);
        prod.purchasePrice = Number(item.purchaseRate);
        await prod.save();

        await StockMovement.create({
          productId: prod._id,
          productName: prod.name,
          type: 'Purchase',
          quantity: Number(item.quantity),
          referenceNumber: purchaseInvoiceNumber,
          notes: `Purchased from ${supplier.name}`
        });
      }
    }

    if (balanceDue > 0) {
      supplier.currentBalance = Number((supplier.currentBalance + balanceDue).toFixed(2));
      await supplier.save();
    }

    const creditAccount = paid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Payable';
    const purchaseEntries = [{ accountHead: 'Purchase Inventory', debit: subtotal, credit: 0 }];
    if (taxAmount > 0) {
      purchaseEntries.push({ accountHead: 'Input GST Receivable', debit: taxAmount, credit: 0 });
    }
    purchaseEntries.push({ accountHead: creditAccount, debit: 0, credit: total });
    await AccountingService.recordTransaction(
      purchaseInvoiceNumber,
      'Purchase',
      purchaseEntries,
      `Purchase Bill ${purchaseInvoiceNumber} from ${supplier.name}`
    );

    if (paid > 0) {
      const acc = await resolveAccountForMethod(paymentMethod);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', paid, newPurchase._id.toString(), `Payment for Purchase ${purchaseInvoiceNumber}`);
      }
    }

    await logAudit(req, 'CREATE', 'Purchase', newPurchase._id.toString(), { purchaseInvoiceNumber, grandTotal: total });
    res.status(201).json(newPurchase);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/purchases/:id', authenticateToken, requirePermission('purchases', 'edit'), async (req, res) => {
  try {
    const existing = await Purchase.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Purchase bill not found' });

    for (const oldItem of existing.items) {
      if (oldItem.productId) {
        await Product.findByIdAndUpdate(oldItem.productId, { $inc: { currentStock: -Number(oldItem.quantity) } });
      }
    }
    if (existing.supplierId && existing.balanceDue > 0) {
      const oldSupp = await Supplier.findById(existing.supplierId);
      if (oldSupp) {
        oldSupp.currentBalance = Math.max(0, Number((oldSupp.currentBalance - existing.balanceDue).toFixed(2)));
        await oldSupp.save();
      }
    }
    if (existing.amountPaid > 0) {
      const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
      if (oldAcc) {
        await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amountPaid } });
      }
    }

    const supplierId = req.body.supplierId || existing.supplierId;
    const supplier = await Supplier.findById(supplierId);
    const items = req.body.items || existing.items;
    const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : existing.subtotal;
    const totalTax = req.body.totalTax !== undefined ? Number(req.body.totalTax) : existing.totalTax;
    const additionalCharges = req.body.additionalCharges !== undefined ? Number(req.body.additionalCharges) : existing.additionalCharges;
    const grandTotal = req.body.grandTotal !== undefined ? Number(req.body.grandTotal) : existing.grandTotal;
    const amountPaid = req.body.amountPaid !== undefined ? Math.max(0, Number(req.body.amountPaid)) : existing.amountPaid;
    const balanceDue = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));
    const paymentMethod = req.body.paymentMethod || existing.paymentMethod;
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    existing.supplierId = supplierId;
    existing.supplierName = supplier ? supplier.name : existing.supplierName;
    if (req.body.supplierBillNumber !== undefined) existing.supplierBillNumber = req.body.supplierBillNumber;
    existing.items = items;
    existing.subtotal = subtotal;
    existing.totalTax = totalTax;
    if (req.body.gstEnabled !== undefined) existing.gstEnabled = Boolean(req.body.gstEnabled);
    existing.additionalCharges = additionalCharges;
    existing.grandTotal = grandTotal;
    existing.amountPaid = amountPaid;
    existing.balanceDue = balanceDue;
    existing.paymentMethod = paymentMethod;
    existing.paymentStatus = paymentStatus;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;
    await existing.save();

    for (const item of existing.items) {
      if (item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: Number(item.quantity) } });
      }
    }
    if (supplier && balanceDue > 0) {
      supplier.currentBalance = Number((supplier.currentBalance + balanceDue).toFixed(2));
      await supplier.save();
    }
    if (amountPaid > 0) {
      const newAcc = await resolveAccountForMethod(paymentMethod);
      if (newAcc) {
        await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -amountPaid } });
      }
    }

    await logAudit(req, 'UPDATE', 'Purchase', existing._id.toString(), { purchaseInvoiceNumber: existing.purchaseInvoiceNumber, grandTotal });
    res.json(existing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/purchases/:id', authenticateToken, requirePermission('purchases', 'delete'), async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });

    for (const item of purchase.items) {
      if (item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock = Math.max(0, prod.currentStock - Number(item.quantity));
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'PurchaseReturn',
            quantity: -Number(item.quantity),
            referenceNumber: purchase.purchaseInvoiceNumber,
            notes: `Stock reversed after deleting purchase ${purchase.purchaseInvoiceNumber}`
          });
        }
      }
    }

    if (purchase.supplierId && purchase.balanceDue > 0) {
      const supp = await Supplier.findById(purchase.supplierId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - purchase.balanceDue).toFixed(2)));
        await supp.save();
      }
    }

    if (purchase.amountPaid > 0) {
      const acc = await resolveAccountForMethod(purchase.paymentMethod);
      if (acc) {
        await Account.findByIdAndUpdate(acc._id, { $inc: { balance: purchase.amountPaid } });
      }
      await CashTransaction.deleteMany({ referenceId: purchase._id.toString() });
    }

    await GeneralLedger.deleteMany({ voucherNumber: purchase.purchaseInvoiceNumber });
    await Purchase.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Purchase', req.params.id, { purchaseInvoiceNumber: purchase.purchaseInvoiceNumber });
    res.json({ message: 'Purchase deleted and inventory/ledgers updated' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Payments CRUD
// ----------------------------------------------------
app.get('/api/payments', authenticateToken, requirePermission('payments', 'view'), async (req, res) => {
  res.json(await Payment.find().sort({ createdAt: -1 }));
});

app.post('/api/payments', authenticateToken, requirePermission('payments', 'create'), async (req, res) => {
  try {
    const { type, partyId, partyName, amount, paymentMethod = 'Cash', referenceNumber, notes, paymentDate } = req.body;
    const amt = Number(amount);
    const paymentNumber = randomCode('PAY');

    const payment = await Payment.create({
      paymentNumber,
      type,
      partyId,
      partyName,
      amount: amt,
      paymentMethod,
      referenceNumber,
      paymentDate: paymentDate || new Date(),
      notes
    });

    const acc = await resolveAccountForMethod(paymentMethod);
    if (type === 'CustomerCollection') {
      const cust = await Customer.findById(partyId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - amt).toFixed(2)));
        await cust.save();
      }
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amt, payment._id.toString(), `Collection from ${partyName}`);
      }
    } else {
      const supp = await Supplier.findById(partyId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - amt).toFixed(2)));
        await supp.save();
      }
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amt, payment._id.toString(), `Payment to ${partyName}`);
      }
    }

    await logAudit(req, 'CREATE', 'Payment', payment._id.toString(), { type, amount: amt, partyName });
    res.status(201).json(payment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/payments/:id', authenticateToken, requirePermission('payments', 'edit'), async (req, res) => {
  try {
    const existing = await Payment.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    // Reverse old effects
    const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
    if (existing.type === 'CustomerCollection') {
      await Customer.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amount } });
    } else {
      await Supplier.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amount } });
    }

    const updated = await Payment.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!updated) return res.status(404).json({ error: 'Payment not found' });

    // Apply new effects
    const newAcc = await resolveAccountForMethod(updated.paymentMethod);
    if (updated.type === 'CustomerCollection') {
      const cust = await Customer.findById(updated.partyId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - updated.amount).toFixed(2)));
        await cust.save();
      }
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: updated.amount } });
    } else {
      const supp = await Supplier.findById(updated.partyId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - updated.amount).toFixed(2)));
        await supp.save();
      }
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -updated.amount } });
    }

    await logAudit(req, 'UPDATE', 'Payment', updated._id.toString(), { paymentNumber: updated.paymentNumber, amount: updated.amount });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/payments/:id', authenticateToken, requirePermission('payments', 'delete'), async (req, res) => {
  try {
    const existing = await Payment.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    const acc = await resolveAccountForMethod(existing.paymentMethod);
    if (existing.type === 'CustomerCollection') {
      await Customer.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -existing.amount } });
    } else {
      await Supplier.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: existing.amount } });
    }

    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await Payment.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Payment', req.params.id, { paymentNumber: existing.paymentNumber });
    res.json({ message: 'Payment deleted and balances reversed' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Expenses CRUD
// ----------------------------------------------------
app.get('/api/expenses', authenticateToken, requirePermission('expenses', 'view'), async (req, res) => {
  res.json(await Expense.find().sort({ createdAt: -1 }));
});
app.post('/api/expenses', authenticateToken, requirePermission('expenses', 'create'), async (req, res) => {
  try {
    const { category, description, amount, paymentAccount = 'Cash in Hand', paymentMethod = 'Cash', referenceNumber, date, status = 'Paid' } = req.body;
    const amt = Number(amount);
    const expenseNumber = randomCode('EXP');

    const expense = await Expense.create({
      expenseNumber,
      category,
      description,
      amount: amt,
      date: date || new Date(),
      paymentAccount,
      paymentMethod,
      referenceNumber,
      status
    });

    const acc = await Account.findOne({ name: paymentAccount });
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amt, expense._id.toString(), `Expense: ${category} - ${description || ''}`);
    }

    await AccountingService.recordTransaction(
      expenseNumber,
      'Expense',
      [
        { accountHead: `Expense - ${category}`, debit: amt, credit: 0 },
        { accountHead: paymentAccount, debit: 0, credit: amt }
      ],
      `Expense payment for ${category}`
    );

    await logAudit(req, 'CREATE', 'Expense', expense._id.toString(), { expenseNumber, amount: amt, category });
    res.status(201).json(expense);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
app.put('/api/expenses/:id', authenticateToken, requirePermission('expenses', 'edit'), async (req, res) => {
  try {
    const existing = await Expense.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const oldAcc = await Account.findOne({ name: existing.paymentAccount });
    if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amount } });

    const updated = await Expense.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (updated) {
      const newAcc = await Account.findOne({ name: updated.paymentAccount });
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -updated.amount } });
    }

    await logAudit(req, 'UPDATE', 'Expense', req.params.id, { category: updated?.category, amount: updated?.amount, status: updated?.status });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.patch('/api/expenses/:id/status', authenticateToken, requireAnyPermission([['expenses', 'approve'], ['expenses', 'edit']]), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Paid', 'Pending', 'Approved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid expense status' });
    }
    const updated = await Expense.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
    if (!updated) return res.status(404).json({ error: 'Expense not found' });
    await logAudit(req, 'UPDATE', 'Expense', req.params.id, { expenseNumber: updated.expenseNumber, status });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/expenses/:id', authenticateToken, requirePermission('expenses', 'delete'), async (req, res) => {
  try {
    const existing = await Expense.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const acc = await Account.findOne({ name: existing.paymentAccount });
    if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: existing.amount } });
    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await GeneralLedger.deleteMany({ voucherNumber: existing.expenseNumber });
    await Expense.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Expense', req.params.id, { expenseNumber: existing.expenseNumber });
    res.json({ message: 'Expense deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Incomes CRUD
// ----------------------------------------------------
app.get('/api/incomes', authenticateToken, requirePermission('expenses', 'view'), async (req, res) => {
  res.json(await Income.find().sort({ createdAt: -1 }));
});
app.post('/api/incomes', authenticateToken, requirePermission('expenses', 'create'), async (req, res) => {
  try {
    const incNo = randomCode('INC');
    const amt = Number(req.body.amount);
    const inc = await Income.create({ incomeNumber: incNo, ...req.body, amount: amt });
    const acc = await Account.findOne({ name: req.body.paymentAccount || 'Cash in Hand' });
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amt, inc._id.toString(), `Other Income: ${req.body.category}`);
    }
    await AccountingService.recordTransaction(
      incNo,
      'Income',
      [
        { accountHead: req.body.paymentAccount || 'Cash in Hand', debit: amt, credit: 0 },
        { accountHead: `Income - ${req.body.category}`, debit: 0, credit: amt }
      ],
      `Other income: ${req.body.category}`
    );
    await logAudit(req, 'CREATE', 'Income', inc._id.toString(), { incomeNumber: incNo, amount: amt });
    res.status(201).json(inc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/incomes/:id', authenticateToken, requirePermission('expenses', 'edit'), async (req, res) => {
  try {
    const existing = await Income.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Income not found' });

    const oldAcc = await Account.findOne({ name: existing.paymentAccount });
    if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amount } });

    const updated = await Income.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (updated) {
      const newAcc = await Account.findOne({ name: updated.paymentAccount });
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: updated.amount } });
    }
    await logAudit(req, 'UPDATE', 'Income', req.params.id, { category: updated?.category, amount: updated?.amount, status: updated?.status });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.patch('/api/incomes/:id/status', authenticateToken, requireAnyPermission([['expenses', 'approve'], ['expenses', 'edit']]), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Received', 'Pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid income status' });
    }
    const updated = await Income.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
    if (!updated) return res.status(404).json({ error: 'Income not found' });
    await logAudit(req, 'UPDATE', 'Income', req.params.id, { incomeNumber: updated.incomeNumber, status });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/incomes/:id', authenticateToken, requirePermission('expenses', 'delete'), async (req, res) => {
  try {
    const existing = await Income.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Income not found' });

    const acc = await Account.findOne({ name: existing.paymentAccount });
    if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -existing.amount } });
    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await GeneralLedger.deleteMany({ voucherNumber: existing.incomeNumber });
    await Income.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Income', req.params.id, { incomeNumber: existing.incomeNumber });
    res.json({ message: 'Income deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Accounts & Cash Transactions CRUD
// ----------------------------------------------------
app.get('/api/accounts', authenticateToken, requireAnyPermission([['accounts', 'view'], ['cashbook', 'view'], ['expenses', 'view']]), async (req, res) => {
  res.json(await Account.find().sort({ createdAt: 1 }));
});
app.post('/api/accounts', authenticateToken, requirePermission('accounts', 'create'), async (req, res) => {
  try {
    const acc = await Account.create(req.body);
    await logAudit(req, 'CREATE', 'Account', acc._id.toString(), { name: acc.name, balance: acc.balance });
    res.status(201).json(acc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/accounts/:id', authenticateToken, requirePermission('accounts', 'edit'), async (req, res) => {
  try {
    const acc = await Account.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!acc) return res.status(404).json({ error: 'Account not found' });
    await logAudit(req, 'UPDATE', 'Account', req.params.id, { name: acc.name, balance: acc.balance });
    res.json(acc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/accounts/:id', authenticateToken, requirePermission('accounts', 'delete'), async (req, res) => {
  try {
    await Account.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Account', req.params.id);
    res.json({ message: 'Account deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/cash-transactions', authenticateToken, requirePermission('cashbook', 'view'), async (req, res) => {
  res.json(await CashTransaction.find().sort({ date: -1, createdAt: -1 }).limit(200));
});
app.post('/api/cash-transactions', authenticateToken, requirePermission('cashbook', 'create'), async (req, res) => {
  try {
    const { accountId, toAccountId, type, amount, description, date } = req.body;
    const amt = Number(amount);
    const acc = await Account.findById(accountId);
    if (!acc) return res.status(404).json({ error: 'Account not found' });

    const txnNo = randomCode('TXN');
    const created = await CashTransaction.create({
      transactionNumber: txnNo,
      accountId: acc._id,
      accountName: acc.name,
      type,
      amount: amt,
      description,
      date: date || new Date()
    });

    if (type === 'CashIn') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: amt } });
    } else if (type === 'CashOut') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -amt } });
    } else if (type === 'Transfer') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -amt } });
      if (toAccountId && toAccountId !== accountId) {
        const dest = await Account.findById(toAccountId);
        if (dest) {
          await Account.findByIdAndUpdate(dest._id, { $inc: { balance: amt } });
          await CashTransaction.create({
            transactionNumber: randomCode('TXN'),
            accountId: dest._id,
            accountName: dest.name,
            type: 'CashIn',
            amount: amt,
            referenceId: created._id.toString(),
            description: `Transfer from ${acc.name}${description ? `: ${description}` : ''}`,
            date: date || new Date()
          });
        }
      }
    }

    await logAudit(req, 'CREATE', 'CashTransaction', created._id.toString(), { type, amount: amt, accountName: acc.name });
    res.status(201).json(created);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/cash-transactions/:id', authenticateToken, requirePermission('cashbook', 'edit'), async (req, res) => {
  try {
    const existing = await CashTransaction.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    // Reverse old balance effect
    const oldDelta = existing.type === 'CashIn' ? -existing.amount : existing.amount;
    await Account.findByIdAndUpdate(existing.accountId, { $inc: { balance: oldDelta } });

    const acc = req.body.accountId ? await Account.findById(req.body.accountId) : await Account.findById(existing.accountId);
    const updated = await CashTransaction.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        accountId: acc?._id || existing.accountId,
        accountName: acc?.name || existing.accountName,
        amount: Number(req.body.amount ?? existing.amount)
      },
      { returnDocument: 'after' }
    );

    if (updated) {
      const newDelta = updated.type === 'CashIn' ? updated.amount : -updated.amount;
      await Account.findByIdAndUpdate(updated.accountId, { $inc: { balance: newDelta } });
    }
    await logAudit(req, 'UPDATE', 'CashTransaction', req.params.id, { amount: updated?.amount, type: updated?.type });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/cash-transactions/:id', authenticateToken, requirePermission('cashbook', 'delete'), async (req, res) => {
  try {
    const existing = await CashTransaction.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    const reverseDelta = existing.type === 'CashIn' ? -existing.amount : existing.amount;
    await Account.findByIdAndUpdate(existing.accountId, { $inc: { balance: reverseDelta } });
    await CashTransaction.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'CashTransaction', req.params.id, { transactionNumber: existing.transactionNumber });
    res.json({ message: 'Transaction deleted and account balance restored' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// General Ledger CRUD (Manual Journal Entries)
// ----------------------------------------------------
app.get('/api/general-ledger', authenticateToken, requirePermission('reports', 'view'), async (req, res) => {
  res.json(await GeneralLedger.find().sort({ date: -1, createdAt: -1 }).limit(250));
});
app.post('/api/general-ledger', authenticateToken, requirePermission('reports', 'create'), async (req, res) => {
  try {
    const voucherNumber = req.body.voucherNumber || randomCode('JRN');
    const entry = await GeneralLedger.create({
      ...req.body,
      voucherNumber,
      voucherType: req.body.voucherType || 'Journal',
      debit: Number(req.body.debit || 0),
      credit: Number(req.body.credit || 0)
    });
    await logAudit(req, 'CREATE', 'GeneralLedger', entry._id.toString(), { voucherNumber, accountHead: entry.accountHead });
    res.status(201).json(entry);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/general-ledger/:id', authenticateToken, requirePermission('reports', 'edit'), async (req, res) => {
  try {
    const entry = await GeneralLedger.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!entry) return res.status(404).json({ error: 'Ledger entry not found' });
    await logAudit(req, 'UPDATE', 'GeneralLedger', req.params.id, { voucherNumber: entry.voucherNumber });
    res.json(entry);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/general-ledger/:id', authenticateToken, requirePermission('reports', 'delete'), async (req, res) => {
  try {
    await GeneralLedger.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'GeneralLedger', req.params.id);
    res.json({ message: 'Ledger entry deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Inventory Stock Movements CRUD
// ----------------------------------------------------
app.get('/api/stock-movements', authenticateToken, requirePermission('inventory', 'view'), async (req, res) => {
  res.json(await StockMovement.find().sort({ date: -1 }).limit(200));
});
app.post('/api/stock-movements', authenticateToken, requirePermission('inventory', 'create'), async (req, res) => {
  try {
    const { productId, type = 'Adjustment', quantity, referenceNumber, notes, date } = req.body;
    const prod = await Product.findById(productId);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    const qty = Number(quantity);
    const movement = await StockMovement.create({
      productId: prod._id,
      productName: prod.name,
      type,
      quantity: qty,
      referenceNumber: referenceNumber || randomCode('STK'),
      notes,
      date: date || new Date()
    });

    prod.currentStock = Math.max(0, Number(prod.currentStock) + qty);
    await prod.save();

    await logAudit(req, 'CREATE', 'StockMovement', movement._id.toString(), { productName: prod.name, quantity: qty, type });
    res.status(201).json(movement);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/stock-movements/:id', authenticateToken, requirePermission('inventory', 'edit'), async (req, res) => {
  try {
    const existing = await StockMovement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Stock movement not found' });

    const newQty = Number(req.body.quantity ?? existing.quantity);
    const diff = newQty - existing.quantity;
    if (diff !== 0 && existing.productId) {
      await Product.findByIdAndUpdate(existing.productId, { $inc: { currentStock: diff } });
    }

    const updated = await StockMovement.findByIdAndUpdate(req.params.id, { ...req.body, quantity: newQty }, { returnDocument: 'after' });
    await logAudit(req, 'UPDATE', 'StockMovement', req.params.id, { quantity: newQty });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/stock-movements/:id', authenticateToken, requirePermission('inventory', 'delete'), async (req, res) => {
  try {
    const existing = await StockMovement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Stock movement not found' });

    if (existing.productId) {
      const prod = await Product.findById(existing.productId);
      if (prod) {
        prod.currentStock = Math.max(0, prod.currentStock - existing.quantity);
        await prod.save();
      }
    }
    await StockMovement.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'StockMovement', req.params.id, { productName: existing.productName });
    res.json({ message: 'Stock movement deleted and product stock adjusted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Staff & Payroll CRUD
// ----------------------------------------------------
async function findOrProvisionCallerEmployee(caller: any, autoCreate = false) {
  if (!caller) return null;
  const emailRx = caller.email ? new RegExp(`^${String(caller.email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') : null;
  let emp: any = emailRx ? await Employee.findOne({ email: emailRx }).lean() : null;
  if (!emp && caller.name) {
    const nameRx = new RegExp(`^${String(caller.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    emp = await Employee.findOne({ name: nameRx }).lean();
  }
  if (!emp && autoCreate) {
    const count = await Employee.countDocuments();
    const defShift = (await WorkShift.findOne({ isDefault: true }).lean()) || (await WorkShift.findOne().lean());
    const created = await Employee.create({
      employeeCode: `EMP-${String(count + 1).padStart(3, '0')}`,
      name: caller.name || 'Staff Member',
      phone: '0000000000',
      email: caller.email,
      department: 'Operations',
      designation: caller.role || 'Staff Member',
      salary: 0,
      shiftId: defShift?._id?.toString(),
      shiftName: defShift?.name || 'General Day Shift',
      workMode: 'On-Site',
      weeklyOffDays: [0],
      leaveQuota: { casual: 12, sick: 8, earned: 15 },
      status: 'Active'
    });
    emp = created.toObject();
  }
  return emp;
}

function isAttendanceTeamScope(u: any): boolean {
  return hasAnyPermission(u, [
    ['attendance', 'edit'],
    ['attendance', 'approve'],
    ['attendance', 'delete'],
    ['staff', 'view']
  ]);
}

app.get('/api/employees', authenticateToken, requireAnyPermission([['staff', 'view'], ['attendance', 'view']]), async (req, res) => {
  const u = (req as any).user;
  if (!isAttendanceTeamScope(u)) {
    const selfEmp = await findOrProvisionCallerEmployee(u, true);
    return res.json(selfEmp ? [{ ...selfEmp, salary: 0 }] : []);
  }
  const list = await Employee.find().sort({ name: 1 }).lean();
  const canViewSalaries = hasAnyPermission(u, [['staff', 'view'], ['attendance', 'approve']]);
  res.json(canViewSalaries ? list : list.map((e: any) => ({ ...e, salary: 0 })));
});
app.post('/api/employees', authenticateToken, requirePermission('staff', 'create'), async (req, res) => {
  try {
    const payload: any = { ...req.body };
    if (!payload.employeeCode) {
      const count = await Employee.countDocuments();
      payload.employeeCode = `EMP-${String(count + 1).padStart(3, '0')}`;
    }
    if (payload.shiftId) {
      const sh = await WorkShift.findById(payload.shiftId).catch(() => null);
      if (sh) payload.shiftName = sh.name;
    }
    const emp = await Employee.create(payload);
    await logAudit(req, 'CREATE', 'Employee', emp._id.toString(), { name: emp.name, designation: emp.designation, employeeCode: emp.employeeCode });
    res.status(201).json(emp);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/employees/:id', authenticateToken, requireAnyPermission([['staff', 'edit'], ['attendance', 'approve']]), async (req, res) => {
  try {
    const u = (req as any).user;
    const isFullStaffEditor = hasPermission(u, 'staff', 'edit');
    const payload: any = isFullStaffEditor
      ? { ...req.body }
      : { shiftId: req.body.shiftId, shiftName: req.body.shiftName, workMode: req.body.workMode };
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
    if (payload.shiftId) {
      const sh = await WorkShift.findById(payload.shiftId).catch(() => null);
      if (sh) payload.shiftName = sh.name;
    }
    const emp = await Employee.findByIdAndUpdate(req.params.id, payload, { returnDocument: 'after' });
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    await logAudit(req, 'UPDATE', 'Employee', req.params.id, { name: emp.name, status: emp.status });
    res.json(emp);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/employees/:id', authenticateToken, requirePermission('staff', 'delete'), async (req, res) => {
  try {
    await Employee.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Employee', req.params.id);
    res.json({ message: 'Employee deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/salaries', authenticateToken, requireAnyPermission([['staff', 'view'], ['attendance', 'approve']]), async (req, res) => {
  res.json(await Salary.find().populate('employeeId').sort({ createdAt: -1 }));
});
app.post('/api/salaries', authenticateToken, requireAnyPermission([['staff', 'create'], ['staff', 'manage']]), async (req, res) => {
  try {
    const emp = await Employee.findById(req.body.employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    const basic = Number(req.body.basicSalary || 0);
    const allowances = Number(req.body.allowances || 0);
    const deductions = Number(req.body.deductions || 0);
    const net = basic + allowances - deductions;
    const sal = await Salary.create({
      ...req.body,
      employeeName: emp.name,
      basicSalary: basic,
      allowances,
      deductions,
      netPayable: net,
      paymentDate: req.body.status === 'Paid' ? new Date() : undefined
    });
    await logAudit(req, 'CREATE', 'Salary', sal._id.toString(), { employeeName: emp.name, month: sal.month, netPayable: net });
    res.status(201).json(sal);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/salaries/:id', authenticateToken, requireAnyPermission([['staff', 'edit'], ['staff', 'manage']]), async (req, res) => {
  try {
    const existing = await Salary.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Salary record not found' });
    const basic = Number(req.body.basicSalary ?? existing.basicSalary);
    const allowances = Number(req.body.allowances ?? existing.allowances);
    const deductions = Number(req.body.deductions ?? existing.deductions);
    const net = basic + allowances - deductions;
    const status = req.body.status ?? existing.status;

    const updated = await Salary.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        basicSalary: basic,
        allowances,
        deductions,
        netPayable: net,
        status,
        paymentDate: status === 'Paid' ? (existing.paymentDate || new Date()) : undefined
      },
      { returnDocument: 'after' }
    );
    await logAudit(req, 'UPDATE', 'Salary', req.params.id, { status, netPayable: net });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/salaries/:id', authenticateToken, requirePermission('staff', 'delete'), async (req, res) => {
  try {
    await Salary.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Salary', req.params.id);
    res.json({ message: 'Salary record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/api/salaries/sync-attendance', authenticateToken, requirePermission('staff', 'manage'), async (req, res) => {
  try {
    const { month, items } = req.body;
    if (!month || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Month and payroll items are required' });
    }
    const created: any[] = [];
    const updated: any[] = [];
    const skippedPaid: string[] = [];

    for (const item of items) {
      const emp = await Employee.findById(item.employeeId);
      if (!emp) continue;
      const existing = await Salary.findOne({ employeeId: emp._id, month });
      if (existing && existing.status === 'Paid' && !item.overwritePaid) {
        skippedPaid.push(emp.name);
        continue;
      }
      const basicSalary = Number(item.basicSalary ?? emp.salary ?? 0);
      const overtimePay = Number(item.overtimePay || 0);
      const extraAllowances = Number(item.extraAllowances || 0);
      const allowances = overtimePay + extraAllowances;
      const lopDeduction = Number(item.lopDeduction || 0);
      const extraDeductions = Number(item.extraDeductions || 0);
      const deductions = lopDeduction + extraDeductions;
      const netPayable = Math.max(0, Math.round(basicSalary + allowances - deductions));

      const docData = {
        employeeId: emp._id,
        employeeName: emp.name,
        month,
        basicSalary,
        allowances,
        deductions,
        netPayable,
        status: existing?.status || 'Pending',
        workingDays: Number(item.workingDays || 0),
        presentDays: Number(item.presentDays || 0),
        paidLeaveDays: Number(item.paidLeaveDays || 0),
        halfDays: Number(item.halfDays || 0),
        lateDays: Number(item.lateDays || 0),
        lopDays: Number(item.lopDays || 0),
        lopDeduction,
        overtimeHours: Number(item.overtimeHours || 0),
        overtimePay,
        attendanceSynced: true,
        notes: item.notes || `Auto-synced from ${month} attendance register`
      };

      if (existing) {
        const saved = await Salary.findByIdAndUpdate(existing._id, docData, { returnDocument: 'after' });
        updated.push(saved);
      } else {
        const saved = await Salary.create(docData);
        created.push(saved);
      }
    }

    await logAudit(req, 'CREATE', 'Salary', month, {
      action: 'ATTENDANCE_PAYROLL_SYNC',
      month,
      created: created.length,
      updated: updated.length,
      skippedPaid: skippedPaid.length
    });
    res.json({ created: created.length, updated: updated.length, skippedPaid, records: [...created, ...updated] });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// A-to-Z Staff Attendance Management CRUD & Workflows
// ----------------------------------------------------
async function getOrCreatePolicy() {
  let policy = await AttendancePolicy.findOne();
  if (!policy) policy = await AttendancePolicy.create(DEFAULT_ATTENDANCE_POLICY_SERVER);
  return policy;
}

async function resolveShiftForEmployee(emp: any, shiftId?: string) {
  if (shiftId) {
    const s = await WorkShift.findById(shiftId).catch(() => null);
    if (s) return s;
  }
  if (emp?.shiftId) {
    const s = await WorkShift.findById(emp.shiftId).catch(() => null);
    if (s) return s;
  }
  return (await WorkShift.findOne({ isDefault: true })) || (await WorkShift.findOne());
}

// Shifts
app.get('/api/shifts', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  res.json(await WorkShift.find().sort({ isDefault: -1, name: 1 }));
});
app.post('/api/shifts', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    if (req.body.isDefault) {
      await WorkShift.updateMany({}, { isDefault: false });
    }
    const shift = await WorkShift.create(req.body);
    await logAudit(req, 'CREATE', 'WorkShift', shift._id.toString(), { name: shift.name, code: shift.code });
    res.status(201).json(shift);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/shifts/:id', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    if (req.body.isDefault) {
      await WorkShift.updateMany({ _id: { $ne: req.params.id } }, { isDefault: false });
    }
    const shift = await WorkShift.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!shift) return res.status(404).json({ error: 'Shift not found' });
    await Employee.updateMany({ shiftId: shift._id.toString() }, { shiftName: shift.name });
    await logAudit(req, 'UPDATE', 'WorkShift', shift._id.toString(), { name: shift.name });
    res.json(shift);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/shifts/:id', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    await WorkShift.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'WorkShift', req.params.id);
    res.json({ message: 'Shift deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Attendance Records
app.get('/api/attendance', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  try {
    const u = (req as any).user;
    const filter: any = {};
    if (!isAttendanceTeamScope(u)) {
      const selfEmp = await findOrProvisionCallerEmployee(u, true);
      if (!selfEmp) return res.json([]);
      filter.employeeId = selfEmp._id.toString();
    } else if (req.query.employeeId) {
      filter.employeeId = String(req.query.employeeId);
    }
    if (req.query.date) filter.date = String(req.query.date);
    else if (req.query.month) filter.date = new RegExp(`^${String(req.query.month).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    if (req.query.status && req.query.status !== 'ALL') filter.status = String(req.query.status);
    if (req.query.department && req.query.department !== 'ALL') filter.department = String(req.query.department);
    const list = await Attendance.find(filter).sort({ date: -1, employeeName: 1 });
    res.json(list);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

app.post('/api/attendance', authenticateToken, requirePermission('attendance', 'edit'), async (req: any, res) => {
  try {
    const { employeeId, date } = req.body;
    if (!employeeId || !date) return res.status(400).json({ error: 'employeeId and date are required' });
    const emp: any = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    const shift = await resolveShiftForEmployee(emp, req.body.shiftId);
    const policy = await getOrCreatePolicy();
    const nonWorkingStatuses = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
    const explicitStatus = req.body.status;

    const metrics =
      explicitStatus && nonWorkingStatuses.includes(explicitStatus) && !req.body.checkIn
        ? { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: explicitStatus }
        : computeServerAttendanceMetrics({
            checkIn: req.body.checkIn,
            checkOut: req.body.checkOut,
            breaks: req.body.breaks,
            totalBreakMinutes: req.body.totalBreakMinutes,
            shift,
            policy,
            explicitStatus
          });

    const payload: any = {
      employeeId: emp._id.toString(),
      employeeName: emp.name,
      employeeCode: emp.employeeCode,
      department: emp.department || 'Operations',
      date: String(date).slice(0, 10),
      shiftId: shift?._id?.toString(),
      shiftName: shift?.name || emp.shiftName || 'General Day Shift',
      status: explicitStatus || metrics.suggestedStatus,
      checkIn: req.body.checkIn || undefined,
      checkOut: req.body.checkOut || undefined,
      breaks: Array.isArray(req.body.breaks) ? req.body.breaks : undefined,
      totalBreakMinutes: metrics.totalBreakMinutes,
      workHours: metrics.workHours,
      lateMinutes: metrics.lateMinutes,
      earlyLeaveMinutes: metrics.earlyLeaveMinutes,
      overtimeHours: metrics.overtimeHours,
      overtimeApproved: req.body.overtimeApproved ?? false,
      workMode: req.body.workMode || (explicitStatus === 'WFH' ? 'Remote' : explicitStatus === 'On Duty' ? 'Field' : 'On-Site'),
      checkInMethod: req.body.checkInMethod || 'Manual',
      location: req.body.location,
      geoCoords: req.body.geoCoords,
      notes: req.body.notes,
      regularized: Boolean(req.body.regularized),
      regularizationReason: req.body.regularizationReason,
      markedBy: req.body.markedBy || req.user?.name || 'Admin',
      updatedAt: new Date()
    };

    const record = await Attendance.findOneAndUpdate(
      { employeeId: emp._id.toString(), date: payload.date },
      { $set: payload },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    await logAudit(req, 'UPDATE', 'Attendance', record!._id.toString(), {
      employeeName: emp.name,
      date: payload.date,
      status: record!.status
    });
    res.status(201).json(record);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/api/attendance/punch', authenticateToken, requirePermission('attendance', 'create'), async (req: any, res) => {
  try {
    const u = req.user;
    let { employeeId, action, workMode, location, geoCoords, notes, reason } = req.body;
    const date = String(req.body.date || toLocalIsoDate()).slice(0, 10);
    const time = String(req.body.time || toLocalHHMM());
    if (!action) return res.status(400).json({ error: 'action is required' });

    if (!isAttendanceTeamScope(u)) {
      const selfEmp = await findOrProvisionCallerEmployee(u, true);
      if (!selfEmp) return res.status(403).json({ error: 'No linked employee profile found for your account' });
      if (employeeId && String(employeeId) !== String(selfEmp._id)) {
        return res.status(403).json({ error: 'Staff self-service access only permits punching attendance for your own profile' });
      }
      employeeId = selfEmp._id.toString();
    }
    if (!employeeId) return res.status(400).json({ error: 'employeeId is required' });

    const emp: any = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    const shift = await resolveShiftForEmployee(emp);
    const policy = await getOrCreatePolicy();
    let rec: any = await Attendance.findOne({ employeeId: emp._id.toString(), date });

    if (action === 'check_in') {
      const explicitStatus = workMode === 'Remote' ? 'WFH' : workMode === 'Field' ? 'On Duty' : undefined;
      const metrics = computeServerAttendanceMetrics({
        checkIn: time,
        checkOut: rec?.checkOut,
        breaks: rec?.breaks,
        shift,
        policy,
        explicitStatus
      });
      const payload = {
        employeeId: emp._id.toString(),
        employeeName: emp.name,
        employeeCode: emp.employeeCode,
        department: emp.department || 'Operations',
        date,
        shiftId: shift?._id?.toString(),
        shiftName: shift?.name || 'General Day Shift',
        status: explicitStatus || metrics.suggestedStatus,
        checkIn: time,
        totalBreakMinutes: metrics.totalBreakMinutes,
        workHours: metrics.workHours,
        lateMinutes: metrics.lateMinutes,
        earlyLeaveMinutes: metrics.earlyLeaveMinutes,
        overtimeHours: metrics.overtimeHours,
        workMode: workMode || 'On-Site',
        checkInMethod: geoCoords ? 'Geofence' : 'Live Clock',
        location: location || (workMode === 'Remote' ? 'Remote / WFH' : 'Main Office'),
        geoCoords,
        notes: notes || rec?.notes,
        markedBy: req.user?.name || 'Live Clock',
        updatedAt: new Date()
      };
      rec = await Attendance.findOneAndUpdate(
        { employeeId: emp._id.toString(), date },
        { $set: payload },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
    } else if (action === 'break_start') {
      if (!rec || !rec.checkIn) return res.status(400).json({ error: 'Employee must check in before starting a break' });
      const breaks = Array.isArray(rec.breaks) ? [...rec.breaks] : [];
      if (breaks.some((b: any) => !b.end)) return res.status(400).json({ error: 'An active break is already running' });
      breaks.push({ start: time, reason: reason || 'Break' });
      rec.breaks = breaks;
      rec.updatedAt = new Date();
      await rec.save();
    } else if (action === 'break_end') {
      if (!rec || !Array.isArray(rec.breaks)) return res.status(400).json({ error: 'No active break found' });
      const openIdx = rec.breaks.findIndex((b: any) => !b.end);
      if (openIdx === -1) return res.status(400).json({ error: 'No active break found' });
      const s = parseTimeMinutes(rec.breaks[openIdx].start);
      const e = parseTimeMinutes(time);
      let dur = 0;
      if (s !== null && e !== null) {
        dur = e - s;
        if (dur < 0) dur += 24 * 60;
      }
      rec.breaks[openIdx].end = time;
      rec.breaks[openIdx].durationMinutes = dur;
      const metrics = computeServerAttendanceMetrics({
        checkIn: rec.checkIn,
        checkOut: rec.checkOut,
        breaks: rec.breaks,
        shift,
        policy,
        explicitStatus: rec.status
      });
      rec.totalBreakMinutes = metrics.totalBreakMinutes;
      rec.workHours = metrics.workHours;
      rec.overtimeHours = metrics.overtimeHours;
      rec.updatedAt = new Date();
      await rec.save();
    } else if (action === 'check_out') {
      if (!rec) return res.status(400).json({ error: 'No check-in found for today' });
      // Close any open break automatically
      const breaks = Array.isArray(rec.breaks) ? rec.breaks.map((b: any) => {
        if (!b.end) {
          const s = parseTimeMinutes(b.start);
          const e = parseTimeMinutes(time);
          let dur = s !== null && e !== null ? e - s : 0;
          if (dur < 0) dur += 24 * 60;
          return { ...b, end: time, durationMinutes: dur };
        }
        return b;
      }) : [];
      const preserveSpecial = rec.status === 'WFH' || rec.status === 'On Duty' ? rec.status : undefined;
      const metrics = computeServerAttendanceMetrics({
        checkIn: rec.checkIn,
        checkOut: time,
        breaks,
        totalBreakMinutes: breaks.length > 0 ? undefined : rec.totalBreakMinutes,
        shift,
        policy,
        explicitStatus: preserveSpecial
      });
      rec.breaks = breaks;
      rec.checkOut = time;
      rec.totalBreakMinutes = metrics.totalBreakMinutes;
      rec.workHours = metrics.workHours;
      rec.lateMinutes = metrics.lateMinutes;
      rec.earlyLeaveMinutes = metrics.earlyLeaveMinutes;
      rec.overtimeHours = metrics.overtimeHours;
      rec.status = preserveSpecial || metrics.suggestedStatus;
      if (notes) rec.notes = notes;
      rec.updatedAt = new Date();
      await rec.save();
    } else {
      return res.status(400).json({ error: 'Invalid punch action' });
    }

    await logAudit(req, 'UPDATE', 'Attendance', rec._id.toString(), {
      action,
      employeeName: emp.name,
      date,
      time,
      status: rec.status
    });
    res.json(rec);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/api/attendance/bulk', authenticateToken, requirePermission('attendance', 'edit'), async (req: any, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (items.length === 0) return res.status(400).json({ error: 'No attendance items provided' });

    const allEmps: any[] = await Employee.find();
    const allShifts: any[] = await WorkShift.find();
    const defaultShift = allShifts.find((s) => s.isDefault) || allShifts[0];
    const policy = await getOrCreatePolicy();
    const results: any[] = [];
    const errors: string[] = [];

    for (const item of items) {
      const emp = allEmps.find(
        (e) =>
          (item.employeeId && e._id.toString() === String(item.employeeId)) ||
          (item.employeeCode && (e.employeeCode || '').toLowerCase() === String(item.employeeCode).trim().toLowerCase()) ||
          (item.employeeName && e.name.toLowerCase() === String(item.employeeName).trim().toLowerCase())
      );
      if (!emp) {
        errors.push(`Employee not found: ${item.employeeCode || item.employeeName || item.employeeId}`);
        continue;
      }
      const date = String(item.date || toLocalIsoDate()).slice(0, 10);
      const shift = allShifts.find((s) => s._id.toString() === (item.shiftId || emp.shiftId)) || defaultShift;
      const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
      const checkIn = item.checkIn !== undefined ? item.checkIn : (!nonWorking.includes(item.status) ? shift?.startTime || '09:30' : '');
      const checkOut = item.checkOut !== undefined ? item.checkOut : (!nonWorking.includes(item.status) ? shift?.endTime || '18:30' : '');
      const metrics =
        checkIn || checkOut
          ? computeServerAttendanceMetrics({
              checkIn: checkIn || undefined,
              checkOut: checkOut || undefined,
              totalBreakMinutes: item.totalBreakMinutes ?? (item.status === 'Half Day' ? 15 : shift?.breakMinutes ?? 60),
              shift,
              policy,
              explicitStatus: item.status
            })
          : { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: item.status || 'Absent' };

      const saved = await Attendance.findOneAndUpdate(
        { employeeId: emp._id.toString(), date },
        {
          $set: {
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeCode: emp.employeeCode,
            department: emp.department || 'Operations',
            date,
            shiftId: shift?._id?.toString(),
            shiftName: shift?.name || 'General Day Shift',
            status: item.status || metrics.suggestedStatus,
            checkIn: checkIn || undefined,
            checkOut: checkOut || undefined,
            totalBreakMinutes: metrics.totalBreakMinutes,
            workHours: metrics.workHours,
            lateMinutes: metrics.lateMinutes,
            earlyLeaveMinutes: metrics.earlyLeaveMinutes,
            overtimeHours: metrics.overtimeHours,
            workMode: item.workMode || (item.status === 'WFH' ? 'Remote' : item.status === 'On Duty' ? 'Field' : 'On-Site'),
            checkInMethod: item.checkInMethod || 'Bulk Import',
            location: item.location || (item.status === 'WFH' ? 'Remote / WFH' : 'Main Office'),
            notes: item.notes,
            markedBy: req.user?.name || 'Bulk Action',
            updatedAt: new Date()
          }
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
      results.push(saved);
    }

    await logAudit(req, 'CREATE', 'Attendance', 'BULK', { count: results.length, errors: errors.length });
    res.json({ saved: results.length, errors, records: results });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.put('/api/attendance/:id', authenticateToken, requirePermission('attendance', 'edit'), async (req: any, res) => {
  try {
    const existing: any = await Attendance.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Attendance record not found' });
    const emp: any = await Employee.findById(existing.employeeId).catch(() => null);
    const shift = await resolveShiftForEmployee(emp, req.body.shiftId || existing.shiftId);
    const policy = await getOrCreatePolicy();
    const checkIn = req.body.checkIn !== undefined ? req.body.checkIn : existing.checkIn;
    const checkOut = req.body.checkOut !== undefined ? req.body.checkOut : existing.checkOut;
    const status = req.body.status ?? existing.status;
    const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
    const metrics =
      nonWorking.includes(status) && !checkIn
        ? { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: status }
        : computeServerAttendanceMetrics({
            checkIn,
            checkOut,
            breaks: req.body.breaks ?? existing.breaks,
            totalBreakMinutes: req.body.totalBreakMinutes ?? existing.totalBreakMinutes,
            shift,
            policy,
            explicitStatus: status
          });

    const updated = await Attendance.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        shiftId: shift?._id?.toString(),
        shiftName: shift?.name || existing.shiftName,
        status,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        totalBreakMinutes: metrics.totalBreakMinutes,
        workHours: metrics.workHours,
        lateMinutes: metrics.lateMinutes,
        earlyLeaveMinutes: metrics.earlyLeaveMinutes,
        overtimeHours: metrics.overtimeHours,
        updatedAt: new Date()
      },
      { returnDocument: 'after' }
    );
    await logAudit(req, 'UPDATE', 'Attendance', req.params.id, { employeeName: existing.employeeName, date: existing.date, status });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.patch('/api/attendance/:id/overtime', authenticateToken, requirePermission('attendance', 'approve'), async (req: any, res) => {
  try {
    const overtimeApproved = Boolean(req.body.overtimeApproved);
    const updated = await Attendance.findByIdAndUpdate(
      req.params.id,
      { overtimeApproved, updatedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Attendance record not found' });
    await logAudit(req, 'UPDATE', 'Attendance', req.params.id, { overtimeApproved, overtimeHours: updated.overtimeHours });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.post('/api/attendance/overtime/approve-bulk', authenticateToken, requirePermission('attendance', 'approve'), async (req: any, res) => {
  try {
    const { month, approved } = req.body;
    const filter: any = { overtimeHours: { $gt: 0 } };
    if (month) filter.date = new RegExp(`^${String(month).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    const r = await Attendance.updateMany(filter, { overtimeApproved: Boolean(approved), updatedAt: new Date() });
    await logAudit(req, 'UPDATE', 'Attendance', month || 'ALL', { action: 'BULK_OT_APPROVAL', approved: Boolean(approved), count: r.modifiedCount });
    res.json({ updated: r.modifiedCount });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.delete('/api/attendance/:id', authenticateToken, requirePermission('attendance', 'delete'), async (req, res) => {
  try {
    await Attendance.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Attendance', req.params.id);
    res.json({ message: 'Attendance record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Leaves CRUD + Approval Auto-Sync
app.get('/api/leaves', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  const u = (req as any).user;
  const filter: any = {};
  if (req.query.status && req.query.status !== 'ALL') filter.status = String(req.query.status);
  if (!isAttendanceTeamScope(u)) {
    const selfEmp = await findOrProvisionCallerEmployee(u, true);
    if (!selfEmp) return res.json([]);
    filter.employeeId = selfEmp._id.toString();
  } else if (req.query.employeeId) {
    filter.employeeId = String(req.query.employeeId);
  }
  res.json(await LeaveRequest.find(filter).sort({ appliedOn: -1 }));
});

app.post('/api/leaves', authenticateToken, requirePermission('attendance', 'create'), async (req, res) => {
  try {
    const u = (req as any).user;
    let targetEmpId = req.body.employeeId;
    if (!isAttendanceTeamScope(u)) {
      const selfEmp = await findOrProvisionCallerEmployee(u, true);
      if (!selfEmp) return res.status(403).json({ error: 'No linked employee profile found for your account' });
      if (targetEmpId && String(targetEmpId) !== String(selfEmp._id)) {
        return res.status(403).json({ error: 'Staff self-service can only apply leave for your own profile' });
      }
      targetEmpId = selfEmp._id.toString();
    }
    const emp: any = await Employee.findById(targetEmpId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    const leave = await LeaveRequest.create({
      ...req.body,
      employeeId: emp._id.toString(),
      employeeName: emp.name,
      department: emp.department || 'Operations',
      days: Number(req.body.days || 1),
      appliedOn: new Date()
    });
    await logAudit(req, 'CREATE', 'LeaveRequest', leave._id.toString(), { employeeName: emp.name, leaveType: leave.leaveType, days: leave.days });
    res.status(201).json(leave);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.patch('/api/leaves/:id/status', authenticateToken, requirePermission('attendance', 'approve'), async (req: any, res) => {
  try {
    const { status, reviewerNote } = req.body;
    const leave: any = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ error: 'Leave request not found' });

    leave.status = status;
    leave.reviewerNote = reviewerNote;
    leave.reviewedBy = req.user?.name || 'Admin';
    leave.reviewedAt = new Date();
    await leave.save();

    // Auto-sync approved leave dates into Attendance register
    if (status === 'Approved') {
      const emp: any = await Employee.findById(leave.employeeId).catch(() => null);
      const shift = await resolveShiftForEmployee(emp);
      const holidays = await Holiday.find().lean();
      const holidaySet = new Set(holidays.map((h: any) => h.date));
      const weeklyOffs = emp?.weeklyOffDays?.length ? emp.weeklyOffDays : shift?.weeklyOffDays || [0];

      for (const dt of enumerateIsoDates(leave.startDate, leave.endDate)) {
        if (holidaySet.has(dt) || weeklyOffs.includes(getIsoDayOfWeek(dt))) continue;
        await Attendance.findOneAndUpdate(
          { employeeId: leave.employeeId, date: dt },
          {
            $set: {
              employeeId: leave.employeeId,
              employeeName: leave.employeeName,
              employeeCode: emp?.employeeCode,
              department: leave.department || emp?.department || 'Operations',
              date: dt,
              shiftId: shift?._id?.toString(),
              shiftName: shift?.name || 'General Day Shift',
              status: leave.isHalfDay ? 'Half Day' : 'On Leave',
              workHours: 0,
              lateMinutes: 0,
              earlyLeaveMinutes: 0,
              overtimeHours: 0,
              totalBreakMinutes: 0,
              workMode: 'On-Site',
              checkInMethod: 'Manual',
              notes: `${leave.leaveType}: ${leave.reason}`,
              markedBy: `Leave Approved (${req.user?.name || 'Admin'})`,
              updatedAt: new Date()
            }
          },
          { upsert: true, setDefaultsOnInsert: true }
        );
      }
    }

    await logAudit(req, 'UPDATE', 'LeaveRequest', leave._id.toString(), { employeeName: leave.employeeName, status });
    res.json(leave);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.delete('/api/leaves/:id', authenticateToken, requirePermission('attendance', 'delete'), async (req, res) => {
  try {
    await LeaveRequest.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'LeaveRequest', req.params.id);
    res.json({ message: 'Leave request deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Attendance Regularization Queue
app.get('/api/regularizations', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  const u = (req as any).user;
  const filter: any = {};
  if (!isAttendanceTeamScope(u)) {
    const selfEmp = await findOrProvisionCallerEmployee(u, true);
    if (!selfEmp) return res.json([]);
    filter.employeeId = selfEmp._id.toString();
  }
  res.json(await AttendanceRegularization.find(filter).sort({ createdAt: -1 }));
});

app.post('/api/regularizations', authenticateToken, requirePermission('attendance', 'create'), async (req, res) => {
  try {
    const u = (req as any).user;
    let targetEmpId = req.body.employeeId;
    if (!isAttendanceTeamScope(u)) {
      const selfEmp = await findOrProvisionCallerEmployee(u, true);
      if (!selfEmp) return res.status(403).json({ error: 'No linked employee profile found for your account' });
      if (targetEmpId && String(targetEmpId) !== String(selfEmp._id)) {
        return res.status(403).json({ error: 'Staff self-service can only submit correction requests for your own profile' });
      }
      targetEmpId = selfEmp._id.toString();
    }
    const emp: any = await Employee.findById(targetEmpId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    const reg = await AttendanceRegularization.create({
      ...req.body,
      employeeId: emp._id.toString(),
      employeeName: emp.name,
      department: emp.department || 'Operations'
    });
    await logAudit(req, 'CREATE', 'AttendanceRegularization', reg._id.toString(), { employeeName: emp.name, date: reg.date, requestType: reg.requestType });
    res.status(201).json(reg);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.patch('/api/regularizations/:id/status', authenticateToken, requirePermission('attendance', 'approve'), async (req: any, res) => {
  try {
    const { status, reviewerNote } = req.body;
    const reg: any = await AttendanceRegularization.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Regularization request not found' });

    reg.status = status;
    reg.reviewerNote = reviewerNote;
    reg.reviewedBy = req.user?.name || 'Admin';
    reg.reviewedAt = new Date();
    await reg.save();

    if (status === 'Approved') {
      const emp: any = await Employee.findById(reg.employeeId).catch(() => null);
      const shift = await resolveShiftForEmployee(emp);
      const policy = await getOrCreatePolicy();
      const metrics = computeServerAttendanceMetrics({
        checkIn: reg.requestedCheckIn,
        checkOut: reg.requestedCheckOut,
        totalBreakMinutes: shift?.breakMinutes ?? 60,
        shift,
        policy,
        explicitStatus: reg.requestedStatus
      });
      await Attendance.findOneAndUpdate(
        { employeeId: reg.employeeId, date: reg.date },
        {
          $set: {
            employeeId: reg.employeeId,
            employeeName: reg.employeeName,
            employeeCode: emp?.employeeCode,
            department: reg.department || emp?.department || 'Operations',
            date: reg.date,
            shiftId: shift?._id?.toString(),
            shiftName: shift?.name || 'General Day Shift',
            status: reg.requestedStatus,
            checkIn: reg.requestedCheckIn || undefined,
            checkOut: reg.requestedCheckOut || undefined,
            totalBreakMinutes: metrics.totalBreakMinutes,
            workHours: metrics.workHours,
            lateMinutes: reg.requestType === 'Late Arrival Waiver' ? 0 : metrics.lateMinutes,
            earlyLeaveMinutes: metrics.earlyLeaveMinutes,
            overtimeHours: metrics.overtimeHours,
            workMode: reg.requestedStatus === 'WFH' ? 'Remote' : reg.requestedStatus === 'On Duty' ? 'Field' : 'On-Site',
            checkInMethod: 'Manual',
            regularized: true,
            regularizationReason: `${reg.requestType}: ${reg.reason}`,
            notes: reviewerNote ? `${reg.reason} (Approved: ${reviewerNote})` : reg.reason,
            markedBy: `Regularized (${req.user?.name || 'Admin'})`,
            updatedAt: new Date()
          }
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }

    await logAudit(req, 'UPDATE', 'AttendanceRegularization', reg._id.toString(), { employeeName: reg.employeeName, date: reg.date, status });
    res.json(reg);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.delete('/api/regularizations/:id', authenticateToken, requirePermission('attendance', 'delete'), async (req, res) => {
  try {
    await AttendanceRegularization.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'AttendanceRegularization', req.params.id);
    res.json({ message: 'Regularization deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Holidays
app.get('/api/holidays', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  res.json(await Holiday.find().sort({ date: 1 }));
});
app.post('/api/holidays', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    const h = await Holiday.create(req.body);
    await logAudit(req, 'CREATE', 'Holiday', h._id.toString(), { name: h.name, date: h.date });
    res.status(201).json(h);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/holidays/:id', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    const h = await Holiday.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!h) return res.status(404).json({ error: 'Holiday not found' });
    res.json(h);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.post('/api/holidays/:id/apply', authenticateToken, requirePermission('attendance', 'approve'), async (req: any, res) => {
  try {
    const h: any = await Holiday.findById(req.params.id);
    if (!h) return res.status(404).json({ error: 'Holiday not found' });
    const activeEmps: any[] = await Employee.find({ status: 'Active' });
    for (const emp of activeEmps) {
      await Attendance.findOneAndUpdate(
        { employeeId: emp._id.toString(), date: h.date },
        {
          $set: {
            employeeId: emp._id.toString(),
            employeeName: emp.name,
            employeeCode: emp.employeeCode,
            department: emp.department || 'Operations',
            date: h.date,
            shiftId: emp.shiftId,
            shiftName: emp.shiftName || 'General Day Shift',
            status: 'Holiday',
            workHours: 0,
            lateMinutes: 0,
            earlyLeaveMinutes: 0,
            overtimeHours: 0,
            totalBreakMinutes: 0,
            workMode: 'On-Site',
            checkInMethod: 'Manual',
            location: h.name,
            notes: `Holiday: ${h.name}`,
            markedBy: req.user?.name || 'Admin',
            updatedAt: new Date()
          }
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }
    await logAudit(req, 'UPDATE', 'Holiday', h._id.toString(), { action: 'APPLY_TO_ATTENDANCE', date: h.date, count: activeEmps.length });
    res.json({ applied: activeEmps.length, holiday: h });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/holidays/:id', authenticateToken, requirePermission('attendance', 'approve'), async (req, res) => {
  try {
    await Holiday.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Holiday', req.params.id);
    res.json({ message: 'Holiday deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Attendance Policy
app.get('/api/attendance-policy', authenticateToken, requireAnyPermission([['attendance', 'view'], ['staff', 'view']]), async (req, res) => {
  res.json(await getOrCreatePolicy());
});
app.put('/api/attendance-policy', authenticateToken, requireAnyPermission([['attendance', 'delete'], ['settings', 'edit']]), async (req, res) => {
  try {
    const policy = await getOrCreatePolicy();
    Object.assign(policy, req.body);
    await policy.save();
    await logAudit(req, 'UPDATE', 'AttendancePolicy', policy._id.toString(), {
      standardWorkingDaysPerMonth: policy.standardWorkingDaysPerMonth,
      overtimeEnabled: policy.overtimeEnabled,
      enableLatePenalty: policy.enableLatePenalty
    });
    res.json(policy);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// GST Filings CRUD
// ----------------------------------------------------
app.get('/api/gst-filings', authenticateToken, requirePermission('gst', 'view'), async (req, res) => {
  res.json(await GstFiling.find().sort({ createdAt: -1 }));
});
app.post('/api/gst-filings', authenticateToken, requirePermission('gst', 'create'), async (req, res) => {
  try {
    const outputTax = Number(req.body.outputTax || 0);
    const inputTaxCredit = Number(req.body.inputTaxCredit || 0);
    const netPayable = req.body.netPayable !== undefined ? Number(req.body.netPayable) : Math.max(0, outputTax - inputTaxCredit);
    const filing = await GstFiling.create({ ...req.body, outputTax, inputTaxCredit, netPayable });
    await logAudit(req, 'CREATE', 'GstFiling', filing._id.toString(), { returnType: filing.returnType, period: filing.period });
    res.status(201).json(filing);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/gst-filings/:id', authenticateToken, requirePermission('gst', 'edit'), async (req, res) => {
  try {
    const filing = await GstFiling.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!filing) return res.status(404).json({ error: 'GST filing not found' });
    await logAudit(req, 'UPDATE', 'GstFiling', req.params.id, { status: filing.status, period: filing.period });
    res.json(filing);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/gst-filings/:id', authenticateToken, requirePermission('gst', 'delete'), async (req, res) => {
  try {
    await GstFiling.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'GstFiling', req.params.id);
    res.json({ message: 'GST filing deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Audit Logs CRUD
// ----------------------------------------------------
app.get('/api/audit-logs', authenticateToken, requirePermission('audit-logs', 'view'), async (req, res) => {
  const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(200);
  res.json(logs);
});
app.post('/api/audit-logs', authenticateToken, requirePermission('audit-logs', 'create'), async (req, res) => {
  try {
    const user = (req as any).user;
    const log = await AuditLog.create({
      userId: user?.userId || null,
      userName: req.body.userName || user?.name || 'Admin',
      action: req.body.action || 'CREATE',
      collectionName: req.body.collectionName || 'ComplianceNote',
      recordId: req.body.recordId || '',
      details: req.body.details || { note: req.body.note || '' },
      ipAddress: req.ip || '127.0.0.1'
    });
    res.status(201).json(log);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/audit-logs/:id', authenticateToken, requirePermission('audit-logs', 'delete'), async (req, res) => {
  try {
    await AuditLog.findByIdAndDelete(req.params.id);
    res.json({ message: 'Audit log deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/audit-logs', authenticateToken, requirePermission('audit-logs', 'delete'), async (req, res) => {
  try {
    await AuditLog.deleteMany({});
    await logAudit(req, 'DELETE', 'AuditLog', '', { message: 'Cleared audit log history' });
    res.json({ message: 'Audit logs cleared' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Vehicles & Fleet Management CRUD + Document Uploads
// ----------------------------------------------------
app.get('/api/vehicles', authenticateToken, requirePermission('vehicles', 'view'), async (req, res) => {
  try {
    const vehicles = await Vehicle.find().sort({ createdAt: -1 });
    res.json(vehicles);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/vehicles/:id', authenticateToken, requirePermission('vehicles', 'view'), async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/vehicles', authenticateToken, requirePermission('vehicles', 'create'), async (req, res) => {
  try {
    const payload = {
      ...req.body,
      registrationNumber: String(req.body.registrationNumber || '').trim().toUpperCase(),
      odometerKm: Number(req.body.odometerKm || 0),
      year: req.body.year ? Number(req.body.year) : undefined,
      documents: Array.isArray(req.body.documents) ? req.body.documents : [],
      updatedAt: new Date()
    };
    if (!payload.registrationNumber || !payload.vehicleName) {
      return res.status(400).json({ error: 'Registration number and vehicle name are required' });
    }
    const existing = await Vehicle.findOne({ registrationNumber: payload.registrationNumber });
    if (existing) {
      return res.status(400).json({ error: `Vehicle ${payload.registrationNumber} already exists` });
    }
    const vehicle = await Vehicle.create(payload);
    await logAudit(req, 'CREATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      vehicleName: vehicle.vehicleName,
      status: vehicle.status,
      documentsCount: vehicle.documents?.length || 0
    });
    res.status(201).json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/vehicles/:id', authenticateToken, requirePermission('vehicles', 'edit'), async (req, res) => {
  try {
    const payload: any = {
      ...req.body,
      updatedAt: new Date()
    };
    if (payload.registrationNumber) {
      payload.registrationNumber = String(payload.registrationNumber).trim().toUpperCase();
    }
    if (payload.odometerKm !== undefined) {
      payload.odometerKm = Number(payload.odometerKm || 0);
    }
    if (payload.year !== undefined && payload.year !== '') {
      payload.year = Number(payload.year);
    }
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, payload, { returnDocument: 'after' });
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await logAudit(req, 'UPDATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      status: vehicle.status,
      documentsCount: vehicle.documents?.length || 0
    });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/vehicles/:id/status', authenticateToken, requirePermission('vehicles', 'edit'), async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['Active', 'On Trip', 'Under Maintenance', 'Idle', 'Inactive'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid vehicle status' });
    }
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { status, updatedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await logAudit(req, 'UPDATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      status
    });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/vehicles/:id', authenticateToken, requirePermission('vehicles', 'delete'), async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await Promise.all([
      VehicleService.deleteMany({ vehicleId: req.params.id }),
      VehicleTrip.deleteMany({ vehicleId: req.params.id }),
      VehicleFuel.deleteMany({ vehicleId: req.params.id })
    ]);
    await logAudit(req, 'DELETE', 'Vehicle', req.params.id, {
      registrationNumber: vehicle.registrationNumber,
      vehicleName: vehicle.vehicleName
    });
    res.json({ message: 'Vehicle deleted' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Helper: keep Vehicle master odometer, service schedule, and status synchronized with fleet logs
async function syncVehicleFromService(doc: any) {
  const veh: any = await Vehicle.findById(doc.vehicleId);
  if (!veh) return;
  const nextOdo = Number(doc.odometerKm || 0);
  if (nextOdo > Number(veh.odometerKm || 0)) veh.odometerKm = nextOdo;
  if (doc.status === 'Completed') {
    veh.lastServiceDate = doc.serviceDate || veh.lastServiceDate;
    if (doc.nextServiceDate) veh.nextServiceDate = doc.nextServiceDate;
    if (doc.nextServiceOdometerKm) veh.nextServiceOdometerKm = Number(doc.nextServiceOdometerKm);
    if (veh.status === 'Under Maintenance') veh.status = 'Active';
  } else if (doc.status === 'In Progress') {
    veh.status = 'Under Maintenance';
  }
  veh.updatedAt = new Date();
  await veh.save();
}

async function syncVehicleFromTrip(doc: any) {
  const veh: any = await Vehicle.findById(doc.vehicleId);
  if (!veh) return;
  const maxOdo = Math.max(Number(doc.startOdometerKm || 0), Number(doc.endOdometerKm || 0));
  if (maxOdo > Number(veh.odometerKm || 0)) veh.odometerKm = maxOdo;
  if (doc.driverName) veh.driverName = doc.driverName;
  if (doc.driverPhone) veh.driverPhone = doc.driverPhone;
  if (doc.status === 'In Transit') {
    veh.status = 'On Trip';
    if (doc.origin && doc.destination) veh.currentLocation = `${doc.origin} → ${doc.destination}`;
  } else if (doc.status === 'Completed') {
    if (doc.destination) veh.currentLocation = doc.destination;
    if (veh.status === 'On Trip') veh.status = 'Active';
  }
  veh.updatedAt = new Date();
  await veh.save();
}

// Vehicle Service & Repairs Logs
app.get('/api/vehicle-services', authenticateToken, requirePermission('vehicles', 'view'), async (_req, res) => {
  res.json(await VehicleService.find().sort({ serviceDate: -1, createdAt: -1 }));
});
app.post('/api/vehicle-services', authenticateToken, requirePermission('vehicles', 'create'), async (req, res) => {
  try {
    const veh: any = await Vehicle.findById(req.body.vehicleId);
    if (!veh) return res.status(404).json({ error: 'Vehicle not found' });
    const record = await VehicleService.create({
      ...req.body,
      vehicleId: veh._id.toString(),
      registrationNumber: veh.registrationNumber,
      vehicleName: veh.vehicleName,
      odometerKm: Number(req.body.odometerKm ?? veh.odometerKm ?? 0),
      nextServiceOdometerKm: req.body.nextServiceOdometerKm ? Number(req.body.nextServiceOdometerKm) : undefined,
      cost: Number(req.body.cost || 0)
    });
    await syncVehicleFromService(record);
    await logAudit(req, 'CREATE', 'VehicleService', record._id.toString(), {
      registrationNumber: veh.registrationNumber,
      serviceType: record.serviceType,
      cost: record.cost,
      status: record.status
    });
    res.status(201).json(record);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/vehicle-services/:id', authenticateToken, requirePermission('vehicles', 'edit'), async (req, res) => {
  try {
    const record = await VehicleService.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        odometerKm: req.body.odometerKm !== undefined ? Number(req.body.odometerKm) : undefined,
        nextServiceOdometerKm: req.body.nextServiceOdometerKm !== undefined ? Number(req.body.nextServiceOdometerKm) : undefined,
        cost: req.body.cost !== undefined ? Number(req.body.cost) : undefined
      },
      { returnDocument: 'after' }
    );
    if (!record) return res.status(404).json({ error: 'Service record not found' });
    await syncVehicleFromService(record);
    await logAudit(req, 'UPDATE', 'VehicleService', record._id.toString(), { status: record.status, cost: record.cost });
    res.json(record);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/vehicle-services/:id', authenticateToken, requirePermission('vehicles', 'delete'), async (req, res) => {
  try {
    await VehicleService.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'VehicleService', req.params.id);
    res.json({ message: 'Service record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Vehicle Trips & Dispatch Sheets
app.get('/api/vehicle-trips', authenticateToken, requirePermission('vehicles', 'view'), async (_req, res) => {
  res.json(await VehicleTrip.find().sort({ departureDate: -1, createdAt: -1 }));
});
app.post('/api/vehicle-trips', authenticateToken, requirePermission('vehicles', 'create'), async (req, res) => {
  try {
    const veh: any = await Vehicle.findById(req.body.vehicleId);
    if (!veh) return res.status(404).json({ error: 'Vehicle not found' });
    const startOdo = Number(req.body.startOdometerKm ?? veh.odometerKm ?? 0);
    const endOdo = req.body.endOdometerKm !== undefined && req.body.endOdometerKm !== '' ? Number(req.body.endOdometerKm) : undefined;
    const distanceKm = endOdo !== undefined && endOdo >= startOdo ? endOdo - startOdo : Number(req.body.distanceKm || 0);
    const record = await VehicleTrip.create({
      ...req.body,
      tripNumber: req.body.tripNumber || `TRP-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      vehicleId: veh._id.toString(),
      registrationNumber: veh.registrationNumber,
      vehicleName: veh.vehicleName,
      driverName: req.body.driverName || veh.driverName || 'Assigned Driver',
      driverPhone: req.body.driverPhone || veh.driverPhone || '',
      startOdometerKm: startOdo,
      endOdometerKm: endOdo,
      distanceKm,
      freightRevenue: Number(req.body.freightRevenue || 0),
      tripExpense: Number(req.body.tripExpense || 0)
    });
    await syncVehicleFromTrip(record);
    await logAudit(req, 'CREATE', 'VehicleTrip', record._id.toString(), {
      tripNumber: record.tripNumber,
      registrationNumber: veh.registrationNumber,
      route: `${record.origin} -> ${record.destination}`
    });
    res.status(201).json(record);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/vehicle-trips/:id', authenticateToken, requirePermission('vehicles', 'edit'), async (req, res) => {
  try {
    const existing: any = await VehicleTrip.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Trip record not found' });
    const startOdo = Number(req.body.startOdometerKm ?? existing.startOdometerKm ?? 0);
    const endOdo = req.body.endOdometerKm !== undefined && req.body.endOdometerKm !== '' ? Number(req.body.endOdometerKm) : existing.endOdometerKm;
    const distanceKm = endOdo !== undefined && endOdo >= startOdo ? endOdo - startOdo : Number(req.body.distanceKm ?? existing.distanceKm ?? 0);
    const updated = await VehicleTrip.findByIdAndUpdate(
      req.params.id,
      { ...req.body, startOdometerKm: startOdo, endOdometerKm: endOdo, distanceKm },
      { returnDocument: 'after' }
    );
    await syncVehicleFromTrip(updated);
    await logAudit(req, 'UPDATE', 'VehicleTrip', req.params.id, { status: updated?.status, distanceKm });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/vehicle-trips/:id', authenticateToken, requirePermission('vehicles', 'delete'), async (req, res) => {
  try {
    await VehicleTrip.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'VehicleTrip', req.params.id);
    res.json({ message: 'Trip record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Vehicle Fuel & Mileage Logs
app.get('/api/vehicle-fuel', authenticateToken, requirePermission('vehicles', 'view'), async (_req, res) => {
  res.json(await VehicleFuel.find().sort({ date: -1, createdAt: -1 }));
});
app.post('/api/vehicle-fuel', authenticateToken, requirePermission('vehicles', 'create'), async (req, res) => {
  try {
    const veh: any = await Vehicle.findById(req.body.vehicleId);
    if (!veh) return res.status(404).json({ error: 'Vehicle not found' });
    const litres = Number(req.body.litres || 0);
    const rate = Number(req.body.ratePerLitre || 0);
    const odo = Number(req.body.odometerKm || veh.odometerKm || 0);
    const prevFuel: any = await VehicleFuel.findOne({ vehicleId: veh._id.toString(), odometerKm: { $lt: odo } }).sort({ odometerKm: -1 }).lean();
    const prevOdo = prevFuel?.odometerKm;
    const mileageKmpl = prevOdo && odo > prevOdo && litres > 0 ? Number(((odo - prevOdo) / litres).toFixed(1)) : undefined;
    const totalCost = req.body.totalCost !== undefined && Number(req.body.totalCost) > 0
      ? Number(req.body.totalCost)
      : Number((litres * rate).toFixed(2));
    const record = await VehicleFuel.create({
      ...req.body,
      vehicleId: veh._id.toString(),
      registrationNumber: veh.registrationNumber,
      vehicleName: veh.vehicleName,
      fuelType: req.body.fuelType || veh.fuelType,
      litres,
      ratePerLitre: rate,
      totalCost,
      odometerKm: odo,
      previousOdometerKm: prevOdo,
      mileageKmpl
    });
    if (odo > Number(veh.odometerKm || 0)) {
      veh.odometerKm = odo;
      veh.updatedAt = new Date();
      await veh.save();
    }
    await logAudit(req, 'CREATE', 'VehicleFuel', record._id.toString(), {
      registrationNumber: veh.registrationNumber,
      litres,
      totalCost,
      mileageKmpl
    });
    res.status(201).json(record);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/vehicle-fuel/:id', authenticateToken, requirePermission('vehicles', 'edit'), async (req, res) => {
  try {
    const litres = Number(req.body.litres || 0);
    const rate = Number(req.body.ratePerLitre || 0);
    const odo = Number(req.body.odometerKm || 0);
    const totalCost = req.body.totalCost !== undefined ? Number(req.body.totalCost) : Number((litres * rate).toFixed(2));
    const updated = await VehicleFuel.findByIdAndUpdate(
      req.params.id,
      { ...req.body, litres, ratePerLitre: rate, odometerKm: odo, totalCost },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Fuel record not found' });
    await logAudit(req, 'UPDATE', 'VehicleFuel', updated._id.toString(), { litres, totalCost });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/vehicle-fuel/:id', authenticateToken, requirePermission('vehicles', 'delete'), async (req, res) => {
  try {
    await VehicleFuel.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'VehicleFuel', req.params.id);
    res.json({ message: 'Fuel record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Settings CRUD
// ----------------------------------------------------
app.get('/api/settings', async (req, res) => {
  const set = (await Settings.findOne()) || (await Settings.create({}));
  res.json(set);
});
app.put('/api/settings/:id', authenticateToken, requirePermission('settings', 'edit'), async (req, res) => {
  try {
    const set = await Settings.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    await logAudit(req, 'UPDATE', 'Settings', req.params.id, { businessName: set?.businessName });
    res.json(set);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.post('/api/settings/reset', authenticateToken, requirePermission('settings', 'manage'), async (req, res) => {
  try {
    let set = await Settings.findOne();
    if (set) {
      Object.assign(set, DEFAULT_SETTINGS);
      await set.save();
    } else {
      set = await Settings.create(DEFAULT_SETTINGS);
    }
    await logAudit(req, 'UPDATE', 'Settings', set._id.toString(), { message: 'Settings reset to defaults' });
    res.json(set);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Seed API (supports { reset: true } to cleanly reload full dummy DB across all pages)
app.post('/api/seed', async (req, res) => {
  try {
    const forceReset = Boolean(req.body?.reset || req.query.reset === 'true');
    const existingUsers = await User.countDocuments();
    if (forceReset && existingUsers > 0) {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      if (!token) return res.status(401).json({ error: 'Authentication required to reset database' });
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        const callerDoc: any = await User.findById(decoded.userId).lean();
        if (!callerDoc || callerDoc.isActive === false) return res.status(401).json({ error: 'Inactive or unknown account' });
        const authCtx = await resolveUserAuthContext(callerDoc);
        if (!hasPermission(authCtx, 'settings', 'manage')) {
          return res.status(403).json({ error: `Access denied: '${authCtx.role}' role cannot reset database`, code: 'FORBIDDEN' });
        }
      } catch {
        return res.status(401).json({ error: 'Invalid or expired token' });
      }
    }
    await seedDatabase(forceReset);
    res.json({ message: forceReset ? 'Full dummy database reset & loaded across all pages!' : 'Database seeded successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Global Express Error Handler & Process Stability
// ----------------------------------------------------
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Express route error:', err?.message || err);
  if (!res.headersSent) {
    res.status(err?.status || 500).json({ error: err?.message || 'Internal server error' });
  }
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection (server kept alive):', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception (server kept alive):', err);
});

// ----------------------------------------------------
// MongoDB Memory Server Startup & Server Listen
// ----------------------------------------------------
let activeMongod: MongoMemoryServer | null = null;

async function startServer() {
  try {
    let mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      activeMongod = await MongoMemoryServer.create();
      mongoUri = activeMongod.getUri();
      console.log('Started MongoMemoryServer at:', mongoUri);
    }
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err);
  }

  if (mongoose.connection.readyState === 1) {
    try {
      await seedDatabase();
    } catch (err) {
      console.error('Database seed warning:', err);
    }
  }

  let viteDevServer: { close: () => Promise<void> } | null = null;
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      appType: 'spa',
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {}
      }
    });
    viteDevServer = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('service-worker.js') ||
            filePath.endsWith('manifest.json')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        }
      })
    );
    app.get('*', (req, res) => {
      // Never serve index.html for missing JS/CSS/image assets
      if (/\.(js|mjs|css|png|jpg|jpeg|svg|ico|webp|woff2?|json|map)$/i.test(req.path)) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`BizERP Pro running on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Close the other running server or set PORT=3001.`);
    } else {
      console.error('HTTP server error:', err);
    }
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down BizERP Pro cleanly...`);
    try {
      if (typeof (httpServer as any).closeAllConnections === 'function') {
        (httpServer as any).closeAllConnections();
      }
      if (viteDevServer) {
        await viteDevServer.close();
      }
    } catch {}
    httpServer.close(async () => {
      try {
        await mongoose.disconnect();
        if (activeMongod) await activeMongod.stop();
      } catch {}
      process.exit(0);
    });
  };

  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
});
