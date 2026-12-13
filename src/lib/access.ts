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
  | 'orders.view'
  | 'orders.assign'
  | 'orders.pick'
  | 'orders.pack'
  | 'bills.send'
  | 'logic.sync'
  | 'ai.use'
  // Admin
  | 'admin.users';

export type ModuleDef = {
  id: string;
  name: string;
  icon: IconName;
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
      { id: 'stock.view', label: 'See stock and racks', hint: 'Rack map, bins, find items' },
      { id: 'stock.putaway', label: 'Put away stock', hint: 'Scan pieces into a bin' },
      { id: 'stock.transfer', label: 'Move stock between bins', hint: 'Transfers and free-up-space moves' },
      { id: 'stock.mismatch', label: 'See Logic mismatches', hint: 'Items where the app and Logic differ' },
      { id: 'orders.view', label: 'See sales orders', hint: 'Orders tab and order details' },
      { id: 'orders.assign', label: 'Assign pickers', hint: 'Send a pick slip to a picker' },
      { id: 'orders.pick', label: 'Pick orders', hint: 'Use pick lists' },
      { id: 'orders.pack', label: 'Pack and check slips', hint: 'Mark packed, compare packing slips' },
      { id: 'bills.send', label: 'Send bills', hint: 'WhatsApp and email bills to parties' },
      { id: 'logic.sync', label: 'Run Logic sync', hint: '"Sync now" button' },
      { id: 'ai.use', label: 'Use the AI assistant', hint: 'Ask where stock is' },
    ],
  },
  { id: 'sales', name: 'Sales management', icon: 'trending-up-outline', live: false, permissions: [] },
  { id: 'hr', name: 'HR management', icon: 'people-outline', live: false, permissions: [] },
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

export const seedRoles: Role[] = [
  { id: 'owner', name: 'Owner', permissions: ALL_PERMISSIONS, system: true },
  {
    id: 'manager',
    name: 'Warehouse manager',
    permissions: ALL_PERMISSIONS.filter((p) => p !== 'admin.users'),
  },
  { id: 'putaway', name: 'Putaway staff', permissions: ['stock.view', 'stock.putaway', 'stock.transfer'] },
  { id: 'picker', name: 'Picker', permissions: ['stock.view', 'orders.view', 'orders.pick'] },
  { id: 'packer', name: 'Packer', permissions: ['orders.view', 'orders.pack', 'bills.send'] },
];

// Demo staff for the UI phase. All demo staff use the same password as the admin login.
export const seedUsers: AppUser[] = [
  { id: 'u-admin', name: 'Aeromen Admin', email: 'aeromenclothingllp@gmail.com', password: 'aeromen1234', roleId: 'owner', godowns: 'all', active: true },
  { id: 'u-suresh', name: 'Suresh Patil', email: 'suresh@aeromen.in', phone: '98200 11223', password: 'aeromen1234', roleId: 'manager', godowns: 'all', active: true },
  { id: 'u-deepak', name: 'Deepak Yadav', email: 'deepak@aeromen.in', phone: '98200 44556', password: 'aeromen1234', roleId: 'putaway', godowns: ['MAIN', 'JD'], active: true },
  { id: 'u-ravi', name: 'Ravi Kumar', email: 'ravi@aeromen.in', phone: '98200 77889', password: 'aeromen1234', roleId: 'picker', godowns: ['MAIN'], active: true },
  { id: 'u-imran', name: 'Imran Shaikh', email: 'imran@aeromen.in', password: 'aeromen1234', roleId: 'packer', godowns: ['JD'], active: false },
];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
