export const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'inventory_manager', label: 'Inventory Manager' },
  { value: 'sales_employee', label: 'Sales Employee' },
  { value: 'viewer', label: 'Viewer' },
];

export const ORDER_STATUSES = ['Created', 'Confirmed', 'Processing', 'Completed', 'Cancelled'];
export const MOVEMENT_TYPES = ['RECEIPT', 'ADJUSTMENT', 'ORDER_DEDUCTION', 'CANCEL_RESTORE'];

export const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(val || 0));

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
