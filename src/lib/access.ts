// Who can do what. Roles are lists of permissions; each user has one role plus the godowns they may work in.
// The same shape becomes the `roles`, `role_permissions`, `users` and `user_godowns` tables in Postgres later,
// and the API checks it on every request. New modules (Sales, HR, ...) just add entries to MODULES.

import type { IconName } from '@/components/ui';

export type Permission =
  // Warehouse dispatch
  | 'stock.view'
  | 'stock.putaway'
  | 'stock.transfer'
  | 'stock.mismatch'
  | 'stock.out'
  | 'reports.view'
  | 'orders.view'
  | 'orders.assign'
  | 'slips.make'
  | 'slips.approve'
  | 'slips.approve120'
  | 'parties.manage'
  | 'orders.pick'
  | 'orders.pack'
  | 'bills.send'
  | 'logic.sync'
  | 'ai.use'
  // Sales management (module coming later; access can be given now)
  | 'sales.view'
  | 'sales.manage'
  // HR management (module coming later; access can be given now)
  | 'hr.view'
  | 'hr.manage'
  // Admin
  | 'admin.users';

export type ModuleDef = {
  id: string;
  name: string;
  icon: IconName;
  /** false = the module itself is not built yet; access can still be given now and starts working when it ships. */
  live: boolean;
  permissions: { id: Permission; label: string; hint: string }[];
};

export const MODULES: ModuleDef[] = [
  {
    id: 'dispatch',
    name: 'Warehouse dispatch',
    icon: 'cube-outline',
    live: true,
    permissions: [
      { id: 'stock.view', label: 'See stock and racks', hint: 'Rack map, rack contents, find items' },
      { id: 'stock.putaway', label: 'Put away stock', hint: 'Scan pieces into a rack' },
      { id: 'stock.transfer', label: 'Move stock between racks', hint: 'Transfers and free-up-space moves' },
      { id: 'stock.out', label: 'Take stock out without an order', hint: 'A customer takes a few pieces, bill made later' },
      { id: 'reports.view', label: 'See reports', hint: 'Output report and dead stock' },
      { id: 'stock.mismatch', label: 'See Logic mismatches', hint: 'Items where the app and Logic differ' },
      { id: 'orders.view', label: 'See sales orders', hint: 'Orders tab and order details' },
      { id: 'slips.make', label: 'Make packing slips', hint: 'Manual and automatic' },
      { id: 'slips.approve', label: 'Approve packing slips', hint: 'Every slip needs this before picking' },
      { id: 'slips.approve120', label: 'Approve parties over 120 days', hint: 'Outstanding older than 120 days. Admin only.' },
      { id: 'parties.manage', label: 'Set party category, hold and picker work', hint: 'A, B, C, stop a party, picker limits' },
      { id: 'orders.assign', label: 'Change the picker', hint: 'Give a slip to another person' },
      { id: 'orders.pick', label: 'Pick orders', hint: 'Use pick lists' },
      { id: 'orders.pack', label: 'Pack and check slips', hint: 'Mark packed, compare packing slips' },
      { id: 'bills.send', label: 'Send bills', hint: 'WhatsApp and email bills to parties' },
      { id: 'logic.sync', label: 'Run Logic sync', hint: '"Sync now" button' },
      { id: 'ai.use', label: 'Use the AI assistant', hint: 'Ask where stock is' },
    ],
  },
  {
    id: 'sales',
    name: 'Sales management',
    icon: 'trending-up-outline',
    live: false,
    permissions: [
      { id: 'sales.view', label: 'See sales reports', hint: 'Party-wise sales, targets, outstanding' },
      { id: 'sales.manage', label: 'Manage sales team', hint: 'Set targets, assign parties and visits' },
    ],
  },
  {
    id: 'hr',
    name: 'HR management',
    icon: 'people-outline',
    live: false,
    permissions: [
      { id: 'hr.view', label: 'See staff and attendance', hint: 'Staff list, attendance, leave' },
      { id: 'hr.manage', label: 'Manage HR', hint: 'Mark attendance, approve leave, salary sheets' },
    ],
  },
  {
    id: 'admin',
    name: 'Admin',
    icon: 'shield-checkmark-outline',
    live: true,
    permissions: [{ id: 'admin.users', label: 'Manage users and roles', hint: 'Add people, set roles and godowns' }],
  },
];

export const ALL_PERMISSIONS: Permission[] = MODULES.flatMap((m) => m.permissions.map((p) => p.id));

export type Role = { id: string; name: string; permissions: Permission[]; system?: boolean };

export type AppUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  /** UI phase only. The real app never stores passwords on the phone. */
  password: string;
  roleId: string;
  godowns: 'all' | string[];
  active: boolean;
};

const dispatch = MODULES.find((m) => m.id === 'dispatch')!.permissions.map((p) => p.id).filter((p) => p !== 'slips.approve120');

// Starting roles. The admin can edit these or add more in Users and roles.
export const seedRoles: Role[] = [
  { id: 'owner', name: 'Owner', permissions: ALL_PERMISSIONS, system: true },
  {
    id: 'manager',
    name: 'Warehouse manager',
    permissions: dispatch,
  },
  { id: 'ops-head', name: 'Operations head', permissions: [...dispatch, 'hr.view', 'hr.manage'] },
  { id: 'slip-maker', name: 'Packing slip maker', permissions: ['stock.view', 'orders.view', 'orders.assign', 'slips.make', 'reports.view'] },
  { id: 'putaway', name: 'Putaway staff', permissions: ['stock.view', 'stock.putaway', 'stock.transfer'] },
  { id: 'picker', name: 'Picker', permissions: ['stock.view', 'orders.view', 'orders.pick'] },
  { id: 'packer', name: 'Packer', permissions: ['orders.view', 'orders.pack', 'bills.send'] },
  { id: 'hr-manager', name: 'HR manager', permissions: ['hr.view', 'hr.manage'] },
  { id: 'sales-manager', name: 'Sales manager', permissions: ['sales.view', 'sales.manage', 'stock.view', 'orders.view'] },
];

// Demo staff for the UI phase. All demo staff use the same password as the admin login.
export const seedUsers: AppUser[] = [
  { id: 'u-admin', name: 'Aeromen Admin', email: 'aeromenclothingllp@gmail.com', password: 'aeromen1234', roleId: 'owner', godowns: 'all', active: true },
  { id: 'u-manager', name: 'Vikram Joshi', email: 'manager@aeromen.in', password: 'aeromen1234', roleId: 'manager', godowns: 'all', active: true },
  { id: 'u-neha', name: 'Neha Rao', email: 'neha@aeromen.in', password: 'aeromen1234', roleId: 'slip-maker', godowns: 'all', active: true },
  { id: 'u-karan', name: 'Karan Singh', email: 'karan@aeromen.in', password: 'aeromen1234', roleId: 'picker', godowns: ['MAIN'], active: true },
  { id: 'u-salim', name: 'Salim Khan', email: 'salim@aeromen.in', password: 'aeromen1234', roleId: 'picker', godowns: ['MAIN', 'JD'], active: true },
  { id: 'u-suresh', name: 'Suresh Patil', email: 'suresh@aeromen.in', phone: '98200 11223', password: 'aeromen1234', roleId: 'manager', godowns: 'all', active: true },
  { id: 'u-deepak', name: 'Deepak Yadav', email: 'deepak@aeromen.in', phone: '98200 44556', password: 'aeromen1234', roleId: 'putaway', godowns: ['MAIN', 'JD'], active: true },
  { id: 'u-ravi', name: 'Ravi Kumar', email: 'ravi@aeromen.in', phone: '98200 77889', password: 'aeromen1234', roleId: 'picker', godowns: ['MAIN'], active: true },
  { id: 'u-priya', name: 'Priya Desai', email: 'priya@aeromen.in', password: 'aeromen1234', roleId: 'hr-manager', godowns: 'all', active: true },
  { id: 'u-imran', name: 'Imran Shaikh', email: 'imran@aeromen.in', password: 'aeromen1234', roleId: 'packer', godowns: ['JD'], active: false },
];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
