import {
  User, RoleDefinition, Customer, Supplier, Product, Service, Sale, Purchase, Payment,
  Expense, Income, Account, CashTransaction, GeneralLedger, StockMovement,
  Employee, Salary, GstFiling, AuditLog, Settings, DashboardStats, SearchResultItem, Vehicle,
  VehicleServiceRecord, VehicleTripRecord, VehicleFuelRecord,
  WorkShift, AttendanceRecord, LeaveRequest, AttendanceRegularization, Holiday, AttendancePolicy
} from '../types';
import {
  DEFAULT_ROLES,
  PERMISSION_MODULES,
  getDefaultPermissionsForRole,
  hasAnyPermission,
  hasPermission,
  normalizePermissionList,
  resolveEffectivePermissions
} from '../utils/rbac';
import {
  DEFAULT_ATTENDANCE_POLICY,
  computeAttendanceMetrics,
  enumerateDates,
  getDayOfWeek,
  parseTimeToMinutes,
  shiftDateIso,
  toCurrentTimeHHMM,
  toLocalDateIso
} from '../utils/attendanceCalc';

const STORAGE_KEY = 'bizerp_pro_dummy_db_v2';

export interface DummyDatabase {
  users: Array<User & { password?: string }>;
  roles: RoleDefinition[];
  customers: Customer[];
  suppliers: Supplier[];
  categories: Array<{ _id: string; name: string; description: string }>;
  brands: Array<{ _id: string; name: string; description: string }>;
  products: Product[];
  services: Service[];
  sales: Sale[];
  purchases: Purchase[];
  payments: Payment[];
  expenses: Expense[];
  incomes: Income[];
  accounts: Account[];
  cashTransactions: CashTransaction[];
  generalLedger: GeneralLedger[];
  stockMovements: StockMovement[];
  employees: Employee[];
  salaries: Salary[];
  gstFilings: GstFiling[];
  vehicles: Vehicle[];
  vehicleServices: VehicleServiceRecord[];
  vehicleTrips: VehicleTripRecord[];
  vehicleFuel: VehicleFuelRecord[];
  shifts: WorkShift[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  regularizations: AttendanceRegularization[];
  holidays: Holiday[];
  attendancePolicy: AttendancePolicy;
  auditLogs: AuditLog[];
  settings: Settings;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function createInitialDummyDb(): DummyDatabase {
  const roles: RoleDefinition[] = DEFAULT_ROLES.map((r) => ({
    ...r,
    permissions: [...r.permissions],
    createdAt: daysAgo(180),
    updatedAt: daysAgo(180)
  }));

  const users: Array<User & { password?: string }> = [
    { id: 'usr_1', _id: 'usr_1', name: 'Super Admin', email: 'admin@bizerppro.in', password: 'admin123', role: 'Business Owner', useCustomPermissions: false, permissions: ['ALL'], isActive: true, createdAt: daysAgo(180) },
    { id: 'usr_2', _id: 'usr_2', name: 'Priya Sharma', email: 'priya@bizerppro.in', password: 'user123', role: 'Accountant', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Accountant'), isActive: true, createdAt: daysAgo(120) },
    { id: 'usr_3', _id: 'usr_3', name: 'Arjun Deshmukh', email: 'arjun@bizerppro.in', password: 'user123', role: 'Manager', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Manager'), isActive: true, createdAt: daysAgo(90) },
    { id: 'usr_4', _id: 'usr_4', name: 'Sneha Kulkarni', email: 'sneha@bizerppro.in', password: 'user123', role: 'Sales Staff', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Sales Staff'), isActive: true, createdAt: daysAgo(45) },
    { id: 'usr_5', _id: 'usr_5', name: 'Vikram Joshi', email: 'vikram@bizerppro.in', password: 'user123', role: 'Inventory Officer', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Inventory Officer'), isActive: true, createdAt: daysAgo(30) },
    { id: 'usr_6', _id: 'usr_6', name: 'Suresh Jadhav', email: 'suresh@bizerppro.in', password: 'user123', role: 'Fleet Coordinator', useCustomPermissions: false, permissions: getDefaultPermissionsForRole('Fleet Coordinator'), isActive: true, createdAt: daysAgo(20) }
  ];

  const accounts: Account[] = [
    { _id: 'acc_1', name: 'Cash in Hand', accountType: 'Cash', balance: 84500 },
    { _id: 'acc_2', name: 'HDFC Current Account', accountType: 'Bank', accountNumber: '50200012345678', bankName: 'HDFC Bank', ifscCode: 'HDFC0001234', balance: 485200 },
    { _id: 'acc_3', name: 'ICICI Business Savings', accountType: 'Bank', accountNumber: '004205009871', bankName: 'ICICI Bank', ifscCode: 'ICIC0000042', balance: 192500 },
    { _id: 'acc_4', name: 'UPI / Google Pay', accountType: 'UPI', accountNumber: 'bizerppro@okhdfcbank', balance: 46800 }
  ];

  const categories = [
    { _id: 'cat_1', name: 'Electronics', description: 'Computers, Monitors, Peripherals' },
    { _id: 'cat_2', name: 'Networking', description: 'Routers, Switches, Cables' },
    { _id: 'cat_3', name: 'Office Supplies', description: 'Printers, Toners, Stationery' },
    { _id: 'cat_4', name: 'Accessories', description: 'Hubs, Docks, Stands, Bags' },
    { _id: 'cat_5', name: 'Power & Backup', description: 'UPS, Surge Protectors, Inverters' }
  ];

  const brands = [
    { _id: 'brd_1', name: 'Dell', description: 'Enterprise computing' },
    { _id: 'brd_2', name: 'Samsung', description: 'Displays & SSD storage' },
    { _id: 'brd_3', name: 'HP', description: 'Printers & business hardware' },
    { _id: 'brd_4', name: 'Logitech', description: 'Office peripherals' },
    { _id: 'brd_5', name: 'TP-Link', description: 'Networking hardware' },
    { _id: 'brd_6', name: 'APC', description: 'Power backup solutions' }
  ];

  const customers: Customer[] = [
    { _id: 'cust_1', name: 'Rahul Traders', phone: '9876543210', email: 'rahul@traders.in', address: 'Shop 12, Market Yard', city: 'Pune', state: 'Maharashtra', pinCode: '411001', gstin: '27AAAAA0000A1Z5', openingBalance: 0, currentBalance: 14500, customerType: 'Wholesale', createdAt: daysAgo(150) },
    { _id: 'cust_2', name: 'Mehta Digital Solutions', phone: '9820112233', email: 'billing@mehtadigital.in', address: '205 Tech Park, Andheri East', city: 'Mumbai', state: 'Maharashtra', pinCode: '400069', gstin: '27AABCM1234F1Z8', openingBalance: 0, currentBalance: 0, customerType: 'Distributor', createdAt: daysAgo(135) },
    { _id: 'cust_3', name: 'Shree Ganesh Enterprises', phone: '9765001122', email: 'accounts@shreeganesh.in', address: 'Plot 8, Satpur MIDC', city: 'Nashik', state: 'Maharashtra', pinCode: '422007', gstin: '27AAECS4455K1Z2', openingBalance: 5000, currentBalance: 22800, customerType: 'Wholesale', createdAt: daysAgo(110) },
    { _id: 'cust_4', name: 'Kiran Retail Mart', phone: '9890123456', email: 'kiran.mart@gmail.com', address: 'MG Road, Camp', city: 'Bengaluru', state: 'Karnataka', pinCode: '560001', gstin: '29AABCK9911M1Z4', openingBalance: 0, currentBalance: 6400, customerType: 'Retail', createdAt: daysAgo(90) },
    { _id: 'cust_5', name: 'Patel Tech Distributors', phone: '9825098250', email: 'orders@pateltech.in', address: 'CG Road, Navrangpura', city: 'Ahmedabad', state: 'Gujarat', pinCode: '380009', gstin: '24AAACP7788N1Z6', openingBalance: 0, currentBalance: 0, customerType: 'Distributor', createdAt: daysAgo(70) },
    { _id: 'cust_6', name: 'Vikas Office Systems', phone: '9811223344', email: 'vikas@officesys.in', address: 'Nehru Place, Block B', city: 'New Delhi', state: 'Delhi', pinCode: '110019', gstin: '07AABCV3322P1Z1', openingBalance: 0, currentBalance: 18900, customerType: 'Wholesale', createdAt: daysAgo(50) },
    { _id: 'cust_7', name: 'Ananya Studio & Print', phone: '9922334455', email: 'hello@ananyastudio.in', address: 'FC Road, Deccan', city: 'Pune', state: 'Maharashtra', pinCode: '411004', gstin: '', openingBalance: 0, currentBalance: 0, customerType: 'Retail', createdAt: daysAgo(30) },
    { _id: 'cust_8', name: 'Deccan Logistics Hub', phone: '9849011223', email: 'finance@deccanlogistics.in', address: 'Hitech City, Phase 2', city: 'Hyderabad', state: 'Telangana', pinCode: '500081', gstin: '36AABCD8899Q1Z3', openingBalance: 0, currentBalance: 9200, customerType: 'Distributor', createdAt: daysAgo(15) }
  ];

  const suppliers: Supplier[] = [
    { _id: 'supp_1', name: 'Apex Distributors', phone: '9123456789', email: 'sales@apexdist.in', address: 'Plot 44, MIDC Industrial Area', state: 'Maharashtra', gstin: '27BBBBB1111B1Z2', openingBalance: 0, currentBalance: 18500, createdAt: daysAgo(160) },
    { _id: 'supp_2', name: 'Vertex Tech Imports', phone: '9898765432', email: 'orders@vertextech.in', address: 'Bandra Kurla Complex', state: 'Maharashtra', gstin: '27CCCVT2222C1Z9', openingBalance: 0, currentBalance: 0, createdAt: daysAgo(140) },
    { _id: 'supp_3', name: 'Global Micro Components', phone: '9845012345', email: 'supply@globalmicro.in', address: 'Electronic City Phase 1', state: 'Karnataka', gstin: '29AABCG5566D1Z7', openingBalance: 0, currentBalance: 24000, createdAt: daysAgo(100) },
    { _id: 'supp_4', name: 'Surya Office Wholesale', phone: '9826054321', email: 'billing@suryaoffice.in', address: 'Lamington Road', state: 'Maharashtra', gstin: '27AAACS6677E1Z5', openingBalance: 0, currentBalance: 7200, createdAt: daysAgo(80) },
    { _id: 'supp_5', name: 'NetLink India Pvt Ltd', phone: '9810987654', email: 'sales@netlinkindia.in', address: 'Okhla Industrial Estate', state: 'Delhi', gstin: '07AABCN1122F1Z3', openingBalance: 0, currentBalance: 0, createdAt: daysAgo(45) },
    { _id: 'supp_6', name: 'PowerGrid Backup Systems', phone: '9825112233', email: 'support@powergrid.in', address: 'GIDC Vatva', state: 'Gujarat', gstin: '24AAACP9988G1Z1', openingBalance: 0, currentBalance: 11400, createdAt: daysAgo(20) }
  ];

  const products: Product[] = [
    { _id: 'prod_1', name: 'Wireless Bluetooth Keyboard', code: 'PRD-001', barcode: '8901234567890', category: 'Electronics', brand: 'Dell', description: 'Ergonomic dual-mode wireless keyboard', purchasePrice: 800, sellingPrice: 1299, wholesalePrice: 1100, unit: 'Pcs', openingStock: 60, currentStock: 42, minimumStock: 10, gstRate: 18, hsnCode: '8471', supplierId: 'supp_1' },
    { _id: 'prod_2', name: '24" Full HD IPS Business Monitor', code: 'PRD-002', barcode: '8901234567891', category: 'Electronics', brand: 'Samsung', description: '75Hz borderless HDMI/DP display', purchasePrice: 7800, sellingPrice: 10500, wholesalePrice: 9600, unit: 'Pcs', openingStock: 15, currentStock: 3, minimumStock: 5, gstRate: 18, hsnCode: '8528', supplierId: 'supp_2' },
    { _id: 'prod_3', name: 'LaserJet Pro Toner Cartridge 88A', code: 'PRD-003', barcode: '8901234567892', category: 'Office Supplies', brand: 'HP', description: 'High-yield black laser toner', purchasePrice: 1450, sellingPrice: 2150, wholesalePrice: 1900, unit: 'Pcs', openingStock: 40, currentStock: 26, minimumStock: 8, gstRate: 12, hsnCode: '8443', supplierId: 'supp_4' },
    { _id: 'prod_4', name: 'Ergonomic Wireless Mouse M331', code: 'PRD-004', barcode: '8901234567893', category: 'Accessories', brand: 'Logitech', description: 'Silent click optical wireless mouse', purchasePrice: 520, sellingPrice: 899, wholesalePrice: 750, unit: 'Pcs', openingStock: 80, currentStock: 58, minimumStock: 15, gstRate: 18, hsnCode: '8471', supplierId: 'supp_1' },
    { _id: 'prod_5', name: 'Gigabit 8-Port Managed Switch', code: 'PRD-005', barcode: '8901234567894', category: 'Networking', brand: 'TP-Link', description: 'Metal chassis desktop rack switch', purchasePrice: 1650, sellingPrice: 2499, wholesalePrice: 2200, unit: 'Pcs', openingStock: 25, currentStock: 4, minimumStock: 6, gstRate: 18, hsnCode: '8517', supplierId: 'supp_5' },
    { _id: 'prod_6', name: '1TB NVMe Gen4 SSD Drive', code: 'PRD-006', barcode: '8901234567895', category: 'Electronics', brand: 'Samsung', description: 'High-speed internal M.2 solid state drive', purchasePrice: 4900, sellingPrice: 6850, wholesalePrice: 6200, unit: 'Pcs', openingStock: 30, currentStock: 19, minimumStock: 6, gstRate: 18, hsnCode: '8471', supplierId: 'supp_3' },
    { _id: 'prod_7', name: '600VA Line-Interactive UPS', code: 'PRD-007', barcode: '8901234567896', category: 'Power & Backup', brand: 'APC', description: 'Desktop battery backup with AVR', purchasePrice: 2300, sellingPrice: 3250, wholesalePrice: 2950, unit: 'Pcs', openingStock: 20, currentStock: 2, minimumStock: 5, gstRate: 18, hsnCode: '8504', supplierId: 'supp_6' },
    { _id: 'prod_8', name: 'USB-C 7-in-1 Multiport Hub', code: 'PRD-008', barcode: '8901234567897', category: 'Accessories', brand: 'Dell', description: 'HDMI 4K, PD 100W, Gigabit LAN, SD', purchasePrice: 1200, sellingPrice: 1999, wholesalePrice: 1750, unit: 'Pcs', openingStock: 45, currentStock: 31, minimumStock: 10, gstRate: 18, hsnCode: '8544', supplierId: 'supp_2' },
    { _id: 'prod_9', name: 'A4 Copier Paper Box (5 Reams)', code: 'PRD-009', barcode: '8901234567898', category: 'Office Supplies', brand: 'HP', description: '75 GSM bright white office paper', purchasePrice: 1100, sellingPrice: 1480, wholesalePrice: 1350, unit: 'Boxes', openingStock: 50, currentStock: 37, minimumStock: 10, gstRate: 12, hsnCode: '4802', supplierId: 'supp_4' },
    { _id: 'prod_10', name: 'Dual-Band Wi-Fi 6 Business Router', code: 'PRD-010', barcode: '8901234567899', category: 'Networking', brand: 'TP-Link', description: 'AX3000 Gigabit enterprise router', purchasePrice: 3100, sellingPrice: 4450, wholesalePrice: 4000, unit: 'Pcs', openingStock: 18, currentStock: 12, minimumStock: 4, gstRate: 18, hsnCode: '8517', supplierId: 'supp_5' }
  ];

  const services: Service[] = [
    { _id: 'srv_1', name: 'Computer Annual Maintenance (AMC)', code: 'SRV-001', description: 'Yearly hardware, OS, and preventive support per workstation', price: 5000, gstRate: 18, category: 'IT Services' },
    { _id: 'srv_2', name: 'Office Network Setup & Audit', code: 'SRV-002', description: 'Structured LAN cabling, Wi-Fi tuning & firewall hardening', price: 8500, gstRate: 18, category: 'Networking' },
    { _id: 'srv_3', name: 'Cloud Backup & Server Migration', code: 'SRV-003', description: 'Automated daily encrypted backup configuration', price: 12000, gstRate: 18, category: 'Cloud & IT' },
    { _id: 'srv_4', name: 'ERP & GST Billing Staff Training', code: 'SRV-004', description: 'Full-day hands-on onboarding workshop for accounting staff', price: 6500, gstRate: 18, category: 'Consulting' },
    { _id: 'srv_5', name: 'Printer & Toner Preventive Servicing', code: 'SRV-005', description: 'Laser printer drum cleaning and roller calibration', price: 1200, gstRate: 18, category: 'Maintenance' },
    { _id: 'srv_6', name: 'On-Site Hardware Diagnostic Visit', code: 'SRV-006', description: 'Same-day technician visit within city limits', price: 950, gstRate: 18, category: 'Support' }
  ];

  const makeDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 11, 30).toISOString();

  const sales: Sale[] = [
    {
      _id: 'sale_1', invoiceNumber: 'INV-2026-0001', invoiceDate: makeDate(2026, 7, 14),
      customerId: 'cust_5', customerName: 'Patel Tech Distributors', customerGstin: '24AAACP7788N1Z6',
      items: [{ productId: 'prod_6', itemType: 'Product', itemName: '1TB NVMe Gen4 SSD Drive', hsnCode: '8471', quantity: 5, unit: 'Pcs', price: 6850, discount: 0, gstRate: 18, taxableAmount: 34250, cgst: 3082.5, sgst: 3082.5, igst: 0, totalAmount: 40415 }],
      subtotal: 34250, totalDiscount: 0, totalTax: 6165, cgstTotal: 3082.5, sgstTotal: 3082.5, igstTotal: 0,
      grandTotal: 40415, amountPaid: 40415, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Dispatched via BlueDart', createdBy: 'Super Admin', createdAt: makeDate(2026, 7, 14)
    },
    {
      _id: 'sale_2', invoiceNumber: 'INV-2026-0002', invoiceDate: makeDate(2026, 8, 19),
      customerId: 'cust_2', customerName: 'Mehta Digital Solutions', customerGstin: '27AABCM1234F1Z8',
      items: [
        { productId: 'prod_2', itemType: 'Product', itemName: '24" Full HD IPS Business Monitor', hsnCode: '8528', quantity: 4, unit: 'Pcs', price: 10500, discount: 1000, gstRate: 18, taxableAmount: 41000, cgst: 3690, sgst: 3690, igst: 0, totalAmount: 48380 },
        { serviceId: 'srv_2', itemType: 'Service', itemName: 'Office Network Setup & Audit', hsnCode: '9987', quantity: 1, unit: 'Nos', price: 8500, discount: 0, gstRate: 18, taxableAmount: 8500, cgst: 765, sgst: 765, igst: 0, totalAmount: 10030 }
      ],
      subtotal: 49500, totalDiscount: 1000, totalTax: 8910, cgstTotal: 4455, sgstTotal: 4455, igstTotal: 0,
      grandTotal: 58410, amountPaid: 58410, balanceDue: 0, paymentMethod: 'UPI', paymentStatus: 'Paid', notes: 'Complete workstation rollout', createdBy: 'Super Admin', createdAt: makeDate(2026, 8, 19)
    },
    {
      _id: 'sale_3', invoiceNumber: 'INV-2026-0003', invoiceDate: makeDate(2026, 9, 11),
      customerId: 'cust_3', customerName: 'Shree Ganesh Enterprises', customerGstin: '27AAECS4455K1Z2',
      items: [{ productId: 'prod_10', itemType: 'Product', itemName: 'Dual-Band Wi-Fi 6 Business Router', hsnCode: '8517', quantity: 6, unit: 'Pcs', price: 4450, discount: 0, gstRate: 18, taxableAmount: 26700, cgst: 2403, sgst: 2403, igst: 0, totalAmount: 31506 }],
      subtotal: 26700, totalDiscount: 0, totalTax: 4806, cgstTotal: 2403, sgstTotal: 2403, igstTotal: 0,
      grandTotal: 31506, amountPaid: 8706, balanceDue: 22800, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance due within 30 days', createdBy: 'Arjun Deshmukh', createdAt: makeDate(2026, 9, 11)
    },
    {
      _id: 'sale_4', invoiceNumber: 'INV-2026-0004', invoiceDate: makeDate(2026, 10, 8),
      customerId: 'cust_1', customerName: 'Rahul Traders', customerGstin: '27AAAAA0000A1Z5',
      items: [
        { productId: 'prod_1', itemType: 'Product', itemName: 'Wireless Bluetooth Keyboard', hsnCode: '8471', quantity: 12, unit: 'Pcs', price: 1299, discount: 0, gstRate: 18, taxableAmount: 15588, cgst: 1402.92, sgst: 1402.92, igst: 0, totalAmount: 18393.84 },
        { productId: 'prod_4', itemType: 'Product', itemName: 'Ergonomic Wireless Mouse M331', hsnCode: '8471', quantity: 15, unit: 'Pcs', price: 899, discount: 0, gstRate: 18, taxableAmount: 13485, cgst: 1213.65, sgst: 1213.65, igst: 0, totalAmount: 15912.3 }
      ],
      subtotal: 29073, totalDiscount: 0, totalTax: 5233.14, cgstTotal: 2616.57, sgstTotal: 2616.57, igstTotal: 0,
      grandTotal: 34306.14, amountPaid: 19806.14, balanceDue: 14500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Festive wholesale lot', createdBy: 'Super Admin', createdAt: makeDate(2026, 10, 8)
    },
    {
      _id: 'sale_5', invoiceNumber: 'INV-2026-0005', invoiceDate: makeDate(2026, 10, 25),
      customerId: 'cust_7', customerName: 'Ananya Studio & Print', customerGstin: '',
      items: [
        { productId: 'prod_3', itemType: 'Product', itemName: 'LaserJet Pro Toner Cartridge 88A', hsnCode: '8443', quantity: 8, unit: 'Pcs', price: 2150, discount: 0, gstRate: 12, taxableAmount: 17200, cgst: 1032, sgst: 1032, igst: 0, totalAmount: 19264 },
        { productId: 'prod_9', itemType: 'Product', itemName: 'A4 Copier Paper Box (5 Reams)', hsnCode: '4802', quantity: 10, unit: 'Boxes', price: 1480, discount: 0, gstRate: 12, taxableAmount: 14800, cgst: 888, sgst: 888, igst: 0, totalAmount: 16576 }
      ],
      subtotal: 32000, totalDiscount: 0, totalTax: 3840, cgstTotal: 1920, sgstTotal: 1920, igstTotal: 0,
      grandTotal: 35840, amountPaid: 35840, balanceDue: 0, paymentMethod: 'Cash', paymentStatus: 'Paid', notes: 'Paid in full on delivery', createdBy: 'Sneha Kulkarni', createdAt: makeDate(2026, 10, 25)
    },
    {
      _id: 'sale_6', invoiceNumber: 'INV-2026-0006', invoiceDate: makeDate(2026, 11, 9),
      customerId: 'cust_6', customerName: 'Vikas Office Systems', customerGstin: '07AABCV3322P1Z1',
      items: [
        { productId: 'prod_5', itemType: 'Product', itemName: 'Gigabit 8-Port Managed Switch', hsnCode: '8517', quantity: 8, unit: 'Pcs', price: 2499, discount: 0, gstRate: 18, taxableAmount: 19992, cgst: 1799.28, sgst: 1799.28, igst: 0, totalAmount: 23590.56 },
        { serviceId: 'srv_3', itemType: 'Service', itemName: 'Cloud Backup & Server Migration', hsnCode: '9987', quantity: 1, unit: 'Nos', price: 12000, discount: 0, gstRate: 18, taxableAmount: 12000, cgst: 1080, sgst: 1080, igst: 0, totalAmount: 14160 }
      ],
      subtotal: 31992, totalDiscount: 0, totalTax: 5758.56, cgstTotal: 2879.28, sgstTotal: 2879.28, igstTotal: 0,
      grandTotal: 37750.56, amountPaid: 18850.56, balanceDue: 18900, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '50% advance received', createdBy: 'Priya Sharma', createdAt: makeDate(2026, 11, 9)
    },
    {
      _id: 'sale_7', invoiceNumber: 'INV-2026-0007', invoiceDate: makeDate(2026, 11, 24),
      customerId: 'cust_4', customerName: 'Kiran Retail Mart', customerGstin: '29AABCK9911M1Z4',
      items: [{ productId: 'prod_7', itemType: 'Product', itemName: '600VA Line-Interactive UPS', hsnCode: '8504', quantity: 6, unit: 'Pcs', price: 3250, discount: 0, gstRate: 18, taxableAmount: 19500, cgst: 1755, sgst: 1755, igst: 0, totalAmount: 23010 }],
      subtotal: 19500, totalDiscount: 0, totalTax: 3510, cgstTotal: 1755, sgstTotal: 1755, igstTotal: 0,
      grandTotal: 23010, amountPaid: 16610, balanceDue: 6400, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'UPI installment settled', createdBy: 'Super Admin', createdAt: makeDate(2026, 11, 24)
    },
    {
      _id: 'sale_8', invoiceNumber: 'INV-2026-0008', invoiceDate: makeDate(2026, 12, 1),
      customerId: 'cust_8', customerName: 'Deccan Logistics Hub', customerGstin: '36AABCD8899Q1Z3',
      items: [
        { productId: 'prod_8', itemType: 'Product', itemName: 'USB-C 7-in-1 Multiport Hub', hsnCode: '8544', quantity: 10, unit: 'Pcs', price: 1999, discount: 0, gstRate: 18, taxableAmount: 19990, cgst: 1799.1, sgst: 1799.1, igst: 0, totalAmount: 23588.2 },
        { serviceId: 'srv_1', itemType: 'Service', itemName: 'Computer Annual Maintenance (AMC)', hsnCode: '9987', quantity: 3, unit: 'Nos', price: 5000, discount: 0, gstRate: 18, taxableAmount: 15000, cgst: 1350, sgst: 1350, igst: 0, totalAmount: 17700 }
      ],
      subtotal: 34990, totalDiscount: 0, totalTax: 6298.2, cgstTotal: 3149.1, sgstTotal: 3149.1, igstTotal: 0,
      grandTotal: 41288.2, amountPaid: 0, balanceDue: 41288.2, paymentMethod: 'Credit', paymentStatus: 'Unpaid', notes: 'Net 15 Corporate PO #DLH-884', createdBy: 'Super Admin', createdAt: makeDate(2026, 12, 1)
    }
  ];

  const purchases: Purchase[] = [
    {
      _id: 'pur_1', purchaseInvoiceNumber: 'PUR-2026-0001', supplierId: 'supp_1', supplierName: 'Apex Distributors', supplierBillNumber: 'APX-26-441', purchaseDate: makeDate(2026, 8, 5),
      items: [
        { productId: 'prod_1', itemName: 'Wireless Bluetooth Keyboard', hsnCode: '8471', quantity: 30, purchaseRate: 800, discount: 0, gstRate: 18, taxableAmount: 24000, totalAmount: 28320 },
        { productId: 'prod_4', itemName: 'Ergonomic Wireless Mouse M331', hsnCode: '8471', quantity: 40, purchaseRate: 520, discount: 0, gstRate: 18, taxableAmount: 20800, totalAmount: 24544 }
      ],
      subtotal: 44800, totalTax: 8064, additionalCharges: 0, grandTotal: 52864, amountPaid: 34364, balanceDue: 18500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance payable end of quarter', createdAt: makeDate(2026, 8, 5)
    },
    {
      _id: 'pur_2', purchaseInvoiceNumber: 'PUR-2026-0002', supplierId: 'supp_2', supplierName: 'Vertex Tech Imports', supplierBillNumber: 'VTX-9012', purchaseDate: makeDate(2026, 9, 2),
      items: [{ productId: 'prod_2', itemName: '24" Full HD IPS Business Monitor', hsnCode: '8528', quantity: 6, purchaseRate: 7800, discount: 0, gstRate: 18, taxableAmount: 46800, totalAmount: 55224 }],
      subtotal: 46800, totalTax: 8424, additionalCharges: 500, grandTotal: 55724, amountPaid: 55724, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Settled via RTGS', createdAt: makeDate(2026, 9, 2)
    },
    {
      _id: 'pur_3', purchaseInvoiceNumber: 'PUR-2026-0003', supplierId: 'supp_3', supplierName: 'Global Micro Components', supplierBillNumber: 'GMC-2026-88', purchaseDate: makeDate(2026, 10, 12),
      items: [{ productId: 'prod_6', itemName: '1TB NVMe Gen4 SSD Drive', hsnCode: '8471', quantity: 10, purchaseRate: 4900, discount: 0, gstRate: 18, taxableAmount: 49000, totalAmount: 57820 }],
      subtotal: 49000, totalTax: 8820, additionalCharges: 0, grandTotal: 57820, amountPaid: 33820, balanceDue: 24000, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '30-day credit window', createdAt: makeDate(2026, 10, 12)
    },
    {
      _id: 'pur_4', purchaseInvoiceNumber: 'PUR-2026-0004', supplierId: 'supp_4', supplierName: 'Surya Office Wholesale', supplierBillNumber: 'SOW-512', purchaseDate: makeDate(2026, 11, 3),
      items: [
        { productId: 'prod_3', itemName: 'LaserJet Pro Toner Cartridge 88A', hsnCode: '8443', quantity: 15, purchaseRate: 1450, discount: 0, gstRate: 12, taxableAmount: 21750, totalAmount: 24360 },
        { productId: 'prod_9', itemName: 'A4 Copier Paper Box (5 Reams)', hsnCode: '4802', quantity: 20, purchaseRate: 1100, discount: 0, gstRate: 12, taxableAmount: 22000, totalAmount: 24640 }
      ],
      subtotal: 43750, totalTax: 5250, additionalCharges: 0, grandTotal: 49000, amountPaid: 41800, balanceDue: 7200, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'Paper & toner restock', createdAt: makeDate(2026, 11, 3)
    },
    {
      _id: 'pur_5', purchaseInvoiceNumber: 'PUR-2026-0005', supplierId: 'supp_5', supplierName: 'NetLink India Pvt Ltd', supplierBillNumber: 'NLI-7740', purchaseDate: makeDate(2026, 11, 18),
      items: [{ productId: 'prod_10', itemName: 'Dual-Band Wi-Fi 6 Business Router', hsnCode: '8517', quantity: 8, purchaseRate: 3100, discount: 0, gstRate: 18, taxableAmount: 24800, totalAmount: 29264 }],
      subtotal: 24800, totalTax: 4464, additionalCharges: 0, grandTotal: 29264, amountPaid: 29264, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Immediate payment discount applied', createdAt: makeDate(2026, 11, 18)
    },
    {
      _id: 'pur_6', purchaseInvoiceNumber: 'PUR-2026-0006', supplierId: 'supp_6', supplierName: 'PowerGrid Backup Systems', supplierBillNumber: 'PGB-310', purchaseDate: makeDate(2026, 11, 29),
      items: [{ productId: 'prod_7', itemName: '600VA Line-Interactive UPS', hsnCode: '8504', quantity: 5, purchaseRate: 2300, discount: 0, gstRate: 18, taxableAmount: 11500, totalAmount: 13570 }],
      subtotal: 11500, totalTax: 2070, additionalCharges: 0, grandTotal: 13570, amountPaid: 2170, balanceDue: 11400, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: 'Pending testing confirmation', createdAt: makeDate(2026, 11, 29)
    }
  ];

  const payments: Payment[] = [
    { _id: 'pay_1', paymentNumber: 'PAY-202601', type: 'CustomerCollection', partyId: 'cust_5', partyName: 'Patel Tech Distributors', amount: 40415, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT88234101', paymentDate: daysAgo(35), notes: 'Full settlement INV-2026-0001', createdAt: daysAgo(35) },
    { _id: 'pay_2', paymentNumber: 'PAY-202602', type: 'CustomerCollection', partyId: 'cust_2', partyName: 'Mehta Digital Solutions', amount: 58410, paymentMethod: 'UPI', referenceNumber: 'UPI442019881', paymentDate: daysAgo(28), notes: 'Instant UPI settlement', createdAt: daysAgo(28) },
    { _id: 'pay_3', paymentNumber: 'PAY-202603', type: 'SupplierPayment', partyId: 'supp_2', partyName: 'Vertex Tech Imports', amount: 55724, paymentMethod: 'Bank Transfer', referenceNumber: 'RTGS00912442', paymentDate: daysAgo(22), notes: 'Against PUR-2026-0002', createdAt: daysAgo(22) },
    { _id: 'pay_4', paymentNumber: 'PAY-202604', type: 'CustomerCollection', partyId: 'cust_1', partyName: 'Rahul Traders', amount: 19806.14, paymentMethod: 'Bank Transfer', referenceNumber: 'IMPS55210044', paymentDate: daysAgo(16), notes: 'Part payment INV-2026-0004', createdAt: daysAgo(16) },
    { _id: 'pay_5', paymentNumber: 'PAY-202605', type: 'SupplierPayment', partyId: 'supp_1', partyName: 'Apex Distributors', amount: 34364, paymentMethod: 'Cheque', referenceNumber: 'CHQ-004819', paymentDate: daysAgo(12), notes: 'HDFC Cheque cleared', createdAt: daysAgo(12) },
    { _id: 'pay_6', paymentNumber: 'PAY-202606', type: 'CustomerCollection', partyId: 'cust_7', partyName: 'Ananya Studio & Print', amount: 35840, paymentMethod: 'Cash', referenceNumber: 'CASH-RC-81', paymentDate: daysAgo(6), notes: 'Counter cash receipt', createdAt: daysAgo(6) },
    { _id: 'pay_7', paymentNumber: 'PAY-202607', type: 'SupplierPayment', partyId: 'supp_5', partyName: 'NetLink India Pvt Ltd', amount: 29264, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT99102218', paymentDate: daysAgo(2), notes: 'Router batch payment', createdAt: daysAgo(2) }
  ];

  const expenses: Expense[] = [
    { _id: 'exp_1', expenseNumber: 'EXP-2601', category: 'Rent', description: 'Monthly commercial office & godown lease', amount: 24000, date: daysAgo(27), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'RENT-NOV26', status: 'Paid', createdAt: daysAgo(27) },
    { _id: 'exp_2', expenseNumber: 'EXP-2602', category: 'Electricity', description: 'MSEB commercial power & AC bill', amount: 6850, date: daysAgo(21), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'ELEC-8812', status: 'Paid', createdAt: daysAgo(21) },
    { _id: 'exp_3', expenseNumber: 'EXP-2603', category: 'Internet', description: 'Airtel Xstream 300Mbps Business Fiber', amount: 2499, date: daysAgo(18), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'AIR-4410', status: 'Paid', createdAt: daysAgo(18) },
    { _id: 'exp_4', expenseNumber: 'EXP-2604', category: 'Transportation', description: 'Local tempo & courier shipping charges', amount: 4320, date: daysAgo(13), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'LOG-109', status: 'Approved', createdAt: daysAgo(13) },
    { _id: 'exp_5', expenseNumber: 'EXP-2605', category: 'Marketing', description: 'Google Ads & festive catalog printing', amount: 8500, date: daysAgo(9), paymentAccount: 'HDFC Current Account', paymentMethod: 'Card', referenceNumber: 'MKT-221', status: 'Paid', createdAt: daysAgo(9) },
    { _id: 'exp_6', expenseNumber: 'EXP-2606', category: 'Office', description: 'Pantry, tea, water cans & stationery', amount: 3150, date: daysAgo(5), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'OFF-332', status: 'Pending', createdAt: daysAgo(5) },
    { _id: 'exp_7', expenseNumber: 'EXP-2607', category: 'Maintenance', description: 'Office AC servicing & CCTV tune-up', amount: 2800, date: daysAgo(2), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'MNT-044', status: 'Pending', createdAt: daysAgo(2) }
  ];

  const incomes: Income[] = [
    { _id: 'inc_1', incomeNumber: 'INC-2601', category: 'Commission', description: 'Dell Partner quarterly target incentive', amount: 12500, date: daysAgo(24), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'DELL-Q4', status: 'Received', createdAt: daysAgo(24) },
    { _id: 'inc_2', incomeNumber: 'INC-2602', category: 'Service Revenue', description: 'Priority warranty facilitation & RMA fee', amount: 4200, date: daysAgo(15), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'RMA-442', status: 'Received', createdAt: daysAgo(15) },
    { _id: 'inc_3', incomeNumber: 'INC-2603', category: 'Interest', description: 'ICICI quarterly business sweep interest', amount: 3850, date: daysAgo(10), paymentAccount: 'ICICI Business Savings', paymentMethod: 'Bank Transfer', referenceNumber: 'INT-Q4', status: 'Received', createdAt: daysAgo(10) },
    { _id: 'inc_4', incomeNumber: 'INC-2604', category: 'Scrap Sales', description: 'Old cardboard packaging & e-waste recycling', amount: 1950, date: daysAgo(4), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'SCR-019', status: 'Pending', createdAt: daysAgo(4) }
  ];

  const cashTransactions: CashTransaction[] = [
    { _id: 'txn_1', transactionNumber: 'TXN-601001', accountId: 'acc_2', accountName: 'HDFC Current Account', type: 'CashIn', amount: 40415, description: 'Collection for Sale INV-2026-0001 (Patel Tech)', date: daysAgo(35) },
    { _id: 'txn_2', transactionNumber: 'TXN-601002', accountId: 'acc_4', accountName: 'UPI / Google Pay', type: 'CashIn', amount: 58410, description: 'UPI receipt for Sale INV-2026-0002 (Mehta Digital)', date: daysAgo(28) },
    { _id: 'txn_3', transactionNumber: 'TXN-601003', accountId: 'acc_2', accountName: 'HDFC Current Account', type: 'CashOut', amount: 24000, description: 'Expense: Rent - Commercial office lease', date: daysAgo(27) },
    { _id: 'txn_4', transactionNumber: 'TXN-601004', accountId: 'acc_2', accountName: 'HDFC Current Account', type: 'CashIn', amount: 12500, description: 'Other Income: Dell Partner incentive', date: daysAgo(24) },
    { _id: 'txn_5', transactionNumber: 'TXN-601005', accountId: 'acc_2', accountName: 'HDFC Current Account', type: 'CashOut', amount: 55724, description: 'Purchase payment to Vertex Tech Imports', date: daysAgo(22) },
    { _id: 'txn_6', transactionNumber: 'TXN-601006', accountId: 'acc_4', accountName: 'UPI / Google Pay', type: 'CashOut', amount: 9349, description: 'Utilities: Electricity & Fiber Internet', date: daysAgo(18) },
    { _id: 'txn_7', transactionNumber: 'TXN-601007', accountId: 'acc_2', accountName: 'HDFC Current Account', type: 'Transfer', amount: 25000, description: 'Petty cash & bank sweep to ICICI Savings', date: daysAgo(14) },
    { _id: 'txn_8', transactionNumber: 'TXN-601008', accountId: 'acc_1', accountName: 'Cash in Hand', type: 'CashIn', amount: 35840, description: 'Cash Sale INV-2026-0005 (Ananya Studio)', date: daysAgo(6) },
    { _id: 'txn_9', transactionNumber: 'TXN-601009', accountId: 'acc_1', accountName: 'Cash in Hand', type: 'CashOut', amount: 5950, description: 'Office pantry & AC maintenance cash payout', date: daysAgo(2) }
  ];

  const generalLedger: GeneralLedger[] = [
    { _id: 'gl_1', date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'HDFC Current Account', debit: 40415, credit: 0, narration: 'Sales Invoice INV-2026-0001 for Patel Tech' },
    { _id: 'gl_2', date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 34250, narration: 'Taxable sales revenue INV-2026-0001' },
    { _id: 'gl_3', date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 6165, narration: 'GST output tax INV-2026-0001' },
    { _id: 'gl_4', date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'UPI / Google Pay', debit: 58410, credit: 0, narration: 'Sales Invoice INV-2026-0002 for Mehta Digital' },
    { _id: 'gl_5', date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 49500, narration: 'Taxable sales revenue INV-2026-0002' },
    { _id: 'gl_6', date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 8910, narration: 'GST output tax INV-2026-0002' },
    { _id: 'gl_7', date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'Expense - Rent', debit: 24000, credit: 0, narration: 'Monthly commercial office lease' },
    { _id: 'gl_8', date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'HDFC Current Account', debit: 0, credit: 24000, narration: 'Bank transfer for rent' },
    { _id: 'gl_9', date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Purchase Inventory', debit: 46800, credit: 0, narration: 'Monitors purchased from Vertex Tech' },
    { _id: 'gl_10', date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Input GST Receivable', debit: 8424, credit: 0, narration: 'ITC on PUR-2026-0002' },
    { _id: 'gl_11', date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'HDFC Current Account', debit: 0, credit: 55224, narration: 'RTGS settlement to Vertex Tech' },
    { _id: 'gl_12', date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Office Equipment Asset', debit: 15000, credit: 0, narration: 'Capitalized barcode scanner & thermal printer' },
    { _id: 'gl_13', date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Owner Capital Account', debit: 0, credit: 15000, narration: 'Owner asset contribution entry' }
  ];

  const stockMovements: StockMovement[] = [
    { _id: 'stm_1', productId: 'prod_1', productName: 'Wireless Bluetooth Keyboard', type: 'Opening', quantity: 54, referenceNumber: 'OPEN-001', notes: 'FY Opening inventory count', date: daysAgo(60) },
    { _id: 'stm_2', productId: 'prod_2', productName: '24" Full HD IPS Business Monitor', type: 'Purchase', quantity: 6, referenceNumber: 'PUR-2026-0002', notes: 'Received from Vertex Tech Imports', date: daysAgo(40) },
    { _id: 'stm_3', productId: 'prod_2', productName: '24" Full HD IPS Business Monitor', type: 'Sale', quantity: -4, referenceNumber: 'INV-2026-0002', notes: 'Sold to Mehta Digital Solutions', date: daysAgo(28) },
    { _id: 'stm_4', productId: 'prod_1', productName: 'Wireless Bluetooth Keyboard', type: 'Sale', quantity: -12, referenceNumber: 'INV-2026-0004', notes: 'Wholesale dispatch to Rahul Traders', date: daysAgo(20) },
    { _id: 'stm_5', productId: 'prod_6', productName: '1TB NVMe Gen4 SSD Drive', type: 'Purchase', quantity: 10, referenceNumber: 'PUR-2026-0003', notes: 'Batch received from Global Micro', date: daysAgo(16) },
    { _id: 'stm_6', productId: 'prod_3', productName: 'LaserJet Pro Toner Cartridge 88A', type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0005', notes: 'Sold to Ananya Studio & Print', date: daysAgo(11) },
    { _id: 'stm_7', productId: 'prod_5', productName: 'Gigabit 8-Port Managed Switch', type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0006', notes: 'Sold to Vikas Office Systems', date: daysAgo(8) },
    { _id: 'stm_8', productId: 'prod_7', productName: '600VA Line-Interactive UPS', type: 'Sale', quantity: -6, referenceNumber: 'INV-2026-0007', notes: 'Sold to Kiran Retail Mart', date: daysAgo(5) },
    { _id: 'stm_9', productId: 'prod_8', productName: 'USB-C 7-in-1 Multiport Hub', type: 'Adjustment', quantity: 2, referenceNumber: 'ADJ-2611', notes: 'Found extra boxed units during rack audit', date: daysAgo(2) }
  ];

  const employees: Employee[] = [
    { _id: 'emp_1', employeeCode: 'EMP-001', name: 'Priya Sharma', phone: '9822334455', email: 'priya@bizerppro.in', department: 'Accounts', designation: 'Senior Accounts Manager', salary: 48000, shiftId: 'shf_1', shiftName: 'General Day Shift', workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_2', employeeCode: 'EMP-002', name: 'Arjun Deshmukh', phone: '9765432109', email: 'arjun@bizerppro.in', department: 'Sales', designation: 'Sales & Channel Lead', salary: 38000, shiftId: 'shf_1', shiftName: 'General Day Shift', workMode: 'Hybrid', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_3', employeeCode: 'EMP-003', name: 'Sneha Kulkarni', phone: '9890445566', email: 'sneha@bizerppro.in', department: 'Accounts', designation: 'GST Billing Executive', salary: 26000, shiftId: 'shf_1', shiftName: 'General Day Shift', workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_4', employeeCode: 'EMP-004', name: 'Rohan Patil', phone: '9730112244', email: 'rohan@bizerppro.in', department: 'Warehouse', designation: 'Inventory & Warehouse Officer', salary: 24000, shiftId: 'shf_2', shiftName: 'Morning Warehouse Shift', workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_5', employeeCode: 'EMP-005', name: 'Amit Joshi', phone: '9850667788', email: 'amit@bizerppro.in', department: 'Field IT', designation: 'Field IT & AMC Technician', salary: 29000, shiftId: 'shf_3', shiftName: 'Field Service Flex', workMode: 'Field', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_6', employeeCode: 'EMP-006', name: 'Neha Verma', phone: '9819223344', email: 'neha@bizerppro.in', department: 'Support', designation: 'Customer Support Associate', salary: 22000, shiftId: 'shf_1', shiftName: 'General Day Shift', workMode: 'Remote', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Inactive' },
    { _id: 'emp_7', employeeCode: 'EMP-007', name: 'Vikram Joshi', phone: '9844556677', email: 'vikram@bizerppro.in', department: 'Warehouse', designation: 'Inventory Officer', salary: 27000, shiftId: 'shf_2', shiftName: 'Morning Warehouse Shift', workMode: 'On-Site', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' },
    { _id: 'emp_8', employeeCode: 'EMP-008', name: 'Suresh Jadhav', phone: '9822114455', email: 'suresh@bizerppro.in', department: 'Logistics', designation: 'Fleet Coordinator', salary: 25500, shiftId: 'shf_3', shiftName: 'Field Service Flex', workMode: 'Field', weeklyOffDays: [0], leaveQuota: { casual: 12, sick: 8, earned: 15 }, status: 'Active' }
  ];

  const salaries: Salary[] = [
    { _id: 'sal_1', employeeId: 'emp_1', employeeName: 'Priya Sharma', month: '2026-11', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Paid', paymentDate: daysAgo(5), createdAt: daysAgo(6) },
    { _id: 'sal_2', employeeId: 'emp_2', employeeName: 'Arjun Deshmukh', month: '2026-11', basicSalary: 38000, allowances: 5500, deductions: 1200, netPayable: 42300, status: 'Paid', paymentDate: daysAgo(5), createdAt: daysAgo(6) },
    { _id: 'sal_3', employeeId: 'emp_3', employeeName: 'Sneha Kulkarni', month: '2026-11', basicSalary: 26000, allowances: 2000, deductions: 600, netPayable: 27400, status: 'Paid', paymentDate: daysAgo(5), createdAt: daysAgo(6) },
    { _id: 'sal_4', employeeId: 'emp_4', employeeName: 'Rohan Patil', month: '2026-11', basicSalary: 24000, allowances: 1500, deductions: 500, netPayable: 25000, status: 'Pending', createdAt: daysAgo(4) },
    { _id: 'sal_5', employeeId: 'emp_5', employeeName: 'Amit Joshi', month: '2026-11', basicSalary: 29000, allowances: 3000, deductions: 800, netPayable: 31200, status: 'Pending', createdAt: daysAgo(4) },
    { _id: 'sal_6', employeeId: 'emp_1', employeeName: 'Priya Sharma', month: '2026-12', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Pending', createdAt: daysAgo(1) }
  ];

  const gstFilings: GstFiling[] = [
    { _id: 'gst_1', returnType: 'GSTR-1', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260911204', filedDate: makeDate(2026, 9, 10), notes: 'Filed & reconciled on GST portal' },
    { _id: 'gst_2', returnType: 'GSTR-3B', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260988741', filedDate: makeDate(2026, 9, 18), notes: 'Challan paid via HDFC NetBanking' },
    { _id: 'gst_3', returnType: 'GSTR-1', period: 'Sep 2026', taxableValue: 26700, outputTax: 4806, inputTaxCredit: 8424, netPayable: 0, status: 'Filed', arnNumber: 'AA2709260512890', filedDate: makeDate(2026, 10, 9), notes: 'Excess ITC carried forward' },
    { _id: 'gst_4', returnType: 'GSTR-3B', period: 'Oct 2026', taxableValue: 61073, outputTax: 9073.14, inputTaxCredit: 8820, netPayable: 253.14, status: 'Paid', arnNumber: 'AA2710260744312', filedDate: makeDate(2026, 11, 16), notes: 'Zero late fee' },
    { _id: 'gst_5', returnType: 'GSTR-1', period: 'Nov 2026', taxableValue: 51492, outputTax: 9268.56, inputTaxCredit: 9714, netPayable: 0, status: 'Filed', arnNumber: 'AA2711260991234', filedDate: makeDate(2026, 11, 30), notes: 'B2B invoices uploaded' },
    { _id: 'gst_6', returnType: 'GSTR-3B', period: 'Dec 2026', taxableValue: 34990, outputTax: 6298.2, inputTaxCredit: 2070, netPayable: 4228.2, status: 'Pending', notes: 'Due by 20th Jan 2027' }
  ];

  const auditLogs: AuditLog[] = [
    { _id: 'aud_1', userName: 'Super Admin', action: 'LOGIN', collectionName: 'User', details: { email: 'admin@bizerppro.in', device: 'Chrome Desktop' }, ipAddress: '127.0.0.1', timestamp: daysAgo(0) },
    { _id: 'aud_2', userName: 'Super Admin', action: 'CREATE', collectionName: 'Sale', recordId: 'sale_8', details: { invoiceNumber: 'INV-2026-0008', grandTotal: 41288.2, customerName: 'Deccan Logistics Hub' }, ipAddress: '127.0.0.1', timestamp: daysAgo(1) },
    { _id: 'aud_3', userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'GstFiling', recordId: 'gst_5', details: { returnType: 'GSTR-1', period: 'Nov 2026', status: 'Filed' }, ipAddress: '192.168.1.18', timestamp: daysAgo(1) },
    { _id: 'aud_4', userName: 'Arjun Deshmukh', action: 'CREATE', collectionName: 'StockMovement', recordId: 'stm_9', details: { productName: 'USB-C 7-in-1 Multiport Hub', quantity: 2, type: 'Adjustment' }, ipAddress: '192.168.1.24', timestamp: daysAgo(2) },
    { _id: 'aud_5', userName: 'Super Admin', action: 'CREATE', collectionName: 'Payment', recordId: 'pay_7', details: { paymentNumber: 'PAY-202607', amount: 29264, partyName: 'NetLink India Pvt Ltd' }, ipAddress: '127.0.0.1', timestamp: daysAgo(2) },
    { _id: 'aud_6', userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'Salary', recordId: 'sal_1', details: { employeeName: 'Priya Sharma', status: 'Paid', netPayable: 50200 }, ipAddress: '192.168.1.18', timestamp: daysAgo(5) },
    { _id: 'aud_7', userName: 'Sneha Kulkarni', action: 'CREATE', collectionName: 'Sale', recordId: 'sale_5', details: { invoiceNumber: 'INV-2026-0005', grandTotal: 35840 }, ipAddress: '192.168.1.31', timestamp: daysAgo(6) },
    { _id: 'aud_8', userName: 'Super Admin', action: 'UPDATE', collectionName: 'Settings', recordId: 'set_1', details: { businessName: 'My Enterprise India Pvt Ltd', financialYear: '2026-2027' }, ipAddress: '127.0.0.1', timestamp: daysAgo(10) }
  ];

  const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const vehicles: Vehicle[] = [
    {
      _id: 'veh_1',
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
      notes: 'Primary intra-city wholesale delivery tempo',
      createdAt: daysAgo(90)
    },
    {
      _id: 'veh_2',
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
      notes: 'Insurance renewal due in 18 days',
      createdAt: daysAgo(75)
    },
    {
      _id: 'veh_3',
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
      notes: 'National Permit active for inter-state cargo',
      createdAt: daysAgo(60)
    },
    {
      _id: 'veh_4',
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
      notes: 'Scheduled brake pad replacement & clutch service; renew PUC',
      createdAt: daysAgo(45)
    },
    {
      _id: 'veh_5',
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
      notes: 'Express city delivery van for electronics & parcels',
      createdAt: daysAgo(25)
    },
    {
      _id: 'veh_6',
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
      nextServiceOdometerKm: 12000,
      purchaseDate: '2024-06-01',
      documents: [],
      notes: 'Local urgent spares & invoice document runner',
      createdAt: daysAgo(15)
    }
  ];

  const vehicleServices: VehicleServiceRecord[] = [
    {
      _id: 'vsrv_1',
      vehicleId: 'veh_1',
      registrationNumber: 'MH-12-TR-4521',
      vehicleName: 'Tata Ace Gold Diesel',
      serviceType: 'Periodic Service',
      serviceDate: addDaysIso(-22),
      odometerKm: 26800,
      nextServiceDate: addDaysIso(68),
      nextServiceOdometerKm: 32000,
      workshopName: 'Tata Commercial Authorized Motors, Pune',
      partsReplaced: 'Engine Oil 15W40, Oil Filter, Air Filter, Coolant Top-up',
      cost: 6450,
      billNumber: 'SRV-2026-104',
      status: 'Completed',
      notes: '10k km preventive maintenance & belt check',
      createdAt: daysAgo(22)
    },
    {
      _id: 'vsrv_2',
      vehicleId: 'veh_2',
      registrationNumber: 'KL-07-CZ-8890',
      vehicleName: 'Ashok Leyland Dost+ LE',
      serviceType: 'Tyre & Alignment',
      serviceDate: addDaysIso(-40),
      odometerKm: 41800,
      nextServiceDate: addDaysIso(20),
      nextServiceOdometerKm: 45000,
      workshopName: 'Apollo Commercial Tyre Care, Kochi',
      partsReplaced: 'Rear Left Tyre Valve, 4-Wheel Alignment & Balancing',
      cost: 4200,
      billNumber: 'SRV-2026-089',
      status: 'Completed',
      notes: 'Next full oil service due at 45,000 km',
      createdAt: daysAgo(40)
    },
    {
      _id: 'vsrv_3',
      vehicleId: 'veh_3',
      registrationNumber: 'MH-04-DK-7104',
      vehicleName: 'Eicher Pro 2049 Box Truck',
      serviceType: 'Engine & Mechanical',
      serviceDate: addDaysIso(-14),
      odometerKm: 75400,
      nextServiceDate: addDaysIso(76),
      nextServiceOdometerKm: 85000,
      workshopName: 'Eicher Highway Care Center, Bhiwandi',
      partsReplaced: 'Diesel Fuel Filter, Turbo Hose Clamp, Synthetic Engine Oil',
      cost: 12800,
      billNumber: 'SRV-2026-112',
      status: 'Completed',
      notes: 'Full highway readiness inspection cleared',
      createdAt: daysAgo(14)
    },
    {
      _id: 'vsrv_4',
      vehicleId: 'veh_4',
      registrationNumber: 'KA-01-MN-3312',
      vehicleName: 'Mahindra Bolero Pik-Up ExtraLong',
      serviceType: 'Brake & Clutch',
      serviceDate: addDaysIso(-1),
      odometerKm: 52340,
      nextServiceDate: addDaysIso(90),
      nextServiceOdometerKm: 60000,
      workshopName: 'Mahindra Commercial Workshop, Bengaluru',
      partsReplaced: 'Front Brake Pads, Clutch Plate Assembly & Flywheel Skimming',
      cost: 15900,
      billNumber: 'SRV-2026-129',
      status: 'In Progress',
      notes: 'Vehicle under workshop bay — road test pending',
      createdAt: daysAgo(1)
    },
    {
      _id: 'vsrv_5',
      vehicleId: 'veh_5',
      registrationNumber: 'MH-01-EV-9055',
      vehicleName: 'Maruti Suzuki Eeco Cargo CNG',
      serviceType: 'Inspection & Fitness',
      serviceDate: addDaysIso(7),
      odometerKm: 11280,
      nextServiceDate: addDaysIso(72),
      nextServiceOdometerKm: 16000,
      workshopName: 'CNG Kit Safety & Periodic Center, Mumbai',
      partsReplaced: 'CNG Cylinder Valve Leak Check & Injector Cleaning',
      cost: 3200,
      billNumber: 'SCH-2026-135',
      status: 'Scheduled',
      notes: 'Upcoming scheduled CNG safety check',
      createdAt: daysAgo(0)
    }
  ];

  const vehicleTrips: VehicleTripRecord[] = [
    {
      _id: 'vtrp_1',
      tripNumber: 'TRP-2026-041',
      vehicleId: 'veh_1',
      registrationNumber: 'MH-12-TR-4521',
      vehicleName: 'Tata Ace Gold Diesel',
      driverName: 'Suresh Jadhav',
      driverPhone: '9822114455',
      origin: 'Pune Chakan Hub',
      destination: 'Nashik MIDC Client Depot',
      departureDate: addDaysIso(0),
      startOdometerKm: 28240,
      distanceKm: 210,
      cargoDescription: '42 Cartons POS Thermal Printers & Network Switches',
      invoiceRef: 'INV-2026-0011',
      freightRevenue: 14500,
      tripExpense: 1850,
      status: 'In Transit',
      notes: 'En route via NH-60 — ETA evening',
      createdAt: daysAgo(0)
    },
    {
      _id: 'vtrp_2',
      tripNumber: 'TRP-2026-040',
      vehicleId: 'veh_3',
      registrationNumber: 'MH-04-DK-7104',
      vehicleName: 'Eicher Pro 2049 Box Truck',
      driverName: 'Rajesh Shinde',
      driverPhone: '9765332211',
      origin: 'Mumbai Bhiwandi Warehouse',
      destination: 'Surat Textile & Tech Park',
      departureDate: addDaysIso(-3),
      returnDate: addDaysIso(-2),
      startOdometerKm: 76310,
      endOdometerKm: 76890,
      distanceKm: 580,
      cargoDescription: '18 Pallets UPS Backups & Rack Servers',
      invoiceRef: 'INV-2026-0008',
      freightRevenue: 28400,
      tripExpense: 4100,
      status: 'Completed',
      notes: 'POD signed by Deccan Logistics Hub',
      createdAt: daysAgo(3)
    },
    {
      _id: 'vtrp_3',
      tripNumber: 'TRP-2026-039',
      vehicleId: 'veh_2',
      registrationNumber: 'KL-07-CZ-8890',
      vehicleName: 'Ashok Leyland Dost+ LE',
      driverName: 'Manoj Nair',
      driverPhone: '9847001122',
      origin: 'Main Warehouse Hub',
      destination: 'Kottayam Retail Cluster',
      departureDate: addDaysIso(-6),
      returnDate: addDaysIso(-5),
      startOdometerKm: 43800,
      endOdometerKm: 44120,
      distanceKm: 320,
      cargoDescription: 'Barcode Scanners, Laptops & Accessories',
      invoiceRef: 'INV-2026-0006',
      freightRevenue: 16200,
      tripExpense: 2150,
      status: 'Completed',
      notes: 'Delivered on time without shortages',
      createdAt: daysAgo(6)
    },
    {
      _id: 'vtrp_4',
      tripNumber: 'TRP-2026-038',
      vehicleId: 'veh_5',
      registrationNumber: 'MH-01-EV-9055',
      vehicleName: 'Maruti Suzuki Eeco Cargo CNG',
      driverName: 'Deepak Sawant',
      driverPhone: '9892556677',
      origin: 'Head Office Mumbai',
      destination: 'Navi Mumbai Vashi Infotech',
      departureDate: addDaysIso(1),
      startOdometerKm: 11280,
      distanceKm: 76,
      cargoDescription: 'Office Monitors & Docking Stations Batch #19',
      invoiceRef: 'INV-2026-0012',
      freightRevenue: 6800,
      tripExpense: 650,
      status: 'Scheduled',
      notes: 'Morning 08:30 AM loading dock bay #2',
      createdAt: daysAgo(0)
    }
  ];

  const vehicleFuel: VehicleFuelRecord[] = [
    {
      _id: 'vful_1',
      vehicleId: 'veh_1',
      registrationNumber: 'MH-12-TR-4521',
      vehicleName: 'Tata Ace Gold Diesel',
      date: addDaysIso(-1),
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
      notes: 'Filled prior to Pune–Nashik trip',
      createdAt: daysAgo(1)
    },
    {
      _id: 'vful_2',
      vehicleId: 'veh_3',
      registrationNumber: 'MH-04-DK-7104',
      vehicleName: 'Eicher Pro 2049 Box Truck',
      date: addDaysIso(-3),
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
      notes: 'Surat trunk route full-tank fill',
      createdAt: daysAgo(3)
    },
    {
      _id: 'vful_3',
      vehicleId: 'veh_2',
      registrationNumber: 'KL-07-CZ-8890',
      vehicleName: 'Ashok Leyland Dost+ LE',
      date: addDaysIso(-6),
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
      notes: 'Monthly efficiency within spec',
      createdAt: daysAgo(6)
    },
    {
      _id: 'vful_4',
      vehicleId: 'veh_5',
      registrationNumber: 'MH-01-EV-9055',
      vehicleName: 'Maruti Suzuki Eeco Cargo CNG',
      date: addDaysIso(-8),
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
      notes: 'Best cost/km van in fleet',
      createdAt: daysAgo(8)
    }
  ];

  const shifts: WorkShift[] = [
    {
      _id: 'shf_1', name: 'General Day Shift', code: 'GEN', startTime: '09:30', endTime: '18:30',
      graceMinutes: 15, halfDayHours: 4.5, fullDayHours: 8, breakMinutes: 60,
      overtimeAfterHours: 8.5, overtimeMultiplier: 1.5, weeklyOffDays: [0],
      color: 'indigo', isDefault: true, isActive: true
    },
    {
      _id: 'shf_2', name: 'Morning Warehouse Shift', code: 'MRN', startTime: '08:00', endTime: '17:00',
      graceMinutes: 10, halfDayHours: 4.5, fullDayHours: 8, breakMinutes: 60,
      overtimeAfterHours: 8.5, overtimeMultiplier: 1.5, weeklyOffDays: [0],
      color: 'emerald', isDefault: false, isActive: true
    },
    {
      _id: 'shf_3', name: 'Field Service Flex', code: 'FLD', startTime: '10:00', endTime: '19:00',
      graceMinutes: 20, halfDayHours: 4.5, fullDayHours: 8, breakMinutes: 60,
      overtimeAfterHours: 8.5, overtimeMultiplier: 1.75, weeklyOffDays: [0],
      color: 'amber', isDefault: false, isActive: true
    }
  ];

  const yr = new Date().getFullYear();
  const holidays: Holiday[] = [
    { _id: 'hol_1', name: 'Republic Day', date: `${yr}-01-26`, type: 'National', description: 'National Holiday - Republic Day of India', isPaid: true },
    { _id: 'hol_2', name: 'Holi Festival', date: `${yr}-03-04`, type: 'Regional', description: 'Festival of Colors', isPaid: true },
    { _id: 'hol_3', name: 'Maharashtra / Labour Day', date: `${yr}-05-01`, type: 'Regional', description: 'State Foundation & Workers Day', isPaid: true },
    { _id: 'hol_4', name: 'Independence Day', date: `${yr}-08-15`, type: 'National', description: 'National Holiday - Independence Day', isPaid: true },
    { _id: 'hol_5', name: 'Gandhi Jayanti', date: `${yr}-10-02`, type: 'National', description: 'National Holiday', isPaid: true },
    { _id: 'hol_6', name: 'Diwali (Lakshmi Pujan)', date: `${yr}-11-08`, type: 'National', description: 'Festival of Lights', isPaid: true },
    { _id: 'hol_7', name: 'Christmas Day', date: `${yr}-12-25`, type: 'National', description: 'Christmas Holiday', isPaid: true },
    { _id: 'hol_8', name: 'New Year Day', date: `${yr + 1}-01-01`, type: 'Company', description: 'Company Annual Holiday', isPaid: true }
  ];

  const attendancePolicy: AttendancePolicy = { ...DEFAULT_ATTENDANCE_POLICY };
  const todayIso = toLocalDateIso();
  const holidayDates = new Set(holidays.map((h) => h.date));
  const attendance: AttendanceRecord[] = [];
  const activeEmps = employees.filter((e) => e.status === 'Active');

  for (let offset = 25; offset >= 0; offset--) {
    const dt = shiftDateIso(todayIso, -offset);
    const dow = getDayOfWeek(dt);
    const isHoliday = holidayDates.has(dt);
    for (let idx = 0; idx < activeEmps.length; idx++) {
      const emp = activeEmps[idx];
      const shift = shifts.find((s) => s._id === emp.shiftId) || shifts[0];

      if (isHoliday || dow === 0) {
        attendance.push({
          _id: `att_${emp._id}_${dt}`,
          employeeId: emp._id,
          employeeName: emp.name,
          employeeCode: emp.employeeCode,
          department: emp.department,
          date: dt,
          shiftId: shift._id,
          shiftName: shift.name,
          status: isHoliday ? 'Holiday' : 'Week Off',
          totalBreakMinutes: 0,
          workHours: 0,
          lateMinutes: 0,
          earlyLeaveMinutes: 0,
          overtimeHours: 0,
          overtimeApproved: false,
          workMode: 'On-Site',
          checkInMethod: 'Manual',
          location: isHoliday ? 'Company Holiday' : 'Weekly Off',
          markedBy: 'System'
        });
        continue;
      }

      if (offset === 0) {
        if (idx === 4) {
          attendance.push({
            _id: `att_${emp._id}_${dt}`, employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department,
            date: dt, shiftId: shift._id, shiftName: shift.name, status: 'On Duty', checkIn: '10:05',
            totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, overtimeApproved: false,
            workMode: 'Field', checkInMethod: 'Geofence', location: 'Client Site — Andheri East, Mumbai',
            geoCoords: { lat: 19.1136, lng: 72.8697, accuracy: 18 }, notes: 'On-site AMC installation visit', markedBy: 'Live Clock'
          });
        } else if (idx === 1) {
          const m = computeAttendanceMetrics({ checkIn: '09:34', shift, policy: attendancePolicy, explicitStatus: 'WFH' });
          attendance.push({
            _id: `att_${emp._id}_${dt}`, employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department,
            date: dt, shiftId: shift._id, shiftName: shift.name, status: 'WFH', checkIn: '09:34', ...m,
            overtimeApproved: false, workMode: 'Remote', checkInMethod: 'Live Clock', location: 'Remote / Home Office', markedBy: 'Live Clock'
          });
        } else if (idx === 3) {
          const m = computeAttendanceMetrics({ checkIn: '08:28', shift, policy: attendancePolicy, explicitStatus: 'Late' });
          attendance.push({
            _id: `att_${emp._id}_${dt}`, employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department,
            date: dt, shiftId: shift._id, shiftName: shift.name, status: 'Late', checkIn: '08:28', ...m,
            overtimeApproved: false, workMode: 'On-Site', checkInMethod: 'Biometric', location: 'Main Warehouse Gate 1', markedBy: 'Biometric Sync'
          });
        } else {
          const checkIn = idx === 0 ? '09:24' : '09:29';
          const m = computeAttendanceMetrics({ checkIn, shift, policy: attendancePolicy, explicitStatus: 'Present' });
          attendance.push({
            _id: `att_${emp._id}_${dt}`, employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department,
            date: dt, shiftId: shift._id, shiftName: shift.name, status: 'Present', checkIn, ...m,
            overtimeApproved: false, workMode: 'On-Site', checkInMethod: 'Live Clock', location: 'Head Office — MG Road, Mumbai', markedBy: 'Live Clock'
          });
        }
        continue;
      }

      const seedHash = (offset * 7 + idx * 13) % 23;
      let status: AttendanceRecord['status'] = 'Present';
      let checkIn = shift.code === 'MRN' ? '07:56' : shift.code === 'FLD' ? '09:58' : '09:26';
      let checkOut = shift.code === 'MRN' ? '17:08' : shift.code === 'FLD' ? '19:10' : '18:38';
      let workMode: AttendanceRecord['workMode'] = shift.code === 'FLD' ? 'Field' : 'On-Site';
      let method: AttendanceRecord['checkInMethod'] = 'Biometric';
      let otApproved = false;
      let notes = '';

      if (seedHash === 2) {
        status = 'Late';
        checkIn = shift.code === 'MRN' ? '08:35' : shift.code === 'FLD' ? '10:38' : '10:04';
        checkOut = shift.code === 'MRN' ? '17:15' : shift.code === 'FLD' ? '19:20' : '18:45';
        notes = 'Delayed due to local traffic';
      } else if (seedHash === 5 && idx === 1) {
        status = 'WFH'; workMode = 'Remote'; method = 'Live Clock'; checkIn = '09:32'; checkOut = '18:40';
      } else if (seedHash === 9 && idx === 3) {
        status = 'Half Day'; checkIn = '08:04'; checkOut = '13:10'; notes = 'Left after morning dispatch';
      } else if (seedHash === 13 && idx === 2) {
        status = 'Absent'; checkIn = ''; checkOut = ''; notes = 'Unscheduled absence';
      } else if (seedHash === 17 && idx === 0) {
        status = 'On Leave'; checkIn = ''; checkOut = ''; notes = 'Approved Casual Leave';
      } else if (seedHash === 4 || seedHash === 19 || (offset === 1 && idx !== 2)) {
        if (offset === 1) {
          checkOut = shift.code === 'MRN' ? '19:45' : shift.code === 'FLD' ? '21:15' : idx === 0 ? '20:45' : '20:15';
          otApproved = idx === 0 || idx === 4;
          notes = idx === 0
            ? 'Month-start GST reconciliation & ledger closing OT'
            : idx === 1
            ? 'Urgent distributor order dispatch & billing support'
            : idx === 3
            ? 'Evening warehouse inventory stock-take & rack audit'
            : 'Extended client server deployment & testing';
        } else {
          checkOut = shift.code === 'MRN' ? '19:30' : shift.code === 'FLD' ? '21:15' : '20:45';
          otApproved = seedHash === 4;
          notes = 'Month-end closing & dispatch overtime';
        }
      }

      const m = checkIn && checkOut
        ? computeAttendanceMetrics({ checkIn, checkOut, totalBreakMinutes: status === 'Half Day' ? 15 : 60, shift, policy: attendancePolicy, explicitStatus: status })
        : { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: status };

      attendance.push({
        _id: `att_${emp._id}_${dt}`, employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department,
        date: dt, shiftId: shift._id, shiftName: shift.name, status, checkIn: checkIn || undefined, checkOut: checkOut || undefined,
        totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, lateMinutes: m.lateMinutes, earlyLeaveMinutes: m.earlyLeaveMinutes,
        overtimeHours: m.overtimeHours, overtimeApproved: m.overtimeHours > 0 ? otApproved : false,
        workMode, checkInMethod: method,
        location: workMode === 'Remote' ? 'Remote / WFH' : workMode === 'Field' ? 'Client Site Visit' : 'Head Office — Mumbai',
        notes: notes || undefined, markedBy: 'Biometric Sync'
      });
    }
  }

  const leaves: LeaveRequest[] = [
    {
      _id: 'lv_1', employeeId: 'emp_1', employeeName: 'Priya Sharma', department: 'Accounts',
      leaveType: 'Casual Leave', startDate: shiftDateIso(todayIso, -12), endDate: shiftDateIso(todayIso, -11),
      days: 2, isHalfDay: false, reason: 'Family function out of station', status: 'Approved',
      appliedOn: daysAgo(15), reviewedBy: 'Super Admin', reviewedAt: daysAgo(13), reviewerNote: 'Approved — handover completed'
    },
    {
      _id: 'lv_2', employeeId: 'emp_3', employeeName: 'Sneha Kulkarni', department: 'Accounts',
      leaveType: 'Sick Leave', startDate: shiftDateIso(todayIso, -6), endDate: shiftDateIso(todayIso, -6),
      days: 1, isHalfDay: false, reason: 'Viral fever and medical rest', status: 'Approved',
      appliedOn: daysAgo(6), reviewedBy: 'Super Admin', reviewedAt: daysAgo(6), reviewerNote: 'Take rest'
    },
    {
      _id: 'lv_3', employeeId: 'emp_2', employeeName: 'Arjun Deshmukh', department: 'Sales',
      leaveType: 'Earned Leave', startDate: shiftDateIso(todayIso, 4), endDate: shiftDateIso(todayIso, 6),
      days: 3, isHalfDay: false, reason: 'Planned annual family vacation', status: 'Pending', appliedOn: daysAgo(1)
    },
    {
      _id: 'lv_4', employeeId: 'emp_4', employeeName: 'Rohan Patil', department: 'Warehouse',
      leaveType: 'Casual Leave', startDate: shiftDateIso(todayIso, 2), endDate: shiftDateIso(todayIso, 2),
      days: 0.5, isHalfDay: true, reason: 'Personal banking work in afternoon', status: 'Pending', appliedOn: daysAgo(0)
    }
  ];

  const regularizations: AttendanceRegularization[] = [
    {
      _id: 'reg_1', employeeId: 'emp_4', employeeName: 'Rohan Patil', department: 'Warehouse',
      date: shiftDateIso(todayIso, -2), requestType: 'Missed Punch', requestedStatus: 'Present',
      requestedCheckIn: '08:02', requestedCheckOut: '17:12',
      reason: 'Biometric scanner offline during morning truck unloading', status: 'Pending', createdAt: daysAgo(1)
    },
    {
      _id: 'reg_2', employeeId: 'emp_5', employeeName: 'Amit Joshi', department: 'Field IT',
      date: shiftDateIso(todayIso, -1), requestType: 'On-Duty / Field Visit', requestedStatus: 'On Duty',
      requestedCheckIn: '09:50', requestedCheckOut: '19:30',
      reason: 'Full-day server migration at Mehta Digital Solutions client site', status: 'Pending', createdAt: daysAgo(0)
    }
  ];

  const settings: Settings = {
    _id: 'set_1',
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
    invoiceFooter: 'Thank you for your business! Subject to Mumbai jurisdiction.'
  };

  return {
    users, roles, customers, suppliers, categories, brands, products, services,
    sales, purchases, payments, expenses, incomes, accounts, cashTransactions,
    generalLedger, stockMovements, employees, salaries, gstFilings, vehicles,
    vehicleServices, vehicleTrips, vehicleFuel,
    shifts, attendance, leaves, regularizations, holidays, attendancePolicy,
    auditLogs, settings
  };
}

function loadDb(): DummyDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.sales)) {
        let migrated = false;
        const fresh = createInitialDummyDb();
        if (!Array.isArray(parsed.roles) || parsed.roles.length === 0) { parsed.roles = fresh.roles; migrated = true; }
        if (Array.isArray(parsed.users)) {
          for (const u of parsed.users) {
            if (u.role !== 'Business Owner' && !u.useCustomPermissions && Array.isArray(u.permissions) && u.permissions.includes('ALL')) {
              u.permissions = getDefaultPermissionsForRole(u.role);
              u.useCustomPermissions = false;
              migrated = true;
            }
          }
          for (const seedUser of fresh.users) {
            if (!parsed.users.some((u: User) => u.email.toLowerCase() === seedUser.email.toLowerCase())) {
              parsed.users.push(seedUser);
              migrated = true;
            }
          }
        }
        if (Array.isArray(parsed.employees)) {
          for (const seedEmp of fresh.employees) {
            if (!parsed.employees.some((e: Employee) => (e.email || '').toLowerCase() === (seedEmp.email || '').toLowerCase())) {
              parsed.employees.push(seedEmp);
              migrated = true;
            }
          }
        }
        if (!Array.isArray(parsed.vehicles)) { parsed.vehicles = fresh.vehicles; migrated = true; }
        if (!Array.isArray(parsed.vehicleServices)) { parsed.vehicleServices = fresh.vehicleServices; migrated = true; }
        if (!Array.isArray(parsed.vehicleTrips)) { parsed.vehicleTrips = fresh.vehicleTrips; migrated = true; }
        if (!Array.isArray(parsed.vehicleFuel)) { parsed.vehicleFuel = fresh.vehicleFuel; migrated = true; }
        if (!Array.isArray(parsed.shifts)) { parsed.shifts = fresh.shifts; migrated = true; }
        if (!Array.isArray(parsed.attendance)) { parsed.attendance = fresh.attendance; migrated = true; }
        if (!Array.isArray(parsed.leaves)) { parsed.leaves = fresh.leaves; migrated = true; }
        if (!Array.isArray(parsed.regularizations)) { parsed.regularizations = fresh.regularizations; migrated = true; }
        if (!Array.isArray(parsed.holidays)) { parsed.holidays = fresh.holidays; migrated = true; }
        if (!parsed.attendancePolicy) { parsed.attendancePolicy = fresh.attendancePolicy; migrated = true; }
        // Backfill current-month OT records & expense/income statuses if missing
        const curMonth = toLocalDateIso().slice(0, 7);
        const hasCurMonthOt = (parsed.attendance || []).some(
          (a: AttendanceRecord) => a.date?.startsWith(curMonth) && Number(a.overtimeHours || 0) > 0
        );
        if (!hasCurMonthOt) {
          const freshOt = fresh.attendance.filter((a) => a.date.startsWith(curMonth) && a.overtimeHours > 0);
          for (const rec of freshOt) {
            const idx = parsed.attendance.findIndex(
              (x: AttendanceRecord) => x.employeeId === rec.employeeId && x.date === rec.date
            );
            if (idx !== -1) parsed.attendance[idx] = rec;
            else parsed.attendance.unshift(rec);
          }
          migrated = true;
        }
        if (Array.isArray(parsed.expenses) && parsed.expenses.some((e: Expense) => !e.status)) {
          parsed.expenses = parsed.expenses.map((e: Expense, i: number) => ({
            ...e,
            status: e.status || (i >= parsed.expenses.length - 2 ? 'Pending' : 'Paid')
          }));
          migrated = true;
        }
        if (Array.isArray(parsed.incomes) && parsed.incomes.some((inc: Income) => !inc.status)) {
          parsed.incomes = parsed.incomes.map((inc: Income, i: number) => ({
            ...inc,
            status: inc.status || (i === parsed.incomes.length - 1 ? 'Pending' : 'Received')
          }));
          migrated = true;
        }
        if (migrated) saveDb(parsed);
        return parsed;
      }
    }
  } catch {}
  const fresh = createInitialDummyDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db: DummyDatabase) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {}
}

function logLocalAudit(db: DummyDatabase, action: AuditLog['action'], collectionName: string, recordId = '', details: any = {}) {
  let userName = 'Super Admin';
  try {
    const u = JSON.parse(localStorage.getItem('bizerp_user') || 'null');
    if (u?.name) userName = u.name;
  } catch {}
  db.auditLogs.unshift({
    _id: uid('aud'),
    userName,
    action,
    collectionName,
    recordId,
    details,
    ipAddress: '127.0.0.1 (Local DB)',
    timestamp: new Date().toISOString()
  });
}

function findAccountForMethod(db: DummyDatabase, method: string): Account | undefined {
  if (method === 'Cash') return db.accounts.find((a) => a.accountType === 'Cash') || db.accounts[0];
  if (method === 'UPI' || method === 'Google Pay' || method === 'PhonePe') {
    return db.accounts.find((a) => a.accountType === 'UPI') || db.accounts.find((a) => a.accountType === 'Bank') || db.accounts[0];
  }
  return db.accounts.find((a) => a.accountType === 'Bank') || db.accounts[0];
}

export function resetLocalDummyDb() {
  const fresh = createInitialDummyDb();
  saveDb(fresh);
  return fresh;
}

function resolveDummyActor(db: DummyDatabase): (User & { permissions: string[] }) | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('bizerp_user') : null;
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const live =
      db.users.find((u) => (u._id || u.id) === (saved._id || saved.id)) ||
      db.users.find((u) => u.email.toLowerCase() === String(saved.email || '').toLowerCase());
    if (!live) return null;
    if (live.isActive === false) throw new Error('Account is inactive or suspended');
    const perms = resolveEffectivePermissions(live, db.roles);
    return { ...live, id: live.id || live._id || '', permissions: perms };
  } catch (err: any) {
    if (/inactive|suspended/i.test(err?.message || '')) throw err;
    return null;
  }
}

function assertDummyPermission(actor: (User & { permissions: string[] }) | null, pathname: string, method: string, body: any) {
  if (!actor) throw new Error('Authentication required');

  const deny = (label: string, action: string) => {
    throw new Error(`Access denied: '${actor.role}' role does not have ${action} permission for ${label}`);
  };
  const check = (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'manage', label?: string) => {
    if (!hasPermission(actor, moduleId, action)) {
      const meta = PERMISSION_MODULES.find((m) => m.id === moduleId);
      deny(label || meta?.label || moduleId, action);
    }
  };
  const checkAny = (pairs: Array<[string, 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'manage']>) => {
    if (!hasAnyPermission(actor, pairs)) {
      throw new Error(`Access denied: '${actor.role}' role is not permitted to access this resource`);
    }
  };
  const crudAction = (m: string): 'view' | 'create' | 'edit' | 'delete' =>
    m === 'POST' ? 'create' : m === 'PUT' || m === 'PATCH' ? 'edit' : m === 'DELETE' ? 'delete' : 'view';

  if (pathname === '/api/seed' && method === 'POST') {
    if (body?.reset) check('settings', 'manage', 'Business Settings');
    return;
  }
  if (pathname === '/api/dashboard/stats' && method === 'GET') {
    checkAny([['dashboard', 'view'], ['reports', 'view']]);
    return;
  }
  if (pathname === '/api/roles/catalog') return;
  if (pathname === '/api/roles' || pathname.startsWith('/api/roles/')) {
    if (method === 'GET') checkAny([['team-users', 'view'], ['settings', 'view']]);
    else check('team-users', 'manage', 'Roles & Permissions');
    return;
  }
  if (pathname === '/api/users' || pathname.startsWith('/api/users/')) {
    check('team-users', crudAction(method), 'Team & Users');
    return;
  }
  if (pathname === '/api/customers' || pathname.startsWith('/api/customers/')) {
    if (method === 'GET') checkAny([['customers', 'view'], ['sales', 'view'], ['payments', 'view']]);
    else check('customers', crudAction(method));
    return;
  }
  if (pathname === '/api/suppliers' || pathname.startsWith('/api/suppliers/')) {
    if (method === 'GET') checkAny([['suppliers', 'view'], ['purchases', 'view'], ['payments', 'view'], ['vehicles', 'view']]);
    else check('suppliers', crudAction(method));
    return;
  }
  if (pathname === '/api/categories' || pathname.startsWith('/api/categories/') || pathname === '/api/brands' || pathname.startsWith('/api/brands/')) {
    if (method === 'GET') checkAny([['products', 'view'], ['sales', 'view'], ['inventory', 'view']]);
    else check('products', crudAction(method));
    return;
  }
  if (pathname === '/api/products' || pathname.startsWith('/api/products/')) {
    if (method === 'GET') checkAny([['products', 'view'], ['sales', 'view'], ['purchases', 'view'], ['inventory', 'view']]);
    else check('products', crudAction(method));
    return;
  }
  if (pathname === '/api/services' || pathname.startsWith('/api/services/')) {
    if (method === 'GET') checkAny([['services', 'view'], ['sales', 'view']]);
    else check('services', crudAction(method));
    return;
  }
  if (pathname === '/api/sales' || pathname.startsWith('/api/sales/')) {
    if (method === 'GET') checkAny([['sales', 'view'], ['gst', 'view']]);
    else check('sales', crudAction(method));
    return;
  }
  if (pathname === '/api/purchases' || pathname.startsWith('/api/purchases/')) {
    if (method === 'GET') checkAny([['purchases', 'view'], ['gst', 'view']]);
    else check('purchases', crudAction(method));
    return;
  }
  if (pathname === '/api/payments' || pathname.startsWith('/api/payments/')) {
    check('payments', crudAction(method));
    return;
  }
  if (pathname === '/api/expenses' || pathname.startsWith('/api/expenses/') || pathname === '/api/incomes' || pathname.startsWith('/api/incomes/')) {
    if (pathname.endsWith('/status') && method === 'PATCH') checkAny([['expenses', 'approve'], ['expenses', 'edit']]);
    else check('expenses', crudAction(method));
    return;
  }
  if (pathname === '/api/accounts' || pathname.startsWith('/api/accounts/')) {
    if (method === 'GET') checkAny([['accounts', 'view'], ['cashbook', 'view'], ['expenses', 'view']]);
    else check('accounts', crudAction(method));
    return;
  }
  if (pathname === '/api/cash-transactions' || pathname.startsWith('/api/cash-transactions/')) {
    check('cashbook', crudAction(method));
    return;
  }
  if (pathname === '/api/general-ledger' || pathname.startsWith('/api/general-ledger/')) {
    check('reports', crudAction(method));
    return;
  }
  if (pathname === '/api/stock-movements' || pathname.startsWith('/api/stock-movements/')) {
    check('inventory', crudAction(method));
    return;
  }
  if (pathname === '/api/employees' || pathname.startsWith('/api/employees/')) {
    if (method === 'GET') checkAny([['staff', 'view'], ['attendance', 'view']]);
    else if (method === 'PUT') checkAny([['staff', 'edit'], ['attendance', 'approve']]);
    else check('staff', crudAction(method));
    return;
  }
  if (pathname === '/api/salaries/sync-attendance') {
    check('staff', 'manage');
    return;
  }
  if (pathname === '/api/salaries' || pathname.startsWith('/api/salaries/')) {
    if (method === 'GET') checkAny([['staff', 'view'], ['attendance', 'approve']]);
    else if (method === 'POST') checkAny([['staff', 'create'], ['staff', 'manage']]);
    else if (method === 'PUT') checkAny([['staff', 'edit'], ['staff', 'manage']]);
    else check('staff', 'delete');
    return;
  }
  if (pathname === '/api/attendance-policy') {
    if (method === 'GET') checkAny([['attendance', 'view'], ['staff', 'view']]);
    else checkAny([['attendance', 'delete'], ['settings', 'edit']]);
    return;
  }
  if (pathname === '/api/shifts' || pathname.startsWith('/api/shifts/') || pathname === '/api/holidays' || pathname.startsWith('/api/holidays/')) {
    if (method === 'GET') checkAny([['attendance', 'view'], ['staff', 'view']]);
    else check('attendance', 'approve');
    return;
  }
  if (pathname === '/api/attendance/punch') {
    check('attendance', 'create');
    return;
  }
  if (pathname === '/api/attendance/bulk') {
    check('attendance', 'edit');
    return;
  }
  if (pathname === '/api/attendance/overtime/approve-bulk' || (pathname.startsWith('/api/attendance/') && pathname.endsWith('/overtime'))) {
    check('attendance', 'approve');
    return;
  }
  if (pathname === '/api/attendance' || pathname.startsWith('/api/attendance/')) {
    if (method === 'GET') checkAny([['attendance', 'view'], ['staff', 'view']]);
    else if (method === 'POST' || method === 'PUT') check('attendance', 'edit');
    else check('attendance', 'delete');
    return;
  }
  if (pathname === '/api/leaves' || pathname.startsWith('/api/leaves/') || pathname === '/api/regularizations' || pathname.startsWith('/api/regularizations/')) {
    if (method === 'GET') checkAny([['attendance', 'view'], ['staff', 'view']]);
    else if (method === 'POST') check('attendance', 'create');
    else if (method === 'PATCH') check('attendance', 'approve');
    else check('attendance', 'delete');
    return;
  }
  if (pathname === '/api/gst-filings' || pathname.startsWith('/api/gst-filings/')) {
    check('gst', crudAction(method));
    return;
  }
  if (pathname === '/api/audit-logs' || pathname.startsWith('/api/audit-logs/')) {
    check('audit-logs', crudAction(method));
    return;
  }
  if (
    pathname === '/api/vehicles' ||
    pathname.startsWith('/api/vehicles/') ||
    pathname === '/api/vehicle-services' ||
    pathname.startsWith('/api/vehicle-services/') ||
    pathname === '/api/vehicle-trips' ||
    pathname.startsWith('/api/vehicle-trips/') ||
    pathname === '/api/vehicle-fuel' ||
    pathname.startsWith('/api/vehicle-fuel/')
  ) {
    check('vehicles', crudAction(method));
    return;
  }
  if (pathname === '/api/settings/reset') {
    check('settings', 'manage');
    return;
  }
  if (pathname.startsWith('/api/settings/')) {
    check('settings', 'edit');
  }
}

export function handleDummyRequest(endpoint: string, options: RequestInit = {}): any {
  const method = (options.method || 'GET').toUpperCase();
  let body: any = {};
  if (options.body) {
    try {
      body = JSON.parse(String(options.body));
    } catch {
      body = {};
    }
  }
  const [pathname, queryString] = endpoint.split('?');
  const params = new URLSearchParams(queryString || '');
  const db = loadDb();

  // Auth
  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').toLowerCase().trim();
    const user = db.users.find((u) => u.email.toLowerCase() === email && u.isActive !== false);
    if (!user || (user.password && user.password !== body.password)) {
      throw new Error('Invalid email or password (Demo: admin@bizerppro.in / admin123)');
    }
    const permissions = resolveEffectivePermissions(user, db.roles);
    logLocalAudit(db, 'LOGIN', 'User', user._id || user.id, { email: user.email, role: user.role });
    saveDb(db);
    return {
      accessToken: 'dummy_access_token_' + Date.now(),
      refreshToken: 'dummy_refresh_token_' + Date.now(),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        useCustomPermissions: Boolean(user.useCustomPermissions),
        permissions
      }
    };
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').toLowerCase().trim();
    if (db.users.some((u) => u.email.toLowerCase() === email)) throw new Error('User already exists');
    const newId = uid('usr');
    const safeRole = db.users.length === 0 ? 'Business Owner' : body.role === 'Viewer' || body.role === 'Sales Staff' ? body.role : 'Sales Staff';
    const roleDef = db.roles.find((r) => r.name === safeRole);
    const permissions = roleDef ? normalizePermissionList(roleDef.permissions) : getDefaultPermissionsForRole(safeRole);
    db.users.unshift({
      id: newId, _id: newId, name: body.name, email, password: body.password,
      role: safeRole, useCustomPermissions: false, permissions, isActive: true, createdAt: new Date().toISOString()
    });
    logLocalAudit(db, 'CREATE', 'User', newId, { email, role: safeRole });
    saveDb(db);
    return { message: 'User registered successfully', userId: newId };
  }

  if (pathname === '/api/settings' && method === 'GET') return db.settings;

  const actor = resolveDummyActor(db);

  if (pathname === '/api/auth/me' && method === 'GET') {
    if (!actor) throw new Error('Authentication required');
    const roleDetails = db.roles.find((r) => r.name === actor.role) || DEFAULT_ROLES.find((r) => r.name === actor.role) || null;
    return {
      id: actor.id,
      name: actor.name,
      email: actor.email,
      role: actor.role,
      useCustomPermissions: Boolean(actor.useCustomPermissions),
      permissions: actor.permissions,
      roleDetails
    };
  }

  // Enforce RBAC across all protected offline routes (skip /api/seed when DB empty or unauthenticated demo reset disabled)
  if (!(pathname === '/api/seed' && !actor && db.users.length === 0)) {
    assertDummyPermission(actor, pathname, method, body);
  }

  if (pathname === '/api/seed' && method === 'POST') {
    resetLocalDummyDb();
    return { message: 'Full dummy database loaded across all modules!' };
  }

  // Search (scoped strictly by signed-in role permissions)
  if (pathname === '/api/search' && method === 'GET') {
    const q = (params.get('q') || '').trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [
      ...(hasPermission(actor, 'sales', 'view')
        ? db.sales.filter((s) => `${s.invoiceNumber} ${s.customerName}`.toLowerCase().includes(q)).slice(0, 4)
            .map((s) => ({ id: s._id, title: s.invoiceNumber, subtitle: `${s.customerName} • ₹${s.grandTotal.toLocaleString('en-IN')}`, module: 'sales', badge: 'Sale' }))
        : []),
      ...(hasPermission(actor, 'purchases', 'view')
        ? db.purchases.filter((p) => `${p.purchaseInvoiceNumber} ${p.supplierName}`.toLowerCase().includes(q)).slice(0, 4)
            .map((p) => ({ id: p._id, title: p.purchaseInvoiceNumber, subtitle: `${p.supplierName} • ₹${p.grandTotal.toLocaleString('en-IN')}`, module: 'purchases', badge: 'Purchase' }))
        : []),
      ...(hasPermission(actor, 'customers', 'view')
        ? db.customers.filter((c) => `${c.name} ${c.phone} ${c.city || ''}`.toLowerCase().includes(q)).slice(0, 4)
            .map((c) => ({ id: c._id, title: c.name, subtitle: `${c.phone} • ${c.customerType}`, module: 'customers', badge: 'Customer' }))
        : []),
      ...(hasPermission(actor, 'suppliers', 'view')
        ? db.suppliers.filter((s) => `${s.name} ${s.phone}`.toLowerCase().includes(q)).slice(0, 4)
            .map((s) => ({ id: s._id, title: s.name, subtitle: `${s.phone} • ${s.state || 'India'}`, module: 'suppliers', badge: 'Supplier' }))
        : []),
      ...(hasPermission(actor, 'products', 'view')
        ? db.products.filter((p) => `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(q)).slice(0, 4)
            .map((p) => ({ id: p._id, title: p.name, subtitle: `${p.code} • Stock: ${p.currentStock} ${p.unit}`, module: 'products', badge: 'Product' }))
        : []),
      ...(hasPermission(actor, 'services', 'view')
        ? db.services.filter((s) => `${s.name} ${s.code}`.toLowerCase().includes(q)).slice(0, 3)
            .map((s) => ({ id: s._id, title: s.name, subtitle: `${s.code} • ₹${s.price}`, module: 'services', badge: 'Service' }))
        : []),
      ...(hasPermission(actor, 'staff', 'view')
        ? db.employees.filter((e) => `${e.name} ${e.designation}`.toLowerCase().includes(q)).slice(0, 3)
            .map((e) => ({ id: e._id, title: e.name, subtitle: `${e.designation} • ${e.phone}`, module: 'staff', badge: 'Staff' }))
        : [])
    ];
    return results;
  }

  // Dashboard Stats (Role-Scoped)
  if (pathname === '/api/dashboard/stats' && method === 'GET') {
    const canSales = hasPermission(actor, 'sales', 'view');
    const canPurchases = hasPermission(actor, 'purchases', 'view');
    const canFinance = hasPermission(actor, 'reports', 'view');
    const canExpenses = hasPermission(actor, 'expenses', 'view');
    const canAccounts = hasPermission(actor, 'accounts', 'view');
    const canCustomers = hasPermission(actor, 'customers', 'view');
    const canSuppliers = hasPermission(actor, 'suppliers', 'view');
    const canProducts = hasAnyPermission(actor, [['products', 'view'], ['inventory', 'view']]);
    const canFleet = hasPermission(actor, 'vehicles', 'view');
    const canTeamAtt = hasAnyPermission(actor, [['attendance', 'edit'], ['attendance', 'approve'], ['attendance', 'delete'], ['staff', 'view']]);
    const canStaffView = hasPermission(actor, 'staff', 'view');

    const totalSales = canSales || canFinance ? db.sales.reduce((s, x) => s + x.grandTotal, 0) : 0;
    const totalPurchases = canPurchases || canFinance ? db.purchases.reduce((s, x) => s + x.grandTotal, 0) : 0;
    const totalExpenses = canFinance || canExpenses ? db.expenses.reduce((s, x) => s + x.amount, 0) : 0;
    const totalIncomes = canFinance ? db.incomes.reduce((s, x) => s + x.amount, 0) : 0;
    const lowStockList = canProducts ? db.products.filter((p) => p.currentStock <= p.minimumStock) : [];
    const monthlyMap = new Map<string, { _id: string; totalSales: number; count: number }>();
    if (canSales) {
      for (const s of db.sales) {
        const key = new Date(s.invoiceDate).toISOString().slice(0, 7);
        const cur = monthlyMap.get(key) || { _id: key, totalSales: 0, count: 0 };
        cur.totalSales += s.grandTotal;
        cur.count += 1;
        monthlyMap.set(key, cur);
      }
    }
    const monthlySales = Array.from(monthlyMap.values()).sort((a, b) => a._id.localeCompare(b._id)).slice(-6);
    const todayStr = toLocalDateIso();
    const activeEmpsCount = canTeamAtt ? db.employees.filter((e) => e.status === 'Active').length : 0;
    const todayRecs = canTeamAtt ? (db.attendance || []).filter((a) => a.date === todayStr) : [];
    const attCounts = {
      present: todayRecs.filter((a) => a.status === 'Present').length,
      late: todayRecs.filter((a) => a.status === 'Late').length,
      wfh: todayRecs.filter((a) => a.status === 'WFH').length,
      halfDay: todayRecs.filter((a) => a.status === 'Half Day').length,
      onLeave: todayRecs.filter((a) => a.status === 'On Leave').length,
      absent: todayRecs.filter((a) => a.status === 'Absent').length,
      onDuty: todayRecs.filter((a) => a.status === 'On Duty').length,
      holiday: todayRecs.filter((a) => a.status === 'Holiday').length,
      weekOff: todayRecs.filter((a) => a.status === 'Week Off').length
    };
    const inToday = attCounts.present + attCounts.late + attCounts.wfh + attCounts.onDuty + attCounts.halfDay * 0.5;
    const stats: DashboardStats = {
      totalSales,
      totalPurchases,
      totalRevenue: canFinance || canSales ? totalSales + totalIncomes : 0,
      totalExpenses,
      grossProfit: canFinance ? totalSales - totalPurchases : 0,
      netProfit: canFinance ? totalSales - totalPurchases + totalIncomes - totalExpenses : 0,
      totalCustomers: canCustomers ? db.customers.length : 0,
      totalSuppliers: canSuppliers ? db.suppliers.length : 0,
      totalProducts: canProducts ? db.products.length : 0,
      lowStockProducts: lowStockList.length,
      lowStockList,
      unpaidSalesCount: canSales ? db.sales.filter((s) => s.paymentStatus !== 'Paid').length : 0,
      pendingSalariesCount: canStaffView ? db.salaries.filter((s) => s.status === 'Pending').length : 0,
      pendingLeavesCount: canTeamAtt ? (db.leaves || []).filter((l) => l.status === 'Pending').length : 0,
      pendingRegularizationsCount: canTeamAtt ? (db.regularizations || []).filter((r) => r.status === 'Pending').length : 0,
      attendanceToday: canTeamAtt
        ? {
            date: todayStr,
            totalActive: activeEmpsCount,
            ...attCounts,
            unmarked: Math.max(0, activeEmpsCount - todayRecs.length),
            attendanceRate: activeEmpsCount > 0 ? Math.round((inToday / activeEmpsCount) * 1000) / 10 : 0
          }
        : undefined,
      fleetSummary: canFleet
        ? {
            totalVehicles: (db.vehicles || []).length,
            active: (db.vehicles || []).filter((v) => v.status === 'Active').length,
            onTrip: (db.vehicles || []).filter((v) => v.status === 'On Trip').length,
            maintenance: (db.vehicles || []).filter((v) => v.status === 'Under Maintenance').length,
            activeTrips: (db.vehicleTrips || []).filter((t) => t.status === 'In Transit' || t.status === 'Scheduled').length,
            openServices: (db.vehicleServices || []).filter((s) => s.status !== 'Completed').length
          }
        : undefined,
      customerOutstanding: canSales || canCustomers || canFinance ? db.customers.reduce((s, c) => s + (c.currentBalance || 0), 0) : 0,
      supplierOutstanding: canPurchases || canSuppliers || canFinance ? db.suppliers.reduce((s, c) => s + (c.currentBalance || 0), 0) : 0,
      cashInHand: canAccounts ? db.accounts.filter((a) => a.accountType === 'Cash').reduce((s, a) => s + a.balance, 0) : 0,
      bankBalance: canAccounts ? db.accounts.filter((a) => a.accountType === 'Bank').reduce((s, a) => s + a.balance, 0) : 0,
      onlinePaymentBalance: canAccounts ? db.accounts.filter((a) => a.accountType === 'UPI' || a.accountType === 'Online').reduce((s, a) => s + a.balance, 0) : 0,
      recentSales: canSales ? db.sales.slice(0, 6) : [],
      recentPurchases: canPurchases ? db.purchases.slice(0, 6) : [],
      monthlySales
    };
    return stats;
  }

  // Roles & Permissions CRUD
  if (pathname === '/api/roles/catalog' && method === 'GET') return PERMISSION_MODULES;
  if (pathname === '/api/roles/reset' && method === 'POST') {
    for (const def of DEFAULT_ROLES) {
      const idx = db.roles.findIndex((r) => r.name === def.name);
      const updatedRole: RoleDefinition = { ...def, permissions: [...def.permissions], updatedAt: new Date().toISOString() };
      if (idx !== -1) db.roles[idx] = updatedRole;
      else db.roles.push(updatedRole);
      db.users = db.users.map((u) =>
        u.role === def.name && !u.useCustomPermissions ? { ...u, permissions: [...def.permissions] } : u
      );
    }
    logLocalAudit(db, 'UPDATE', 'Role', 'SYSTEM_RESET', { message: 'Restored default permissions on system roles' });
    saveDb(db);
    return [...db.roles].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  }
  if (pathname === '/api/roles') {
    if (method === 'GET') {
      return [...db.roles]
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
        .map((r) => ({ ...r, userCount: db.users.filter((u) => u.role === r.name).length }));
    }
    if (method === 'POST') {
      const name = String(body.name || '').trim();
      if (!name) throw new Error('Role name is required');
      if (db.roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`Role "${name}" already exists`);
      }
      const id = uid('role');
      const role: RoleDefinition = {
        _id: id,
        id,
        name,
        description: String(body.description || '').trim(),
        color: body.color || 'indigo',
        level: Number(body.level ?? 45),
        isSystem: false,
        permissions: normalizePermissionList(body.permissions),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.roles.push(role);
      logLocalAudit(db, 'CREATE', 'Role', id, { name: role.name });
      saveDb(db);
      return { ...role, userCount: 0 };
    }
  }
  if (pathname.startsWith('/api/roles/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.roles.findIndex((r) => (r._id || r.id) === id);
    if (idx === -1) throw new Error('Role not found');
    const target = db.roles[idx];
    if (method === 'PUT') {
      const oldName = target.name;
      const isOwnerRole = oldName === 'Business Owner';
      if (isOwnerRole && body.name && body.name.trim() !== 'Business Owner') {
        throw new Error('Cannot rename the Business Owner role');
      }
      const nextName = !isOwnerRole && !target.isSystem && body.name ? String(body.name).trim() : oldName;
      if (nextName !== oldName && db.roles.some((r, i) => i !== idx && r.name.toLowerCase() === nextName.toLowerCase())) {
        throw new Error(`Role "${nextName}" already exists`);
      }
      const nextPermissions = isOwnerRole
        ? ['ALL']
        : body.permissions !== undefined
        ? normalizePermissionList(body.permissions)
        : target.permissions;
      db.roles[idx] = {
        ...target,
        name: nextName,
        description: body.description !== undefined ? String(body.description).trim() : target.description,
        color: body.color ?? target.color,
        level: body.level !== undefined ? Number(body.level) : target.level,
        permissions: nextPermissions,
        updatedAt: new Date().toISOString()
      };
      db.users = db.users.map((u) => {
        if (u.role === oldName) {
          return {
            ...u,
            role: nextName,
            permissions: u.useCustomPermissions ? u.permissions : nextPermissions
          };
        }
        return u;
      });
      logLocalAudit(db, 'UPDATE', 'Role', id, { name: nextName, permissionCount: nextPermissions.length });
      saveDb(db);
      return { ...db.roles[idx], userCount: db.users.filter((u) => u.role === nextName).length };
    }
    if (method === 'DELETE') {
      if (target.isSystem || target.name === 'Business Owner') {
        throw new Error('Built-in system roles cannot be deleted');
      }
      const count = db.users.filter((u) => u.role === target.name).length;
      if (count > 0) {
        throw new Error(`Cannot delete role "${target.name}": ${count} user(s) still assigned to it`);
      }
      db.roles.splice(idx, 1);
      logLocalAudit(db, 'DELETE', 'Role', id, { name: target.name });
      saveDb(db);
      return { message: 'Custom role deleted' };
    }
  }

  // Users
  if (pathname === '/api/users') {
    if (method === 'GET') {
      return db.users.map(({ password: _p, ...u }) => ({
        ...u,
        permissions: resolveEffectivePermissions(u, db.roles)
      }));
    }
    if (method === 'POST') {
      const targetRole = String(body.role || 'Sales Staff').trim();
      if (targetRole === 'Business Owner' && actor?.role !== 'Business Owner') {
        throw new Error('Only a Business Owner can create another Business Owner account');
      }
      const email = String(body.email || '').toLowerCase().trim();
      if (db.users.some((x) => x.email.toLowerCase() === email)) {
        throw new Error('Email already in use');
      }
      const id = uid('usr');
      const roleDef = db.roles.find((r) => r.name === targetRole);
      const rolePerms = roleDef ? normalizePermissionList(roleDef.permissions) : getDefaultPermissionsForRole(targetRole);
      const canOverride = Boolean(body.useCustomPermissions) && hasPermission(actor, 'team-users', 'manage') && targetRole !== 'Business Owner';
      const permissions = targetRole === 'Business Owner' ? ['ALL'] : canOverride ? normalizePermissionList(body.permissions) : rolePerms;
      const u = {
        id,
        _id: id,
        name: body.name,
        email,
        password: body.password || 'user123',
        role: targetRole,
        useCustomPermissions: canOverride,
        permissions,
        isActive: body.isActive !== false,
        createdAt: new Date().toISOString()
      };
      db.users.unshift(u);
      logLocalAudit(db, 'CREATE', 'User', id, { name: u.name, role: u.role });
      saveDb(db);
      const { password: _pw, ...safeUser } = u;
      return safeUser;
    }
  }
  if (pathname.startsWith('/api/users/')) {
    const id = pathname.split('/').pop()!;
    const existingIdx = db.users.findIndex((u) => (u._id || u.id) === id);
    if (existingIdx === -1) throw new Error('User not found');
    const existing = db.users[existingIdx];
    if (method === 'PUT') {
      const nextRole = body.role !== undefined ? String(body.role).trim() : existing.role;
      if ((existing.role === 'Business Owner' || nextRole === 'Business Owner') && actor?.role !== 'Business Owner') {
        throw new Error('Only a Business Owner can modify or assign the Business Owner role');
      }
      if ((actor?._id || actor?.id) === id && body.isActive === false) {
        throw new Error('You cannot deactivate your own currently signed-in account');
      }
      if (existing.role === 'Business Owner' && (nextRole !== 'Business Owner' || body.isActive === false)) {
        const activeOwners = db.users.filter((u) => u.role === 'Business Owner' && u.isActive !== false && (u._id || u.id) !== id);
        if (activeOwners.length === 0) throw new Error('At least one active Business Owner account must remain');
      }
      const roleDef = db.roles.find((r) => r.name === nextRole);
      const rolePerms = roleDef ? normalizePermissionList(roleDef.permissions) : getDefaultPermissionsForRole(nextRole);
      let nextCustom = Boolean(existing.useCustomPermissions);
      let nextPerms = existing.permissions;
      if (nextRole === 'Business Owner') {
        nextCustom = false;
        nextPerms = ['ALL'];
      } else if (body.useCustomPermissions !== undefined || body.permissions !== undefined) {
        if (!hasPermission(actor, 'team-users', 'manage')) {
          throw new Error('Managing custom per-user permissions requires Team Manage Role permission');
        }
        nextCustom = Boolean(body.useCustomPermissions ?? existing.useCustomPermissions);
        nextPerms = nextCustom ? normalizePermissionList(body.permissions ?? existing.permissions) : rolePerms;
      } else if (body.role !== undefined && !existing.useCustomPermissions) {
        nextPerms = rolePerms;
      }
      const updatedUser = {
        ...existing,
        ...body,
        role: nextRole,
        useCustomPermissions: nextCustom,
        permissions: nextPerms,
        password: body.password && body.password.trim() ? body.password : existing.password
      };
      db.users[existingIdx] = updatedUser;
      logLocalAudit(db, 'UPDATE', 'User', id, { name: updatedUser.name, role: updatedUser.role, isActive: updatedUser.isActive });
      saveDb(db);
      const { password: _pw, ...safeUser } = updatedUser;
      return { ...safeUser, permissions: resolveEffectivePermissions(safeUser, db.roles) };
    }
    if (method === 'DELETE') {
      if ((actor?._id || actor?.id) === id) throw new Error('You cannot delete the currently signed-in account');
      if (existing.role === 'Business Owner') {
        if (actor?.role !== 'Business Owner') throw new Error('Only a Business Owner can remove a Business Owner account');
        const otherOwners = db.users.filter((u) => u.role === 'Business Owner' && u.isActive !== false && (u._id || u.id) !== id);
        if (otherOwners.length === 0) throw new Error('Cannot delete the last active Business Owner account');
      }
      db.users = db.users.filter((u) => (u._id || u.id) !== id);
      logLocalAudit(db, 'DELETE', 'User', id);
      saveDb(db);
      return { message: 'User deleted' };
    }
  }

  const isTeamAttendanceScope = hasAnyPermission(actor, [
    ['attendance', 'edit'],
    ['attendance', 'approve'],
    ['attendance', 'delete'],
    ['staff', 'view']
  ]);

  const resolveSelfDummyEmployee = (autoCreate = false): Employee | undefined => {
    if (!actor) return undefined;
    let emp = db.employees.find(
      (e) =>
        (e.email && actor.email && e.email.toLowerCase() === actor.email.toLowerCase()) ||
        (e.name && actor.name && e.name.toLowerCase() === actor.name.toLowerCase())
    );
    if (!emp && autoCreate) {
      const defShift = db.shifts.find((s) => s.isDefault) || db.shifts[0];
      emp = {
        _id: uid('emp'),
        employeeCode: `EMP-${String(db.employees.length + 1).padStart(3, '0')}`,
        name: actor.name,
        phone: '0000000000',
        email: actor.email,
        department: 'Operations',
        designation: actor.role || 'Staff Member',
        salary: 0,
        shiftId: defShift?._id,
        shiftName: defShift?.name || 'General Day Shift',
        workMode: 'On-Site',
        weeklyOffDays: [0],
        leaveQuota: { casual: 12, sick: 8, earned: 15 },
        status: 'Active'
      };
      db.employees.push(emp);
      saveDb(db);
    }
    return emp;
  };

  // Mask employee salaries & scope self-service employees cleanly
  if (pathname === '/api/employees' && method === 'GET') {
    if (!isTeamAttendanceScope) {
      const selfEmp = resolveSelfDummyEmployee(true);
      return selfEmp ? [{ ...selfEmp, salary: 0 }] : [];
    }
    const canViewSalaries = hasAnyPermission(actor, [['staff', 'view'], ['attendance', 'approve']]);
    return canViewSalaries ? db.employees : db.employees.map((e) => ({ ...e, salary: 0 }));
  }

  if (pathname.startsWith('/api/employees/') && method === 'PUT' && !hasPermission(actor, 'staff', 'edit')) {
    const id = pathname.slice('/api/employees/'.length);
    const idx = db.employees.findIndex((e) => e._id === id);
    if (idx === -1) throw new Error('Employee not found');
    const sh = body.shiftId ? db.shifts.find((s) => s._id === body.shiftId) : undefined;
    db.employees[idx] = {
      ...db.employees[idx],
      shiftId: body.shiftId ?? db.employees[idx].shiftId,
      shiftName: sh?.name ?? body.shiftName ?? db.employees[idx].shiftName,
      workMode: body.workMode ?? db.employees[idx].workMode
    };
    saveDb(db);
    return db.employees[idx];
  }

  // Generic simple collection CRUD helper
  const simpleCrud = <T extends { _id: string }>(
    basePath: string,
    key: keyof DummyDatabase,
    collectionName: string,
    onCreate?: (item: any) => any
  ) => {
    if (pathname === basePath) {
      if (method === 'GET') return db[key];
      if (method === 'POST') {
        const item = onCreate ? onCreate(body) : { _id: uid(collectionName.toLowerCase()), ...body, createdAt: new Date().toISOString() };
        (db[key] as any[]).unshift(item);
        logLocalAudit(db, 'CREATE', collectionName, item._id, { name: item.name || item.period || item.voucherNumber });
        saveDb(db);
        return item;
      }
    }
    if (pathname.startsWith(`${basePath}/`)) {
      const id = pathname.slice(basePath.length + 1);
      if (method === 'PUT') {
        const arr = db[key] as unknown as T[];
        const idx = arr.findIndex((x) => x._id === id);
        if (idx === -1) throw new Error(`${collectionName} not found`);
        arr[idx] = { ...arr[idx], ...body };
        logLocalAudit(db, 'UPDATE', collectionName, id);
        saveDb(db);
        return arr[idx];
      }
      if (method === 'DELETE') {
        (db[key] as any) = (db[key] as unknown as T[]).filter((x) => x._id !== id);
        logLocalAudit(db, 'DELETE', collectionName, id);
        saveDb(db);
        return { message: `${collectionName} deleted` };
      }
    }
    return undefined;
  };

  // Customers, Suppliers, Services, Accounts, Categories, Brands, Employees, GST Filings, General Ledger
  for (const res of [
    simpleCrud('/api/customers', 'customers', 'Customer', (b) => ({ _id: uid('cust'), ...b, openingBalance: Number(b.openingBalance || 0), currentBalance: Number(b.currentBalance ?? b.openingBalance ?? 0), createdAt: new Date().toISOString() })),
    simpleCrud('/api/suppliers', 'suppliers', 'Supplier', (b) => ({ _id: uid('supp'), ...b, openingBalance: Number(b.openingBalance || 0), currentBalance: Number(b.currentBalance ?? b.openingBalance ?? 0), createdAt: new Date().toISOString() })),
    simpleCrud('/api/services', 'services', 'Service'),
    simpleCrud('/api/accounts', 'accounts', 'Account', (b) => ({ _id: uid('acc'), ...b, balance: Number(b.balance || 0) })),
    simpleCrud('/api/categories', 'categories', 'Category'),
    simpleCrud('/api/brands', 'brands', 'Brand'),
    simpleCrud('/api/employees', 'employees', 'Employee', (b) => {
      const sh = db.shifts.find((s) => s._id === b.shiftId) || db.shifts.find((s) => s.isDefault);
      return {
        _id: uid('emp'),
        employeeCode: b.employeeCode || `EMP-${String(db.employees.length + 1).padStart(3, '0')}`,
        department: b.department || 'Operations',
        shiftId: b.shiftId || sh?._id,
        shiftName: sh?.name || b.shiftName || 'General Day Shift',
        workMode: b.workMode || 'On-Site',
        weeklyOffDays: b.weeklyOffDays || [0],
        leaveQuota: b.leaveQuota || { casual: 12, sick: 8, earned: 15 },
        ...b
      };
    }),
    simpleCrud('/api/gst-filings', 'gstFilings', 'GstFiling', (b) => ({
      _id: uid('gst'), ...b,
      netPayable: b.netPayable ?? Math.max(0, Number(b.outputTax || 0) - Number(b.inputTaxCredit || 0)),
      createdAt: new Date().toISOString()
    })),
    simpleCrud('/api/general-ledger', 'generalLedger', 'GeneralLedger', (b) => ({
      _id: uid('gl'), date: new Date().toISOString(), voucherNumber: b.voucherNumber || `JRN-${Date.now().toString().slice(-4)}`,
      voucherType: b.voucherType || 'Journal', accountHead: b.accountHead, debit: Number(b.debit || 0), credit: Number(b.credit || 0), narration: b.narration || ''
    }))
  ]) {
    if (res !== undefined) return res;
  }

  // Products
  if (pathname === '/api/products') {
    if (method === 'GET') return db.products;
    if (method === 'POST') {
      const opening = Number(body.openingStock || 0);
      const item: Product = { _id: uid('prod'), ...body, openingStock: opening, currentStock: Number(body.currentStock ?? opening) };
      db.products.unshift(item);
      if (item.currentStock > 0) {
        db.stockMovements.unshift({ _id: uid('stm'), productId: item._id, productName: item.name, type: 'Opening', quantity: item.currentStock, referenceNumber: item.code, notes: 'Opening Stock Entry', date: new Date().toISOString() });
      }
      logLocalAudit(db, 'CREATE', 'Product', item._id, { name: item.name });
      saveDb(db);
      return item;
    }
  }
  if (pathname.startsWith('/api/products/')) {
    const id = pathname.split('/').pop()!;
    if (method === 'PUT') {
      const idx = db.products.findIndex((p) => p._id === id);
      if (idx === -1) throw new Error('Product not found');
      const oldStock = db.products[idx].currentStock;
      db.products[idx] = { ...db.products[idx], ...body };
      if (body.currentStock !== undefined && Number(body.currentStock) !== oldStock) {
        db.stockMovements.unshift({ _id: uid('stm'), productId: id, productName: db.products[idx].name, type: 'Adjustment', quantity: Number(body.currentStock) - oldStock, referenceNumber: db.products[idx].code, notes: 'Product stock adjusted', date: new Date().toISOString() });
      }
      logLocalAudit(db, 'UPDATE', 'Product', id, { name: db.products[idx].name });
      saveDb(db);
      return db.products[idx];
    }
    if (method === 'DELETE') {
      db.products = db.products.filter((p) => p._id !== id);
      logLocalAudit(db, 'DELETE', 'Product', id);
      saveDb(db);
      return { message: 'Product deleted' };
    }
  }

  // Sales
  if (pathname === '/api/sales') {
    if (method === 'GET') return db.sales;
    if (method === 'POST') {
      const cust = db.customers.find((c) => c._id === body.customerId);
      const paid = Math.max(0, Number(body.amountPaid || 0));
      const total = Math.max(0, Number(body.grandTotal || 0));
      const due = Math.max(0, Number((total - paid).toFixed(2)));
      const invoiceNumber = `${db.settings.invoicePrefix}${String(db.sales.length + 1).padStart(4, '0')}`;
      const totalTax = Number(body.totalTax || 0);
      const gstEnabled = body.gstEnabled !== undefined ? Boolean(body.gstEnabled) : totalTax > 0 || db.settings.gstEnabled !== false;
      const sale: Sale = {
        _id: uid('sale'), invoiceNumber, invoiceDate: new Date().toISOString(),
        customerId: body.customerId, customerName: cust?.name || 'Customer', customerGstin: cust?.gstin || '',
        items: body.items || [], subtotal: Number(body.subtotal || 0), totalDiscount: Number(body.totalDiscount || 0),
        totalTax, cgstTotal: Number(body.cgstTotal || 0), sgstTotal: Number(body.sgstTotal || 0), igstTotal: 0,
        gstEnabled,
        grandTotal: total, amountPaid: paid, balanceDue: due, paymentMethod: body.paymentMethod || 'Cash',
        paymentStatus: due <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid', notes: body.notes || '', createdBy: 'Admin', createdAt: new Date().toISOString()
      };
      db.sales.unshift(sale);
      for (const it of sale.items) {
        if (it.itemType === 'Product' && it.productId) {
          const prod = db.products.find((p) => p._id === it.productId);
          if (prod) {
            prod.currentStock = Math.max(0, prod.currentStock - Number(it.quantity));
            db.stockMovements.unshift({ _id: uid('stm'), productId: prod._id, productName: prod.name, type: 'Sale', quantity: -Number(it.quantity), referenceNumber: invoiceNumber, notes: `Sold to ${sale.customerName}`, date: new Date().toISOString() });
          }
        }
      }
      if (cust && due > 0) cust.currentBalance += due;
      if (paid > 0) {
        const acc = findAccountForMethod(db, sale.paymentMethod);
        if (acc) {
          acc.balance += paid;
          db.cashTransactions.unshift({ _id: uid('txn'), transactionNumber: `TXN-${Date.now().toString().slice(-6)}`, accountId: acc._id, accountName: acc.name, type: 'CashIn', amount: paid, referenceId: sale._id, description: `Sale ${invoiceNumber}`, date: new Date().toISOString() });
        }
      }
      logLocalAudit(db, 'CREATE', 'Sale', sale._id, { invoiceNumber, grandTotal: total });
      saveDb(db);
      return sale;
    }
  }
  if (pathname.startsWith('/api/sales/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.sales.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Sale not found');
    const existing = db.sales[idx];
    if (method === 'PUT') {
      const paid = body.amountPaid !== undefined ? Number(body.amountPaid) : existing.amountPaid;
      const total = body.grandTotal !== undefined ? Number(body.grandTotal) : existing.grandTotal;
      const due = Math.max(0, Number((total - paid).toFixed(2)));
      const cust = db.customers.find((c) => c._id === (body.customerId || existing.customerId));
      db.sales[idx] = {
        ...existing, ...body,
        customerName: cust?.name || existing.customerName,
        amountPaid: paid, balanceDue: due,
        paymentStatus: due <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid'
      };
      logLocalAudit(db, 'UPDATE', 'Sale', id, { invoiceNumber: existing.invoiceNumber });
      saveDb(db);
      return db.sales[idx];
    }
    if (method === 'DELETE') {
      for (const it of existing.items) {
        if (it.itemType === 'Product' && it.productId) {
          const prod = db.products.find((p) => p._id === it.productId);
          if (prod) prod.currentStock += Number(it.quantity);
        }
      }
      db.sales.splice(idx, 1);
      logLocalAudit(db, 'DELETE', 'Sale', id, { invoiceNumber: existing.invoiceNumber });
      saveDb(db);
      return { message: 'Sale deleted' };
    }
  }

  // Purchases
  if (pathname === '/api/purchases') {
    if (method === 'GET') return db.purchases;
    if (method === 'POST') {
      const supp = db.suppliers.find((s) => s._id === body.supplierId);
      const paid = Math.max(0, Number(body.amountPaid || 0));
      const total = Math.max(0, Number(body.grandTotal || 0));
      const due = Math.max(0, Number((total - paid).toFixed(2)));
      const num = `PUR-2026-${String(db.purchases.length + 1).padStart(4, '0')}`;
      const totalTax = Number(body.totalTax || 0);
      const gstEnabled = body.gstEnabled !== undefined ? Boolean(body.gstEnabled) : totalTax > 0 || db.settings.gstEnabled !== false;
      const pur: Purchase = {
        _id: uid('pur'), purchaseInvoiceNumber: num, purchaseDate: new Date().toISOString(),
        supplierId: body.supplierId, supplierName: supp?.name || 'Supplier', supplierBillNumber: body.supplierBillNumber || '',
        items: body.items || [], subtotal: Number(body.subtotal || 0), totalTax, gstEnabled,
        additionalCharges: Number(body.additionalCharges || 0), grandTotal: total, amountPaid: paid, balanceDue: due,
        paymentMethod: body.paymentMethod || 'Cash', paymentStatus: due <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
        notes: body.notes || '', createdAt: new Date().toISOString()
      };
      db.purchases.unshift(pur);
      for (const it of pur.items) {
        const prod = db.products.find((p) => p._id === it.productId);
        if (prod) prod.currentStock += Number(it.quantity);
      }
      if (supp && due > 0) supp.currentBalance += due;
      logLocalAudit(db, 'CREATE', 'Purchase', pur._id, { purchaseInvoiceNumber: num, grandTotal: total });
      saveDb(db);
      return pur;
    }
  }
  if (pathname.startsWith('/api/purchases/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.purchases.findIndex((p) => p._id === id);
    if (idx === -1) throw new Error('Purchase not found');
    const existing = db.purchases[idx];
    if (method === 'PUT') {
      const paid = body.amountPaid !== undefined ? Number(body.amountPaid) : existing.amountPaid;
      const total = body.grandTotal !== undefined ? Number(body.grandTotal) : existing.grandTotal;
      const due = Math.max(0, Number((total - paid).toFixed(2)));
      db.purchases[idx] = { ...existing, ...body, amountPaid: paid, balanceDue: due, paymentStatus: due <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid' };
      logLocalAudit(db, 'UPDATE', 'Purchase', id);
      saveDb(db);
      return db.purchases[idx];
    }
    if (method === 'DELETE') {
      db.purchases.splice(idx, 1);
      logLocalAudit(db, 'DELETE', 'Purchase', id);
      saveDb(db);
      return { message: 'Purchase deleted' };
    }
  }

  // Payments
  if (pathname === '/api/payments') {
    if (method === 'GET') return db.payments;
    if (method === 'POST') {
      const p: Payment = { _id: uid('pay'), paymentNumber: `PAY-${Date.now().toString().slice(-6)}`, paymentDate: new Date().toISOString(), createdAt: new Date().toISOString(), ...body, amount: Number(body.amount || 0) };
      db.payments.unshift(p);
      const acc = findAccountForMethod(db, p.paymentMethod);
      if (p.type === 'CustomerCollection') {
        const c = db.customers.find((x) => x._id === p.partyId);
        if (c) c.currentBalance = Math.max(0, c.currentBalance - p.amount);
        if (acc) acc.balance += p.amount;
      } else {
        const s = db.suppliers.find((x) => x._id === p.partyId);
        if (s) s.currentBalance = Math.max(0, s.currentBalance - p.amount);
        if (acc) acc.balance -= p.amount;
      }
      logLocalAudit(db, 'CREATE', 'Payment', p._id, { amount: p.amount, partyName: p.partyName });
      saveDb(db);
      return p;
    }
  }
  if (pathname.startsWith('/api/payments/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.payments.findIndex((p) => p._id === id);
    if (idx === -1) throw new Error('Payment not found');
    if (method === 'PUT') {
      db.payments[idx] = { ...db.payments[idx], ...body, amount: Number(body.amount ?? db.payments[idx].amount) };
      logLocalAudit(db, 'UPDATE', 'Payment', id);
      saveDb(db);
      return db.payments[idx];
    }
    if (method === 'DELETE') {
      db.payments.splice(idx, 1);
      logLocalAudit(db, 'DELETE', 'Payment', id);
      saveDb(db);
      return { message: 'Payment deleted' };
    }
  }

  // Expenses & Incomes
  if (pathname === '/api/expenses') {
    if (method === 'GET') return db.expenses;
    if (method === 'POST') {
      const ex: Expense = { _id: uid('exp'), expenseNumber: `EXP-${Date.now().toString().slice(-5)}`, date: new Date().toISOString(), createdAt: new Date().toISOString(), ...body, amount: Number(body.amount || 0) };
      db.expenses.unshift(ex);
      const acc = db.accounts.find((a) => a.name === ex.paymentAccount);
      if (acc) acc.balance -= ex.amount;
      logLocalAudit(db, 'CREATE', 'Expense', ex._id, { category: ex.category, amount: ex.amount });
      saveDb(db);
      return ex;
    }
  }
  if (pathname.startsWith('/api/expenses/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.expenses.findIndex((e) => e._id === id);
    if (idx === -1) throw new Error('Expense not found');
    if (sub === 'status' && method === 'PATCH') {
      db.expenses[idx] = { ...db.expenses[idx], status: body.status };
      logLocalAudit(db, 'UPDATE', 'Expense', id, { expenseNumber: db.expenses[idx].expenseNumber, status: body.status });
      saveDb(db);
      return db.expenses[idx];
    }
    if (method === 'PUT') {
      db.expenses[idx] = { ...db.expenses[idx], ...body, amount: Number(body.amount ?? db.expenses[idx].amount) };
      saveDb(db);
      return db.expenses[idx];
    }
    if (method === 'DELETE') {
      db.expenses.splice(idx, 1);
      saveDb(db);
      return { message: 'Expense deleted' };
    }
  }

  if (pathname === '/api/incomes') {
    if (method === 'GET') return db.incomes;
    if (method === 'POST') {
      const inc: Income = { _id: uid('inc'), incomeNumber: `INC-${Date.now().toString().slice(-5)}`, date: new Date().toISOString(), status: 'Received', createdAt: new Date().toISOString(), ...body, amount: Number(body.amount || 0) };
      db.incomes.unshift(inc);
      const acc = db.accounts.find((a) => a.name === inc.paymentAccount);
      if (acc) acc.balance += inc.amount;
      logLocalAudit(db, 'CREATE', 'Income', inc._id, { category: inc.category, amount: inc.amount });
      saveDb(db);
      return inc;
    }
  }
  if (pathname.startsWith('/api/incomes/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.incomes.findIndex((e) => e._id === id);
    if (idx === -1) throw new Error('Income not found');
    if (sub === 'status' && method === 'PATCH') {
      db.incomes[idx] = { ...db.incomes[idx], status: body.status };
      logLocalAudit(db, 'UPDATE', 'Income', id, { incomeNumber: db.incomes[idx].incomeNumber, status: body.status });
      saveDb(db);
      return db.incomes[idx];
    }
    if (method === 'PUT') {
      db.incomes[idx] = { ...db.incomes[idx], ...body, amount: Number(body.amount ?? db.incomes[idx].amount) };
      saveDb(db);
      return db.incomes[idx];
    }
    if (method === 'DELETE') {
      db.incomes.splice(idx, 1);
      saveDb(db);
      return { message: 'Income deleted' };
    }
  }

  // Cash Transactions
  if (pathname === '/api/cash-transactions') {
    if (method === 'GET') return db.cashTransactions;
    if (method === 'POST') {
      const acc = db.accounts.find((a) => a._id === body.accountId);
      const amt = Number(body.amount || 0);
      const txn: CashTransaction = {
        _id: uid('txn'), transactionNumber: `TXN-${Date.now().toString().slice(-6)}`,
        accountId: acc?._id, accountName: acc?.name || 'Cash in Hand', type: body.type, amount: amt,
        description: body.description || '', date: new Date().toISOString()
      };
      db.cashTransactions.unshift(txn);
      if (acc) acc.balance += body.type === 'CashIn' ? amt : -amt;
      if (body.type === 'Transfer' && body.toAccountId) {
        const dest = db.accounts.find((a) => a._id === body.toAccountId);
        if (dest) dest.balance += amt;
      }
      saveDb(db);
      return txn;
    }
  }
  if (pathname.startsWith('/api/cash-transactions/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.cashTransactions.findIndex((t) => t._id === id);
    if (idx === -1) throw new Error('Transaction not found');
    if (method === 'PUT') {
      const acc = db.accounts.find((a) => a._id === body.accountId);
      db.cashTransactions[idx] = { ...db.cashTransactions[idx], ...body, accountName: acc?.name || db.cashTransactions[idx].accountName, amount: Number(body.amount ?? db.cashTransactions[idx].amount) };
      saveDb(db);
      return db.cashTransactions[idx];
    }
    if (method === 'DELETE') {
      db.cashTransactions.splice(idx, 1);
      saveDb(db);
      return { message: 'Transaction deleted' };
    }
  }

  // Stock Movements
  if (pathname === '/api/stock-movements') {
    if (method === 'GET') return db.stockMovements;
    if (method === 'POST') {
      const prod = db.products.find((p) => p._id === body.productId);
      const qty = Number(body.quantity || 0);
      const mv: StockMovement = {
        _id: uid('stm'), productId: prod?._id, productName: prod?.name || 'Product',
        type: body.type || 'Adjustment', quantity: qty, referenceNumber: body.referenceNumber || `STK-${Date.now().toString().slice(-4)}`,
        notes: body.notes || '', date: new Date().toISOString()
      };
      db.stockMovements.unshift(mv);
      if (prod) prod.currentStock = Math.max(0, prod.currentStock + qty);
      saveDb(db);
      return mv;
    }
  }
  if (pathname.startsWith('/api/stock-movements/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.stockMovements.findIndex((m) => m._id === id);
    if (idx === -1) throw new Error('Movement not found');
    const existing = db.stockMovements[idx];
    if (method === 'PUT') {
      const newQty = Number(body.quantity ?? existing.quantity);
      const prod = db.products.find((p) => p._id === existing.productId);
      if (prod) prod.currentStock = Math.max(0, prod.currentStock + (newQty - existing.quantity));
      db.stockMovements[idx] = { ...existing, ...body, quantity: newQty };
      saveDb(db);
      return db.stockMovements[idx];
    }
    if (method === 'DELETE') {
      const prod = db.products.find((p) => p._id === existing.productId);
      if (prod) prod.currentStock = Math.max(0, prod.currentStock - existing.quantity);
      db.stockMovements.splice(idx, 1);
      saveDb(db);
      return { message: 'Movement deleted' };
    }
  }

  // Salaries
  if (pathname === '/api/salaries/sync-attendance' && method === 'POST') {
    const { month, items = [] } = body;
    const created: Salary[] = [];
    const updated: Salary[] = [];
    const skippedPaid: string[] = [];
    for (const item of items) {
      const emp = db.employees.find((e) => e._id === item.employeeId);
      if (!emp) continue;
      const existingIdx = db.salaries.findIndex((s) => {
        const sid = typeof s.employeeId === 'object' ? s.employeeId?._id : s.employeeId;
        return sid === emp._id && s.month === month;
      });
      if (existingIdx !== -1 && db.salaries[existingIdx].status === 'Paid' && !item.overwritePaid) {
        skippedPaid.push(emp.name);
        continue;
      }
      const basicSalary = Number(item.basicSalary ?? emp.salary ?? 0);
      const overtimePay = Number(item.overtimePay || 0);
      const allowances = overtimePay + Number(item.extraAllowances || 0);
      const lopDeduction = Number(item.lopDeduction || 0);
      const deductions = lopDeduction + Number(item.extraDeductions || 0);
      const netPayable = Math.max(0, Math.round(basicSalary + allowances - deductions));
      const payload: Salary = {
        _id: existingIdx !== -1 ? db.salaries[existingIdx]._id : uid('sal'),
        employeeId: emp._id,
        employeeName: emp.name,
        month,
        basicSalary,
        allowances,
        deductions,
        netPayable,
        status: existingIdx !== -1 ? db.salaries[existingIdx].status : 'Pending',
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
        notes: item.notes || `Auto-synced from ${month} attendance register`,
        createdAt: existingIdx !== -1 ? db.salaries[existingIdx].createdAt : new Date().toISOString()
      };
      if (existingIdx !== -1) {
        db.salaries[existingIdx] = payload;
        updated.push(payload);
      } else {
        db.salaries.unshift(payload);
        created.push(payload);
      }
    }
    logLocalAudit(db, 'CREATE', 'Salary', month, { action: 'ATTENDANCE_PAYROLL_SYNC', created: created.length, updated: updated.length });
    saveDb(db);
    return { created: created.length, updated: updated.length, skippedPaid, records: [...created, ...updated] };
  }

  if (pathname === '/api/salaries') {
    if (method === 'GET') return db.salaries;
    if (method === 'POST') {
      const emp = db.employees.find((e) => e._id === body.employeeId);
      const basic = Number(body.basicSalary || 0);
      const allowances = Number(body.allowances || 0);
      const deductions = Number(body.deductions || 0);
      const sal: Salary = {
        ...body,
        _id: uid('sal'), employeeId: body.employeeId, employeeName: emp?.name || 'Employee',
        month: body.month, basicSalary: basic, allowances, deductions,
        netPayable: basic + allowances - deductions, status: body.status || 'Pending',
        paymentDate: body.status === 'Paid' ? new Date().toISOString() : undefined,
        createdAt: new Date().toISOString()
      };
      db.salaries.unshift(sal);
      saveDb(db);
      return sal;
    }
  }
  if (pathname.startsWith('/api/salaries/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.salaries.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Salary not found');
    if (method === 'PUT') {
      const cur = db.salaries[idx];
      const basic = Number(body.basicSalary ?? cur.basicSalary);
      const allowances = Number(body.allowances ?? cur.allowances);
      const deductions = Number(body.deductions ?? cur.deductions);
      db.salaries[idx] = { ...cur, ...body, basicSalary: basic, allowances, deductions, netPayable: basic + allowances - deductions };
      saveDb(db);
      return db.salaries[idx];
    }
    if (method === 'DELETE') {
      db.salaries.splice(idx, 1);
      saveDb(db);
      return { message: 'Salary deleted' };
    }
  }

  // Shifts
  if (pathname === '/api/shifts') {
    if (method === 'GET') return db.shifts || [];
    if (method === 'POST') {
      if (body.isDefault) db.shifts.forEach((s) => (s.isDefault = false));
      const sh: WorkShift = { ...body, _id: uid('shf'), createdAt: new Date().toISOString() };
      db.shifts.push(sh);
      logLocalAudit(db, 'CREATE', 'WorkShift', sh._id, { name: sh.name, code: sh.code });
      saveDb(db);
      return sh;
    }
  }
  if (pathname.startsWith('/api/shifts/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.shifts.findIndex((s) => s._id === id);
    if (idx === -1) throw new Error('Shift not found');
    if (method === 'PUT') {
      if (body.isDefault) db.shifts.forEach((s) => (s.isDefault = false));
      db.shifts[idx] = { ...db.shifts[idx], ...body };
      db.employees.forEach((e) => { if (e.shiftId === id) e.shiftName = db.shifts[idx].name; });
      saveDb(db);
      return db.shifts[idx];
    }
    if (method === 'DELETE') {
      db.shifts.splice(idx, 1);
      saveDb(db);
      return { message: 'Shift deleted' };
    }
  }

  // Attendance
  const findShiftLocal = (emp?: Employee, shiftId?: string) =>
    db.shifts.find((s) => s._id === (shiftId || emp?.shiftId)) || db.shifts.find((s) => s.isDefault) || db.shifts[0];

  if (pathname === '/api/attendance/punch' && method === 'POST') {
    let { employeeId } = body;
    const { action, workMode, location, geoCoords, notes, reason } = body;
    if (!isTeamAttendanceScope) {
      const selfEmp = resolveSelfDummyEmployee(true);
      if (!selfEmp) throw new Error('No linked employee profile found');
      if (employeeId && employeeId !== selfEmp._id) {
        throw new Error('Staff self-service access only permits punching attendance for your own profile');
      }
      employeeId = selfEmp._id;
    }
    const date = String(body.date || toLocalDateIso()).slice(0, 10);
    const time = String(body.time || toCurrentTimeHHMM());
    const emp = db.employees.find((e) => e._id === employeeId);
    if (!emp) throw new Error('Employee not found');
    const shift = findShiftLocal(emp);
    const policy = db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
    let idx = db.attendance.findIndex((a) => a.employeeId === employeeId && a.date === date);
    let rec = idx !== -1 ? { ...db.attendance[idx] } : null;

    if (action === 'check_in') {
      const explicitStatus = workMode === 'Remote' ? 'WFH' : workMode === 'Field' ? 'On Duty' : undefined;
      const m = computeAttendanceMetrics({ checkIn: time, checkOut: rec?.checkOut, breaks: rec?.breaks, shift, policy, explicitStatus });
      rec = {
        _id: rec?._id || uid('att'), employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department || 'Operations',
        date, shiftId: shift?._id, shiftName: shift?.name || 'General Day Shift',
        status: explicitStatus || m.suggestedStatus, checkIn: time, checkOut: rec?.checkOut, breaks: rec?.breaks || [],
        totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, lateMinutes: m.lateMinutes,
        earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours, overtimeApproved: rec?.overtimeApproved || false,
        workMode: workMode || 'On-Site', checkInMethod: geoCoords ? 'Geofence' : 'Live Clock',
        location: location || (workMode === 'Remote' ? 'Remote / WFH' : 'Main Office'), geoCoords, notes: notes || rec?.notes,
        markedBy: 'Live Clock', updatedAt: new Date().toISOString()
      };
    } else if (action === 'break_start') {
      if (!rec || !rec.checkIn) throw new Error('Employee must check in before starting a break');
      const breaks = [...(rec.breaks || [])];
      if (breaks.some((b) => !b.end)) throw new Error('An active break is already running');
      breaks.push({ start: time, reason: reason || 'Break' });
      rec = { ...rec, breaks, updatedAt: new Date().toISOString() };
    } else if (action === 'break_end') {
      if (!rec || !rec.breaks) throw new Error('No active break found');
      const breaks = rec.breaks.map((b) => ({ ...b }));
      const openIdx = breaks.findIndex((b) => !b.end);
      if (openIdx === -1) throw new Error('No active break found');
      const s = parseTimeToMinutes(breaks[openIdx].start);
      const e = parseTimeToMinutes(time);
      let dur = s !== null && e !== null ? e - s : 0;
      if (dur < 0) dur += 24 * 60;
      breaks[openIdx].end = time;
      breaks[openIdx].durationMinutes = dur;
      const m = computeAttendanceMetrics({ checkIn: rec.checkIn, checkOut: rec.checkOut, breaks, shift, policy, explicitStatus: rec.status });
      rec = { ...rec, breaks, totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, overtimeHours: m.overtimeHours, updatedAt: new Date().toISOString() };
    } else if (action === 'check_out') {
      if (!rec) throw new Error('No check-in found for today');
      const breaks = (rec.breaks || []).map((b) => {
        if (!b.end) {
          const s = parseTimeToMinutes(b.start);
          const e = parseTimeToMinutes(time);
          let dur = s !== null && e !== null ? e - s : 0;
          if (dur < 0) dur += 24 * 60;
          return { ...b, end: time, durationMinutes: dur };
        }
        return b;
      });
      const preserve = rec.status === 'WFH' || rec.status === 'On Duty' ? rec.status : undefined;
      const m = computeAttendanceMetrics({ checkIn: rec.checkIn, checkOut: time, breaks, totalBreakMinutes: breaks.length ? undefined : rec.totalBreakMinutes, shift, policy, explicitStatus: preserve });
      rec = {
        ...rec, breaks, checkOut: time, totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours,
        lateMinutes: m.lateMinutes, earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours,
        status: preserve || m.suggestedStatus, notes: notes || rec.notes, updatedAt: new Date().toISOString()
      };
    } else {
      throw new Error('Invalid punch action');
    }

    if (idx !== -1) db.attendance[idx] = rec;
    else db.attendance.unshift(rec);
    saveDb(db);
    return rec;
  }

  if (pathname === '/api/attendance/bulk' && method === 'POST') {
    const items = Array.isArray(body.items) ? body.items : [];
    const results: AttendanceRecord[] = [];
    const errors: string[] = [];
    const policy = db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
    for (const item of items) {
      const emp = db.employees.find(
        (e) =>
          (item.employeeId && e._id === item.employeeId) ||
          (item.employeeCode && (e.employeeCode || '').toLowerCase() === String(item.employeeCode).trim().toLowerCase()) ||
          (item.employeeName && e.name.toLowerCase() === String(item.employeeName).trim().toLowerCase())
      );
      if (!emp) { errors.push(`Employee not found: ${item.employeeCode || item.employeeName || item.employeeId}`); continue; }
      const date = String(item.date || toLocalDateIso()).slice(0, 10);
      const shift = findShiftLocal(emp, item.shiftId);
      const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
      const checkIn = item.checkIn !== undefined ? item.checkIn : (!nonWorking.includes(item.status) ? shift?.startTime || '09:30' : '');
      const checkOut = item.checkOut !== undefined ? item.checkOut : (!nonWorking.includes(item.status) ? shift?.endTime || '18:30' : '');
      const m = checkIn || checkOut
        ? computeAttendanceMetrics({ checkIn: checkIn || undefined, checkOut: checkOut || undefined, totalBreakMinutes: item.totalBreakMinutes ?? (item.status === 'Half Day' ? 15 : shift?.breakMinutes ?? 60), shift, policy, explicitStatus: item.status })
        : { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: item.status || 'Absent' };

      const idx = db.attendance.findIndex((a) => a.employeeId === emp._id && a.date === date);
      const rec: AttendanceRecord = {
        _id: idx !== -1 ? db.attendance[idx]._id : uid('att'),
        employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department || 'Operations',
        date, shiftId: shift?._id, shiftName: shift?.name || 'General Day Shift',
        status: item.status || m.suggestedStatus, checkIn: checkIn || undefined, checkOut: checkOut || undefined,
        totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, lateMinutes: m.lateMinutes,
        earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours, overtimeApproved: false,
        workMode: item.workMode || (item.status === 'WFH' ? 'Remote' : item.status === 'On Duty' ? 'Field' : 'On-Site'),
        checkInMethod: item.checkInMethod || 'Bulk Import', location: item.location || 'Main Office', notes: item.notes,
        markedBy: 'Bulk Action', updatedAt: new Date().toISOString()
      };
      if (idx !== -1) db.attendance[idx] = rec;
      else db.attendance.unshift(rec);
      results.push(rec);
    }
    saveDb(db);
    return { saved: results.length, errors, records: results };
  }

  if (pathname === '/api/attendance/overtime/approve-bulk' && method === 'POST') {
    let count = 0;
    db.attendance.forEach((a) => {
      if (a.overtimeHours > 0 && (!body.month || a.date.startsWith(body.month))) {
        a.overtimeApproved = Boolean(body.approved);
        count++;
      }
    });
    saveDb(db);
    return { updated: count };
  }

  if (pathname === '/api/attendance') {
    if (method === 'GET') {
      let list = [...(db.attendance || [])];
      if (!isTeamAttendanceScope) {
        const selfEmp = resolveSelfDummyEmployee(true);
        list = selfEmp ? list.filter((a) => a.employeeId === selfEmp._id) : [];
      } else {
        const empQ = params.get('employeeId');
        if (empQ) list = list.filter((a) => a.employeeId === empQ);
      }
      const dateQ = params.get('date');
      const monthQ = params.get('month');
      const statusQ = params.get('status');
      const deptQ = params.get('department');
      if (dateQ) list = list.filter((a) => a.date === dateQ);
      else if (monthQ) list = list.filter((a) => a.date.startsWith(monthQ));
      if (statusQ && statusQ !== 'ALL') list = list.filter((a) => a.status === statusQ);
      if (deptQ && deptQ !== 'ALL') list = list.filter((a) => a.department === deptQ);
      return list.sort((a, b) => b.date.localeCompare(a.date));
    }
    if (method === 'POST') {
      const emp = db.employees.find((e) => e._id === body.employeeId);
      if (!emp) throw new Error('Employee not found');
      const date = String(body.date).slice(0, 10);
      const shift = findShiftLocal(emp, body.shiftId);
      const policy = db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
      const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
      const m = body.status && nonWorking.includes(body.status) && !body.checkIn
        ? { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: body.status }
        : computeAttendanceMetrics({ checkIn: body.checkIn, checkOut: body.checkOut, breaks: body.breaks, totalBreakMinutes: body.totalBreakMinutes, shift, policy, explicitStatus: body.status });
      const idx = db.attendance.findIndex((a) => a.employeeId === emp._id && a.date === date);
      const rec: AttendanceRecord = {
        _id: idx !== -1 ? db.attendance[idx]._id : uid('att'),
        employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department || 'Operations',
        date, shiftId: shift?._id, shiftName: shift?.name || 'General Day Shift',
        status: body.status || m.suggestedStatus, checkIn: body.checkIn || undefined, checkOut: body.checkOut || undefined,
        breaks: body.breaks, totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, lateMinutes: m.lateMinutes,
        earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours, overtimeApproved: body.overtimeApproved ?? false,
        workMode: body.workMode || (body.status === 'WFH' ? 'Remote' : body.status === 'On Duty' ? 'Field' : 'On-Site'),
        checkInMethod: body.checkInMethod || 'Manual', location: body.location, geoCoords: body.geoCoords,
        notes: body.notes, regularized: Boolean(body.regularized), regularizationReason: body.regularizationReason,
        markedBy: body.markedBy || 'Admin', updatedAt: new Date().toISOString()
      };
      if (idx !== -1) db.attendance[idx] = rec;
      else db.attendance.unshift(rec);
      saveDb(db);
      return rec;
    }
  }
  if (pathname.startsWith('/api/attendance/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.attendance.findIndex((a) => a._id === id);
    if (idx === -1) throw new Error('Attendance record not found');
    if (sub === 'overtime' && method === 'PATCH') {
      db.attendance[idx] = { ...db.attendance[idx], overtimeApproved: Boolean(body.overtimeApproved), updatedAt: new Date().toISOString() };
      saveDb(db);
      return db.attendance[idx];
    }
    if (method === 'PUT') {
      const cur = db.attendance[idx];
      const emp = db.employees.find((e) => e._id === cur.employeeId);
      const shift = findShiftLocal(emp, body.shiftId || cur.shiftId);
      const policy = db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
      const checkIn = body.checkIn !== undefined ? body.checkIn : cur.checkIn;
      const checkOut = body.checkOut !== undefined ? body.checkOut : cur.checkOut;
      const status = body.status ?? cur.status;
      const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'];
      const m = nonWorking.includes(status) && !checkIn
        ? { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0, suggestedStatus: status }
        : computeAttendanceMetrics({ checkIn, checkOut, breaks: body.breaks ?? cur.breaks, totalBreakMinutes: body.totalBreakMinutes ?? cur.totalBreakMinutes, shift, policy, explicitStatus: status });
      db.attendance[idx] = {
        ...cur, ...body, shiftId: shift?._id, shiftName: shift?.name || cur.shiftName, status,
        checkIn: checkIn || undefined, checkOut: checkOut || undefined,
        totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours, lateMinutes: m.lateMinutes,
        earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours, updatedAt: new Date().toISOString()
      };
      saveDb(db);
      return db.attendance[idx];
    }
    if (method === 'DELETE') {
      db.attendance.splice(idx, 1);
      saveDb(db);
      return { message: 'Attendance deleted' };
    }
  }

  // Leaves
  if (pathname === '/api/leaves') {
    if (method === 'GET') {
      const list = db.leaves || [];
      if (!isTeamAttendanceScope) {
        const selfEmp = resolveSelfDummyEmployee(true);
        return selfEmp ? list.filter((l) => l.employeeId === selfEmp._id) : [];
      }
      return list;
    }
    if (method === 'POST') {
      let targetEmpId = body.employeeId;
      if (!isTeamAttendanceScope) {
        const selfEmp = resolveSelfDummyEmployee(true);
        if (!selfEmp) throw new Error('No linked employee profile found');
        if (targetEmpId && targetEmpId !== selfEmp._id) {
          throw new Error('Staff self-service can only apply leave for your own profile');
        }
        targetEmpId = selfEmp._id;
      }
      const emp = db.employees.find((e) => e._id === targetEmpId);
      if (!emp) throw new Error('Employee not found');
      const lv: LeaveRequest = {
        ...body, _id: uid('lv'), employeeId: emp._id, employeeName: emp.name, department: emp.department || 'Operations',
        days: Number(body.days || 1), status: body.status || 'Pending', appliedOn: new Date().toISOString()
      };
      db.leaves.unshift(lv);
      saveDb(db);
      return lv;
    }
  }
  if (pathname.startsWith('/api/leaves/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.leaves.findIndex((l) => l._id === id);
    if (idx === -1) throw new Error('Leave request not found');
    if (sub === 'status' && method === 'PATCH') {
      const lv = { ...db.leaves[idx], status: body.status, reviewerNote: body.reviewerNote, reviewedBy: 'Super Admin', reviewedAt: new Date().toISOString() };
      db.leaves[idx] = lv;
      if (body.status === 'Approved') {
        const emp = db.employees.find((e) => e._id === lv.employeeId);
        const shift = findShiftLocal(emp);
        const holSet = new Set(db.holidays.map((h) => h.date));
        const weeklyOffs = emp?.weeklyOffDays?.length ? emp.weeklyOffDays : shift?.weeklyOffDays || [0];
        for (const dt of enumerateDates(lv.startDate, lv.endDate)) {
          if (holSet.has(dt) || weeklyOffs.includes(getDayOfWeek(dt))) continue;
          const aIdx = db.attendance.findIndex((a) => a.employeeId === lv.employeeId && a.date === dt);
          const rec: AttendanceRecord = {
            _id: aIdx !== -1 ? db.attendance[aIdx]._id : uid('att'),
            employeeId: lv.employeeId, employeeName: lv.employeeName, employeeCode: emp?.employeeCode, department: lv.department || emp?.department,
            date: dt, shiftId: shift?._id, shiftName: shift?.name || 'General Day Shift',
            status: lv.isHalfDay ? 'Half Day' : 'On Leave',
            totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0,
            workMode: 'On-Site', checkInMethod: 'Manual', notes: `${lv.leaveType}: ${lv.reason}`, markedBy: 'Leave Approved', updatedAt: new Date().toISOString()
          };
          if (aIdx !== -1) db.attendance[aIdx] = rec;
          else db.attendance.unshift(rec);
        }
      }
      saveDb(db);
      return lv;
    }
    if (method === 'DELETE') {
      db.leaves.splice(idx, 1);
      saveDb(db);
      return { message: 'Leave deleted' };
    }
  }

  // Regularizations
  if (pathname === '/api/regularizations') {
    if (method === 'GET') {
      const list = db.regularizations || [];
      if (!isTeamAttendanceScope) {
        const selfEmp = resolveSelfDummyEmployee(true);
        return selfEmp ? list.filter((r) => r.employeeId === selfEmp._id) : [];
      }
      return list;
    }
    if (method === 'POST') {
      let targetEmpId = body.employeeId;
      if (!isTeamAttendanceScope) {
        const selfEmp = resolveSelfDummyEmployee(true);
        if (!selfEmp) throw new Error('No linked employee profile found');
        if (targetEmpId && targetEmpId !== selfEmp._id) {
          throw new Error('Staff self-service can only submit correction requests for your own profile');
        }
        targetEmpId = selfEmp._id;
      }
      const emp = db.employees.find((e) => e._id === targetEmpId);
      if (!emp) throw new Error('Employee not found');
      const reg: AttendanceRegularization = {
        ...body, _id: uid('reg'), employeeId: emp._id, employeeName: emp.name, department: emp.department || 'Operations',
        status: 'Pending', createdAt: new Date().toISOString()
      };
      db.regularizations.unshift(reg);
      saveDb(db);
      return reg;
    }
  }
  if (pathname.startsWith('/api/regularizations/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.regularizations.findIndex((r) => r._id === id);
    if (idx === -1) throw new Error('Regularization not found');
    if (sub === 'status' && method === 'PATCH') {
      const reg = { ...db.regularizations[idx], status: body.status, reviewerNote: body.reviewerNote, reviewedBy: 'Super Admin', reviewedAt: new Date().toISOString() };
      db.regularizations[idx] = reg;
      if (body.status === 'Approved') {
        const emp = db.employees.find((e) => e._id === reg.employeeId);
        const shift = findShiftLocal(emp);
        const policy = db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
        const m = computeAttendanceMetrics({ checkIn: reg.requestedCheckIn, checkOut: reg.requestedCheckOut, totalBreakMinutes: shift?.breakMinutes ?? 60, shift, policy, explicitStatus: reg.requestedStatus });
        const aIdx = db.attendance.findIndex((a) => a.employeeId === reg.employeeId && a.date === reg.date);
        const rec: AttendanceRecord = {
          _id: aIdx !== -1 ? db.attendance[aIdx]._id : uid('att'),
          employeeId: reg.employeeId, employeeName: reg.employeeName, employeeCode: emp?.employeeCode, department: reg.department || emp?.department,
          date: reg.date, shiftId: shift?._id, shiftName: shift?.name || 'General Day Shift',
          status: reg.requestedStatus, checkIn: reg.requestedCheckIn, checkOut: reg.requestedCheckOut,
          totalBreakMinutes: m.totalBreakMinutes, workHours: m.workHours,
          lateMinutes: reg.requestType === 'Late Arrival Waiver' ? 0 : m.lateMinutes,
          earlyLeaveMinutes: m.earlyLeaveMinutes, overtimeHours: m.overtimeHours,
          workMode: reg.requestedStatus === 'WFH' ? 'Remote' : reg.requestedStatus === 'On Duty' ? 'Field' : 'On-Site',
          checkInMethod: 'Manual', regularized: true, regularizationReason: `${reg.requestType}: ${reg.reason}`,
          notes: body.reviewerNote ? `${reg.reason} (Approved: ${body.reviewerNote})` : reg.reason,
          markedBy: 'Regularized', updatedAt: new Date().toISOString()
        };
        if (aIdx !== -1) db.attendance[aIdx] = rec;
        else db.attendance.unshift(rec);
      }
      saveDb(db);
      return reg;
    }
    if (method === 'DELETE') {
      db.regularizations.splice(idx, 1);
      saveDb(db);
      return { message: 'Regularization deleted' };
    }
  }

  // Holidays
  if (pathname === '/api/holidays') {
    if (method === 'GET') return (db.holidays || []).sort((a, b) => a.date.localeCompare(b.date));
    if (method === 'POST') {
      const h: Holiday = { ...body, _id: uid('hol') };
      db.holidays.push(h);
      saveDb(db);
      return h;
    }
  }
  if (pathname.startsWith('/api/holidays/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.holidays.findIndex((h) => h._id === id);
    if (idx === -1) throw new Error('Holiday not found');
    if (sub === 'apply' && method === 'POST') {
      const h = db.holidays[idx];
      const active = db.employees.filter((e) => e.status === 'Active');
      for (const emp of active) {
        const aIdx = db.attendance.findIndex((a) => a.employeeId === emp._id && a.date === h.date);
        const rec: AttendanceRecord = {
          _id: aIdx !== -1 ? db.attendance[aIdx]._id : uid('att'),
          employeeId: emp._id, employeeName: emp.name, employeeCode: emp.employeeCode, department: emp.department || 'Operations',
          date: h.date, shiftId: emp.shiftId, shiftName: emp.shiftName || 'General Day Shift',
          status: 'Holiday', totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0,
          workMode: 'On-Site', checkInMethod: 'Manual', location: h.name, notes: `Holiday: ${h.name}`, markedBy: 'Admin', updatedAt: new Date().toISOString()
        };
        if (aIdx !== -1) db.attendance[aIdx] = rec;
        else db.attendance.unshift(rec);
      }
      saveDb(db);
      return { applied: active.length, holiday: h };
    }
    if (method === 'PUT') {
      db.holidays[idx] = { ...db.holidays[idx], ...body };
      saveDb(db);
      return db.holidays[idx];
    }
    if (method === 'DELETE') {
      db.holidays.splice(idx, 1);
      saveDb(db);
      return { message: 'Holiday deleted' };
    }
  }

  // Attendance Policy
  if (pathname === '/api/attendance-policy') {
    if (method === 'GET') return db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY;
    if (method === 'PUT') {
      db.attendancePolicy = { ...(db.attendancePolicy || DEFAULT_ATTENDANCE_POLICY), ...body };
      saveDb(db);
      return db.attendancePolicy;
    }
  }

  // Audit Logs
  if (pathname === '/api/audit-logs') {
    if (method === 'GET') return db.auditLogs;
    if (method === 'POST') {
      logLocalAudit(db, body.action || 'CREATE', body.collectionName || 'ComplianceNote', '', body.details || {});
      saveDb(db);
      return db.auditLogs[0];
    }
    if (method === 'DELETE') {
      db.auditLogs = [];
      logLocalAudit(db, 'DELETE', 'AuditLog', '', { message: 'Audit logs cleared' });
      saveDb(db);
      return { message: 'Cleared' };
    }
  }
  if (pathname.startsWith('/api/audit-logs/') && method === 'DELETE') {
    const id = pathname.split('/').pop()!;
    db.auditLogs = db.auditLogs.filter((l) => l._id !== id);
    saveDb(db);
    return { message: 'Deleted' };
  }

  // Vehicles & Fleet
  if (pathname === '/api/vehicles') {
    if (method === 'GET') return db.vehicles || [];
    if (method === 'POST') {
      const reg = String(body.registrationNumber || '').trim().toUpperCase();
      if (!reg || !body.vehicleName) throw new Error('Registration number and vehicle name are required');
      if (db.vehicles.some((v) => v.registrationNumber.toUpperCase() === reg)) {
        throw new Error(`Vehicle ${reg} already exists`);
      }
      const veh: Vehicle = {
        ...body,
        _id: uid('veh'),
        registrationNumber: reg,
        vehicleName: body.vehicleName,
        vehicleType: body.vehicleType || 'Delivery Van',
        fuelType: body.fuelType || 'Diesel',
        status: body.status || 'Active',
        odometerKm: Number(body.odometerKm || 0),
        year: body.year ? Number(body.year) : undefined,
        documents: Array.isArray(body.documents) ? body.documents : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      db.vehicles.unshift(veh);
      logLocalAudit(db, 'CREATE', 'Vehicle', veh._id, { registrationNumber: veh.registrationNumber, status: veh.status });
      saveDb(db);
      return veh;
    }
  }
  if (pathname.startsWith('/api/vehicles/')) {
    const parts = pathname.split('/').filter(Boolean);
    const id = parts[2];
    const sub = parts[3];
    const idx = db.vehicles.findIndex((v) => v._id === id);
    if (idx === -1) throw new Error('Vehicle not found');
    if (sub === 'status' && method === 'PATCH') {
      db.vehicles[idx] = { ...db.vehicles[idx], status: body.status, updatedAt: new Date().toISOString() };
      logLocalAudit(db, 'UPDATE', 'Vehicle', id, { registrationNumber: db.vehicles[idx].registrationNumber, status: body.status });
      saveDb(db);
      return db.vehicles[idx];
    }
    if (method === 'GET') return db.vehicles[idx];
    if (method === 'PUT') {
      db.vehicles[idx] = {
        ...db.vehicles[idx],
        ...body,
        registrationNumber: body.registrationNumber
          ? String(body.registrationNumber).trim().toUpperCase()
          : db.vehicles[idx].registrationNumber,
        odometerKm: body.odometerKm !== undefined ? Number(body.odometerKm || 0) : db.vehicles[idx].odometerKm,
        updatedAt: new Date().toISOString()
      };
      logLocalAudit(db, 'UPDATE', 'Vehicle', id, { registrationNumber: db.vehicles[idx].registrationNumber, status: db.vehicles[idx].status });
      saveDb(db);
      return db.vehicles[idx];
    }
    if (method === 'DELETE') {
      const removed = db.vehicles.splice(idx, 1)[0];
      db.vehicleServices = (db.vehicleServices || []).filter((s) => s.vehicleId !== id);
      db.vehicleTrips = (db.vehicleTrips || []).filter((t) => t.vehicleId !== id);
      db.vehicleFuel = (db.vehicleFuel || []).filter((f) => f.vehicleId !== id);
      logLocalAudit(db, 'DELETE', 'Vehicle', id, { registrationNumber: removed?.registrationNumber });
      saveDb(db);
      return { message: 'Vehicle deleted' };
    }
  }

  // Vehicle Service & Repairs
  if (pathname === '/api/vehicle-services') {
    if (method === 'GET') return [...(db.vehicleServices || [])].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));
    if (method === 'POST') {
      const vehIdx = db.vehicles.findIndex((v) => v._id === body.vehicleId);
      if (vehIdx === -1) throw new Error('Vehicle not found');
      const veh = db.vehicles[vehIdx];
      const rec: VehicleServiceRecord = {
        ...body,
        _id: uid('vsrv'),
        vehicleId: veh._id,
        registrationNumber: veh.registrationNumber,
        vehicleName: veh.vehicleName,
        serviceType: body.serviceType || 'Periodic Service',
        serviceDate: body.serviceDate || toLocalDateIso(),
        odometerKm: Number(body.odometerKm ?? veh.odometerKm ?? 0),
        nextServiceOdometerKm: body.nextServiceOdometerKm ? Number(body.nextServiceOdometerKm) : undefined,
        cost: Number(body.cost || 0),
        status: body.status || 'Completed',
        createdAt: new Date().toISOString()
      };
      db.vehicleServices = [rec, ...(db.vehicleServices || [])];
      if (rec.odometerKm > (veh.odometerKm || 0)) veh.odometerKm = rec.odometerKm;
      if (rec.status === 'Completed') {
        veh.lastServiceDate = rec.serviceDate;
        if (rec.nextServiceDate) veh.nextServiceDate = rec.nextServiceDate;
        if (rec.nextServiceOdometerKm) veh.nextServiceOdometerKm = rec.nextServiceOdometerKm;
        if (veh.status === 'Under Maintenance') veh.status = 'Active';
      } else if (rec.status === 'In Progress') {
        veh.status = 'Under Maintenance';
      }
      logLocalAudit(db, 'CREATE', 'VehicleService', rec._id, { registrationNumber: veh.registrationNumber, cost: rec.cost });
      saveDb(db);
      return rec;
    }
  }
  if (pathname.startsWith('/api/vehicle-services/')) {
    const id = pathname.slice('/api/vehicle-services/'.length);
    const list = db.vehicleServices || [];
    const idx = list.findIndex((r) => r._id === id);
    if (idx === -1) throw new Error('Service record not found');
    if (method === 'PUT') {
      const updated: VehicleServiceRecord = {
        ...list[idx],
        ...body,
        odometerKm: body.odometerKm !== undefined ? Number(body.odometerKm) : list[idx].odometerKm,
        nextServiceOdometerKm: body.nextServiceOdometerKm !== undefined ? Number(body.nextServiceOdometerKm) : list[idx].nextServiceOdometerKm,
        cost: body.cost !== undefined ? Number(body.cost) : list[idx].cost
      };
      list[idx] = updated;
      db.vehicleServices = list;
      const veh = db.vehicles.find((v) => v._id === updated.vehicleId);
      if (veh) {
        if (updated.odometerKm > (veh.odometerKm || 0)) veh.odometerKm = updated.odometerKm;
        if (updated.status === 'Completed') {
          veh.lastServiceDate = updated.serviceDate;
          if (updated.nextServiceDate) veh.nextServiceDate = updated.nextServiceDate;
          if (updated.nextServiceOdometerKm) veh.nextServiceOdometerKm = updated.nextServiceOdometerKm;
          if (veh.status === 'Under Maintenance') veh.status = 'Active';
        } else if (updated.status === 'In Progress') {
          veh.status = 'Under Maintenance';
        }
      }
      logLocalAudit(db, 'UPDATE', 'VehicleService', id, { status: updated.status, cost: updated.cost });
      saveDb(db);
      return updated;
    }
    if (method === 'DELETE') {
      list.splice(idx, 1);
      db.vehicleServices = list;
      logLocalAudit(db, 'DELETE', 'VehicleService', id);
      saveDb(db);
      return { message: 'Service record deleted' };
    }
  }

  // Vehicle Trips & Dispatch Sheets
  if (pathname === '/api/vehicle-trips') {
    if (method === 'GET') return [...(db.vehicleTrips || [])].sort((a, b) => b.departureDate.localeCompare(a.departureDate));
    if (method === 'POST') {
      const veh = db.vehicles.find((v) => v._id === body.vehicleId);
      if (!veh) throw new Error('Vehicle not found');
      const startOdo = Number(body.startOdometerKm ?? veh.odometerKm ?? 0);
      const endOdo = body.endOdometerKm !== undefined && body.endOdometerKm !== '' ? Number(body.endOdometerKm) : undefined;
      const distanceKm = endOdo !== undefined && endOdo >= startOdo ? endOdo - startOdo : Number(body.distanceKm || 0);
      const rec: VehicleTripRecord = {
        ...body,
        _id: uid('vtrp'),
        tripNumber: body.tripNumber || `TRP-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
        vehicleId: veh._id,
        registrationNumber: veh.registrationNumber,
        vehicleName: veh.vehicleName,
        driverName: body.driverName || veh.driverName || 'Assigned Driver',
        driverPhone: body.driverPhone || veh.driverPhone || '',
        departureDate: body.departureDate || toLocalDateIso(),
        startOdometerKm: startOdo,
        endOdometerKm: endOdo,
        distanceKm,
        freightRevenue: Number(body.freightRevenue || 0),
        tripExpense: Number(body.tripExpense || 0),
        status: body.status || 'In Transit',
        createdAt: new Date().toISOString()
      };
      db.vehicleTrips = [rec, ...(db.vehicleTrips || [])];
      if (Math.max(startOdo, endOdo || 0) > (veh.odometerKm || 0)) veh.odometerKm = Math.max(startOdo, endOdo || 0);
      if (rec.driverName) veh.driverName = rec.driverName;
      if (rec.driverPhone) veh.driverPhone = rec.driverPhone;
      if (rec.status === 'In Transit') {
        veh.status = 'On Trip';
        veh.currentLocation = `${rec.origin} → ${rec.destination}`;
      } else if (rec.status === 'Completed') {
        veh.currentLocation = rec.destination;
        if (veh.status === 'On Trip') veh.status = 'Active';
      }
      logLocalAudit(db, 'CREATE', 'VehicleTrip', rec._id, { tripNumber: rec.tripNumber, registrationNumber: veh.registrationNumber });
      saveDb(db);
      return rec;
    }
  }
  if (pathname.startsWith('/api/vehicle-trips/')) {
    const id = pathname.slice('/api/vehicle-trips/'.length);
    const list = db.vehicleTrips || [];
    const idx = list.findIndex((r) => r._id === id);
    if (idx === -1) throw new Error('Trip record not found');
    if (method === 'PUT') {
      const startOdo = Number(body.startOdometerKm ?? list[idx].startOdometerKm ?? 0);
      const endOdo = body.endOdometerKm !== undefined && body.endOdometerKm !== '' ? Number(body.endOdometerKm) : list[idx].endOdometerKm;
      const distanceKm = endOdo !== undefined && endOdo >= startOdo ? endOdo - startOdo : Number(body.distanceKm ?? list[idx].distanceKm ?? 0);
      const updated: VehicleTripRecord = { ...list[idx], ...body, startOdometerKm: startOdo, endOdometerKm: endOdo, distanceKm };
      list[idx] = updated;
      db.vehicleTrips = list;
      const veh = db.vehicles.find((v) => v._id === updated.vehicleId);
      if (veh) {
        if (Math.max(startOdo, endOdo || 0) > (veh.odometerKm || 0)) veh.odometerKm = Math.max(startOdo, endOdo || 0);
        if (updated.status === 'In Transit') {
          veh.status = 'On Trip';
          veh.currentLocation = `${updated.origin} → ${updated.destination}`;
        } else if (updated.status === 'Completed') {
          veh.currentLocation = updated.destination;
          if (veh.status === 'On Trip') veh.status = 'Active';
        }
      }
      logLocalAudit(db, 'UPDATE', 'VehicleTrip', id, { status: updated.status, distanceKm });
      saveDb(db);
      return updated;
    }
    if (method === 'DELETE') {
      list.splice(idx, 1);
      db.vehicleTrips = list;
      logLocalAudit(db, 'DELETE', 'VehicleTrip', id);
      saveDb(db);
      return { message: 'Trip record deleted' };
    }
  }

  // Vehicle Fuel & Mileage
  if (pathname === '/api/vehicle-fuel') {
    if (method === 'GET') return [...(db.vehicleFuel || [])].sort((a, b) => b.date.localeCompare(a.date));
    if (method === 'POST') {
      const veh = db.vehicles.find((v) => v._id === body.vehicleId);
      if (!veh) throw new Error('Vehicle not found');
      const litres = Number(body.litres || 0);
      const rate = Number(body.ratePerLitre || 0);
      const odo = Number(body.odometerKm ?? veh.odometerKm ?? 0);
      const prior = [...(db.vehicleFuel || [])]
        .filter((f) => f.vehicleId === veh._id && f.odometerKm < odo)
        .sort((a, b) => b.odometerKm - a.odometerKm)[0];
      const prevOdo = prior?.odometerKm;
      const mileageKmpl = prevOdo && odo > prevOdo && litres > 0 ? Number(((odo - prevOdo) / litres).toFixed(1)) : undefined;
      const totalCost = body.totalCost && Number(body.totalCost) > 0 ? Number(body.totalCost) : Number((litres * rate).toFixed(2));
      const rec: VehicleFuelRecord = {
        ...body,
        _id: uid('vful'),
        vehicleId: veh._id,
        registrationNumber: veh.registrationNumber,
        vehicleName: veh.vehicleName,
        date: body.date || toLocalDateIso(),
        fuelType: body.fuelType || veh.fuelType,
        litres,
        ratePerLitre: rate,
        totalCost,
        odometerKm: odo,
        previousOdometerKm: prevOdo,
        mileageKmpl,
        fullTank: body.fullTank !== false,
        createdAt: new Date().toISOString()
      };
      db.vehicleFuel = [rec, ...(db.vehicleFuel || [])];
      if (odo > (veh.odometerKm || 0)) veh.odometerKm = odo;
      logLocalAudit(db, 'CREATE', 'VehicleFuel', rec._id, { registrationNumber: veh.registrationNumber, litres, totalCost });
      saveDb(db);
      return rec;
    }
  }
  if (pathname.startsWith('/api/vehicle-fuel/')) {
    const id = pathname.slice('/api/vehicle-fuel/'.length);
    const list = db.vehicleFuel || [];
    const idx = list.findIndex((r) => r._id === id);
    if (idx === -1) throw new Error('Fuel record not found');
    if (method === 'PUT') {
      const litres = Number(body.litres ?? list[idx].litres);
      const rate = Number(body.ratePerLitre ?? list[idx].ratePerLitre);
      const totalCost = body.totalCost !== undefined ? Number(body.totalCost) : Number((litres * rate).toFixed(2));
      list[idx] = { ...list[idx], ...body, litres, ratePerLitre: rate, odometerKm: Number(body.odometerKm ?? list[idx].odometerKm), totalCost };
      db.vehicleFuel = list;
      logLocalAudit(db, 'UPDATE', 'VehicleFuel', id, { litres, totalCost });
      saveDb(db);
      return list[idx];
    }
    if (method === 'DELETE') {
      list.splice(idx, 1);
      db.vehicleFuel = list;
      logLocalAudit(db, 'DELETE', 'VehicleFuel', id);
      saveDb(db);
      return { message: 'Fuel record deleted' };
    }
  }

  // Settings
  if (pathname === '/api/settings' && method === 'GET') return db.settings;
  if (pathname === '/api/settings/reset' && method === 'POST') {
    db.settings = createInitialDummyDb().settings;
    saveDb(db);
    return db.settings;
  }
  if (pathname.startsWith('/api/settings/') && method === 'PUT') {
    db.settings = { ...db.settings, ...body };
    logLocalAudit(db, 'UPDATE', 'Settings', db.settings._id, { businessName: db.settings.businessName });
    saveDb(db);
    return db.settings;
  }

  throw new Error(`Endpoint not handled: ${method} ${pathname}`);
}
