import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { warehouses, type Warehouse } from '@/data/mock';
import { ALL_PERMISSIONS, seedRoles, seedUsers, type AppUser, type Permission, type Role } from '@/lib/access';

// UI phase: users, roles and who is signed in are saved on the phone (AsyncStorage), so people stay
// signed in after closing the app. Later this becomes a signed token in expo-secure-store and the
// users and roles come from the server.
const KEY = 'aeromen.auth.v1';

/** Raise when seedUsers or built-in role permissions change, so phones with saved data get them once. */
const VERSION = 3;
/** Taken away from managers in version 3: the maker makes slips, only the admin approves. */
const NOT_FOR_MANAGERS: string[] = ['slips.approve', 'slips.approve120', 'slips.make'];

/** Keep roles saved by an older app version up to date: add new built-in roles, give Owner every permission. */
function upgradeRoles(saved: Role[], from: number): Role[] {
  const list = saved.map((r) => {
    if (r.system) return { ...r, permissions: ALL_PERMISSIONS };
    const seed = from < VERSION && seedRoles.find((x) => x.id === r.id);
    if (!seed) return r;
    const kept = r.id === 'manager' || r.id === 'ops-head' ? r.permissions.filter((p) => !NOT_FOR_MANAGERS.includes(p)) : r.permissions;
    return { ...r, permissions: [...new Set([...kept, ...seed.permissions])] };
  });
  for (const seed of seedRoles) if (!list.some((r) => r.id === seed.id)) list.push(seed);
  return list;
}

// With the server, the API stores users and roles in Postgres, checks the password (hashed) and
// returns a signed token holding the user's role and godowns.

export type SignInResult = 'ok' | 'wrong' | 'inactive';

type Auth = {
  /** False until the saved session has been read; show nothing (the splash) until then. */
  ready: boolean;
  user: AppUser | null;
  users: AppUser[];
  roles: Role[];
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => void;
  saveUser: (u: AppUser) => void;
  deleteUser: (id: string) => void;
  saveRole: (r: Role) => void;
  deleteRole: (id: string) => void;
};

const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<AppUser[]>(seedUsers);
  const [roles, setRoles] = useState<Role[]>(seedRoles);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const d = JSON.parse(raw) as { users?: AppUser[]; roles?: Role[]; userId?: string | null; version?: number };
        const from = d.version ?? 1;
        if (Array.isArray(d.users) && d.users.length) {
          const saved = d.users;
          setUsers(from < VERSION ? [...saved, ...seedUsers.filter((x) => !saved.some((u) => u.id === x.id))] : saved);
        }
        if (Array.isArray(d.roles) && d.roles.length) setRoles(upgradeRoles(d.roles, from));
        if (d.userId) setUserId(d.userId);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify({ users, roles, userId, version: VERSION })).catch(() => {});
  }, [ready, users, roles, userId]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      await new Promise((r) => setTimeout(r, 700)); // feels like a real request
      const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!u || u.password !== password) return 'wrong';
      if (!u.active) return 'inactive';
      setUserId(u.id);
      return 'ok';
    },
    [users],
  );

  const signOut = useCallback(() => setUserId(null), []);

  const saveUser = useCallback((u: AppUser) => {
    setUsers((list) => (list.some((x) => x.id === u.id) ? list.map((x) => (x.id === u.id ? u : x)) : [...list, u]));
  }, []);
  const deleteUser = useCallback((id: string) => setUsers((list) => list.filter((x) => x.id !== id)), []);

  const saveRole = useCallback((r: Role) => {
    setRoles((list) => (list.some((x) => x.id === r.id) ? list.map((x) => (x.id === r.id ? r : x)) : [...list, r]));
  }, []);
  const deleteRole = useCallback((id: string) => setRoles((list) => list.filter((x) => x.id !== id || x.system)), []);

  // A person the admin switched off or removed is signed out straight away.
  const user = users.find((u) => u.id === userId && u.active) ?? null;

  const value = useMemo(
    () => ({ ready, user, users, roles, signIn, signOut, saveUser, deleteUser, saveRole, deleteRole }),
    [ready, user, users, roles, signIn, signOut, saveUser, deleteUser, saveRole, deleteRole],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}

/** What the signed-in user may do, and in which godowns. */
export function useAccess() {
  const { user, roles } = useAuth();
  return useMemo(() => {
    const role = roles.find((r) => r.id === user?.roleId);
    const perms = new Set<Permission>(role?.permissions ?? []);
    const godowns: Warehouse[] = !user ? [] : user.godowns === 'all' ? warehouses : warehouses.filter((w) => (user.godowns as string[]).includes(w.id));
    return {
      role,
      godowns,
      allGodowns: user?.godowns === 'all',
      can: (p: Permission) => perms.has(p),
      canAny: (...ps: Permission[]) => ps.some((p) => perms.has(p)),
    };
  }, [user, roles]);
}

/** Short names of the people who pick: active, may pick, and are not a manager or admin. */
export function usePickers() {
  const { users, roles } = useAuth();
  return useMemo(
    () =>
      users
        .filter((u) => {
          const perms = roles.find((r) => r.id === u.roleId)?.permissions ?? [];
          return u.active && perms.includes('orders.pick') && !perms.includes('parties.manage');
        })
        .map((u) => u.name.split(' ')[0]!),
    [users, roles],
  );
}

export const godownLabel = (u: AppUser) =>
  u.godowns === 'all' ? 'All godowns' : u.godowns.map((id) => warehouses.find((w) => w.id === id)?.short ?? id).join(', ') || 'No godown';
