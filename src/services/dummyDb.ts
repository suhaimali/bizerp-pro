import {
  User, Customer, Supplier, Product, Service, Sale, Purchase, Payment,
  Expense, Income, Account, CashTransaction, GeneralLedger, StockMovement,
  Employee, Salary, GstFiling, AuditLog, Settings, DashboardStats, SearchResultItem, Vehicle
} from '../types';

const STORAGE_KEY = 'bizerp_pro_dummy_db_v2';

export interface DummyDatabase {
  users: Array<User & { password?: string }>;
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
  auditLogs: AuditLog[];
  settings: Settings;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function createInitialDummyDb(): DummyDatabase {
  const users: Array<User & { password?: string }> = [
    { id: 'usr_1', _id: 'usr_1', name: 'Super Admin', email: 'admin@bizerppro.in', password: 'admin123', role: 'Business Owner', permissions: ['ALL'], isActive: true, createdAt: daysAgo(180) },
    { id: 'usr_2', _id: 'usr_2', name: 'Priya Sharma', email: 'priya@bizerppro.in', password: 'user123', role: 'Accountant', permissions: ['ALL'], isActive: true, createdAt: daysAgo(120) },
    { id: 'usr_3', _id: 'usr_3', name: 'Arjun Deshmukh', email: 'arjun@bizerppro.in', password: 'user123', role: 'Manager', permissions: ['ALL'], isActive: true, createdAt: daysAgo(90) },
    { id: 'usr_4', _id: 'usr_4', name: 'Sneha Kulkarni', email: 'sneha@bizerppro.in', password: 'user123', role: 'Sales Staff', permissions: ['ALL'], isActive: true, createdAt: daysAgo(45) }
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
    { _id: 'exp_1', expenseNumber: 'EXP-2601', category: 'Rent', description: 'Monthly commercial office & godown lease', amount: 24000, date: daysAgo(27), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'RENT-NOV26', createdAt: daysAgo(27) },
    { _id: 'exp_2', expenseNumber: 'EXP-2602', category: 'Electricity', description: 'MSEB commercial power & AC bill', amount: 6850, date: daysAgo(21), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'ELEC-8812', createdAt: daysAgo(21) },
    { _id: 'exp_3', expenseNumber: 'EXP-2603', category: 'Internet', description: 'Airtel Xstream 300Mbps Business Fiber', amount: 2499, date: daysAgo(18), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'AIR-4410', createdAt: daysAgo(18) },
    { _id: 'exp_4', expenseNumber: 'EXP-2604', category: 'Transportation', description: 'Local tempo & courier shipping charges', amount: 4320, date: daysAgo(13), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'LOG-109', createdAt: daysAgo(13) },
    { _id: 'exp_5', expenseNumber: 'EXP-2605', category: 'Marketing', description: 'Google Ads & festive catalog printing', amount: 8500, date: daysAgo(9), paymentAccount: 'HDFC Current Account', paymentMethod: 'Card', referenceNumber: 'MKT-221', createdAt: daysAgo(9) },
    { _id: 'exp_6', expenseNumber: 'EXP-2606', category: 'Office', description: 'Pantry, tea, water cans & stationery', amount: 3150, date: daysAgo(5), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'OFF-332', createdAt: daysAgo(5) },
    { _id: 'exp_7', expenseNumber: 'EXP-2607', category: 'Maintenance', description: 'Office AC servicing & CCTV tune-up', amount: 2800, date: daysAgo(2), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'MNT-044', createdAt: daysAgo(2) }
  ];

  const incomes: Income[] = [
    { _id: 'inc_1', incomeNumber: 'INC-2601', category: 'Commission', description: 'Dell Partner quarterly target incentive', amount: 12500, date: daysAgo(24), paymentAccount: 'HDFC Current Account', createdAt: daysAgo(24) },
    { _id: 'inc_2', incomeNumber: 'INC-2602', category: 'Service Revenue', description: 'Priority warranty facilitation & RMA fee', amount: 4200, date: daysAgo(15), paymentAccount: 'UPI / Google Pay', createdAt: daysAgo(15) },
    { _id: 'inc_3', incomeNumber: 'INC-2603', category: 'Interest', description: 'ICICI quarterly business sweep interest', amount: 3850, date: daysAgo(10), paymentAccount: 'ICICI Business Savings', createdAt: daysAgo(10) },
    { _id: 'inc_4', incomeNumber: 'INC-2604', category: 'Scrap Sales', description: 'Old cardboard packaging & e-waste recycling', amount: 1950, date: daysAgo(4), paymentAccount: 'Cash in Hand', createdAt: daysAgo(4) }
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
    { _id: 'emp_1', name: 'Priya Sharma', phone: '9822334455', email: 'priya@bizerppro.in', designation: 'Senior Accounts Manager', salary: 48000, status: 'Active' },
    { _id: 'emp_2', name: 'Arjun Deshmukh', phone: '9765432109', email: 'arjun@bizerppro.in', designation: 'Sales & Channel Lead', salary: 38000, status: 'Active' },
    { _id: 'emp_3', name: 'Sneha Kulkarni', phone: '9890445566', email: 'sneha@bizerppro.in', designation: 'GST Billing Executive', salary: 26000, status: 'Active' },
    { _id: 'emp_4', name: 'Rohan Patil', phone: '9730112244', email: 'rohan@bizerppro.in', designation: 'Inventory & Warehouse Officer', salary: 24000, status: 'Active' },
    { _id: 'emp_5', name: 'Amit Joshi', phone: '9850667788', email: 'amit@bizerppro.in', designation: 'Field IT & AMC Technician', salary: 29000, status: 'Active' },
    { _id: 'emp_6', name: 'Neha Verma', phone: '9819223344', email: 'neha@bizerppro.in', designation: 'Customer Support Associate', salary: 22000, status: 'Inactive' }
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
      purchaseDate: '2024-06-01',
      documents: [],
      notes: 'Local urgent spares & invoice document runner',
      createdAt: daysAgo(15)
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
    invoicePrefix: 'INV-2026-',
    currencySymbol: '₹',
    financialYear: '2026-2027',
    invoiceFooter: 'Thank you for your business! Subject to Mumbai jurisdiction.'
  };

  return {
    users, customers, suppliers, categories, brands, products, services,
    sales, purchases, payments, expenses, incomes, accounts, cashTransactions,
    generalLedger, stockMovements, employees, salaries, gstFilings, vehicles, auditLogs, settings
  };
}

function loadDb(): DummyDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.sales)) {
        if (!Array.isArray(parsed.vehicles)) {
          parsed.vehicles = createInitialDummyDb().vehicles;
          saveDb(parsed);
        }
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

export function handleDummyRequest(endpoint: string, options: RequestInit = {}): any {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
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
    logLocalAudit(db, 'LOGIN', 'User', user._id || user.id, { email: user.email });
    saveDb(db);
    return {
      accessToken: 'dummy_access_token_' + Date.now(),
      refreshToken: 'dummy_refresh_token_' + Date.now(),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: user.permissions }
    };
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').toLowerCase().trim();
    if (db.users.some((u) => u.email.toLowerCase() === email)) throw new Error('User already exists');
    const newId = uid('usr');
    db.users.unshift({
      id: newId, _id: newId, name: body.name, email, password: body.password,
      role: body.role || 'Administrator', permissions: ['ALL'], isActive: true, createdAt: new Date().toISOString()
    });
    logLocalAudit(db, 'CREATE', 'User', newId, { email });
    saveDb(db);
    return { message: 'User registered successfully', userId: newId };
  }

  if (pathname === '/api/seed' && method === 'POST') {
    resetLocalDummyDb();
    return { message: 'Full dummy database loaded across all modules!' };
  }

  // Search
  if (pathname === '/api/search' && method === 'GET') {
    const q = (params.get('q') || '').trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [
      ...db.sales.filter((s) => `${s.invoiceNumber} ${s.customerName}`.toLowerCase().includes(q)).slice(0, 4)
        .map((s) => ({ id: s._id, title: s.invoiceNumber, subtitle: `${s.customerName} • ₹${s.grandTotal.toLocaleString('en-IN')}`, module: 'sales', badge: 'Sale' })),
      ...db.purchases.filter((p) => `${p.purchaseInvoiceNumber} ${p.supplierName}`.toLowerCase().includes(q)).slice(0, 4)
        .map((p) => ({ id: p._id, title: p.purchaseInvoiceNumber, subtitle: `${p.supplierName} • ₹${p.grandTotal.toLocaleString('en-IN')}`, module: 'purchases', badge: 'Purchase' })),
      ...db.customers.filter((c) => `${c.name} ${c.phone} ${c.city || ''}`.toLowerCase().includes(q)).slice(0, 4)
        .map((c) => ({ id: c._id, title: c.name, subtitle: `${c.phone} • ${c.customerType}`, module: 'customers', badge: 'Customer' })),
      ...db.suppliers.filter((s) => `${s.name} ${s.phone}`.toLowerCase().includes(q)).slice(0, 4)
        .map((s) => ({ id: s._id, title: s.name, subtitle: `${s.phone} • ${s.state || 'India'}`, module: 'suppliers', badge: 'Supplier' })),
      ...db.products.filter((p) => `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(q)).slice(0, 4)
        .map((p) => ({ id: p._id, title: p.name, subtitle: `${p.code} • Stock: ${p.currentStock} ${p.unit}`, module: 'products', badge: 'Product' })),
      ...db.services.filter((s) => `${s.name} ${s.code}`.toLowerCase().includes(q)).slice(0, 3)
        .map((s) => ({ id: s._id, title: s.name, subtitle: `${s.code} • ₹${s.price}`, module: 'services', badge: 'Service' })),
      ...db.employees.filter((e) => `${e.name} ${e.designation}`.toLowerCase().includes(q)).slice(0, 3)
        .map((e) => ({ id: e._id, title: e.name, subtitle: `${e.designation} • ${e.phone}`, module: 'staff', badge: 'Staff' }))
    ];
    return results;
  }

  // Dashboard Stats
  if (pathname === '/api/dashboard/stats' && method === 'GET') {
    const totalSales = db.sales.reduce((s, x) => s + x.grandTotal, 0);
    const totalPurchases = db.purchases.reduce((s, x) => s + x.grandTotal, 0);
    const totalExpenses = db.expenses.reduce((s, x) => s + x.amount, 0);
    const totalIncomes = db.incomes.reduce((s, x) => s + x.amount, 0);
    const lowStockList = db.products.filter((p) => p.currentStock <= p.minimumStock);
    const monthlyMap = new Map<string, { _id: string; totalSales: number; count: number }>();
    for (const s of db.sales) {
      const key = new Date(s.invoiceDate).toISOString().slice(0, 7);
      const cur = monthlyMap.get(key) || { _id: key, totalSales: 0, count: 0 };
      cur.totalSales += s.grandTotal;
      cur.count += 1;
      monthlyMap.set(key, cur);
    }
    const monthlySales = Array.from(monthlyMap.values()).sort((a, b) => a._id.localeCompare(b._id)).slice(-6);
    const stats: DashboardStats = {
      totalSales,
      totalPurchases,
      totalRevenue: totalSales + totalIncomes,
      totalExpenses,
      grossProfit: totalSales - totalPurchases,
      netProfit: totalSales - totalPurchases + totalIncomes - totalExpenses,
      totalCustomers: db.customers.length,
      totalSuppliers: db.suppliers.length,
      totalProducts: db.products.length,
      lowStockProducts: lowStockList.length,
      lowStockList,
      unpaidSalesCount: db.sales.filter((s) => s.paymentStatus !== 'Paid').length,
      pendingSalariesCount: db.salaries.filter((s) => s.status === 'Pending').length,
      customerOutstanding: db.customers.reduce((s, c) => s + (c.currentBalance || 0), 0),
      supplierOutstanding: db.suppliers.reduce((s, c) => s + (c.currentBalance || 0), 0),
      cashInHand: db.accounts.filter((a) => a.accountType === 'Cash').reduce((s, a) => s + a.balance, 0),
      bankBalance: db.accounts.filter((a) => a.accountType === 'Bank').reduce((s, a) => s + a.balance, 0),
      onlinePaymentBalance: db.accounts.filter((a) => a.accountType === 'UPI' || a.accountType === 'Online').reduce((s, a) => s + a.balance, 0),
      recentSales: db.sales.slice(0, 6),
      recentPurchases: db.purchases.slice(0, 6),
      monthlySales
    };
    return stats;
  }

  // Users
  if (pathname === '/api/users') {
    if (method === 'GET') return db.users.map(({ password: _p, ...u }) => u);
    if (method === 'POST') {
      const id = uid('usr');
      const u = { id, _id: id, name: body.name, email: body.email, password: body.password || 'user123', role: body.role || 'Staff', permissions: ['ALL'], isActive: body.isActive !== false, createdAt: new Date().toISOString() };
      db.users.unshift(u);
      logLocalAudit(db, 'CREATE', 'User', id, { name: u.name, role: u.role });
      saveDb(db);
      return u;
    }
  }
  if (pathname.startsWith('/api/users/')) {
    const id = pathname.split('/').pop()!;
    if (method === 'PUT') {
      db.users = db.users.map((u) => ((u._id || u.id) === id ? { ...u, ...body, password: body.password || u.password } : u));
      logLocalAudit(db, 'UPDATE', 'User', id, { role: body.role });
      saveDb(db);
      return db.users.find((u) => (u._id || u.id) === id);
    }
    if (method === 'DELETE') {
      db.users = db.users.filter((u) => (u._id || u.id) !== id);
      logLocalAudit(db, 'DELETE', 'User', id);
      saveDb(db);
      return { message: 'User deleted' };
    }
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
    simpleCrud('/api/employees', 'employees', 'Employee'),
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
      const sale: Sale = {
        _id: uid('sale'), invoiceNumber, invoiceDate: new Date().toISOString(),
        customerId: body.customerId, customerName: cust?.name || 'Customer', customerGstin: cust?.gstin || '',
        items: body.items || [], subtotal: Number(body.subtotal || 0), totalDiscount: Number(body.totalDiscount || 0),
        totalTax: Number(body.totalTax || 0), cgstTotal: Number(body.cgstTotal || 0), sgstTotal: Number(body.sgstTotal || 0), igstTotal: 0,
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
      const pur: Purchase = {
        _id: uid('pur'), purchaseInvoiceNumber: num, purchaseDate: new Date().toISOString(),
        supplierId: body.supplierId, supplierName: supp?.name || 'Supplier', supplierBillNumber: body.supplierBillNumber || '',
        items: body.items || [], subtotal: Number(body.subtotal || 0), totalTax: Number(body.totalTax || 0),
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
    const id = pathname.split('/').pop()!;
    const idx = db.expenses.findIndex((e) => e._id === id);
    if (idx === -1) throw new Error('Expense not found');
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
      const inc: Income = { _id: uid('inc'), incomeNumber: `INC-${Date.now().toString().slice(-5)}`, date: new Date().toISOString(), createdAt: new Date().toISOString(), ...body, amount: Number(body.amount || 0) };
      db.incomes.unshift(inc);
      const acc = db.accounts.find((a) => a.name === inc.paymentAccount);
      if (acc) acc.balance += inc.amount;
      logLocalAudit(db, 'CREATE', 'Income', inc._id, { category: inc.category, amount: inc.amount });
      saveDb(db);
      return inc;
    }
  }
  if (pathname.startsWith('/api/incomes/')) {
    const id = pathname.split('/').pop()!;
    const idx = db.incomes.findIndex((e) => e._id === id);
    if (idx === -1) throw new Error('Income not found');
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
  if (pathname === '/api/salaries') {
    if (method === 'GET') return db.salaries;
    if (method === 'POST') {
      const emp = db.employees.find((e) => e._id === body.employeeId);
      const basic = Number(body.basicSalary || 0);
      const allowances = Number(body.allowances || 0);
      const deductions = Number(body.deductions || 0);
      const sal: Salary = {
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
      logLocalAudit(db, 'DELETE', 'Vehicle', id, { registrationNumber: removed?.registrationNumber });
      saveDb(db);
      return { message: 'Vehicle deleted' };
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
