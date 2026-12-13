import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { warehouses, type Warehouse } from '@/data/mock';
import { seedRoles, seedUsers, type AppUser, type Permission, type Role } from '@/lib/access';

// UI phase: users and roles live in memory. Later the API stores them in Postgres, checks the password
// (hashed), and returns a signed token holding the user's role and godowns.

export type SignInResult = 'ok' | 'wrong' | 'inactive';

type Auth = {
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

  const user = users.find((u) => u.id === userId) ?? null;

  const value = useMemo(
    () => ({ user, users, roles, signIn, signOut, saveUser, deleteUser, saveRole, deleteRole }),
    [user, users, roles, signIn, signOut, saveUser, deleteUser, saveRole, deleteRole],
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

export const godownLabel = (u: AppUser) =>
  u.godowns === 'all' ? 'All godowns' : u.godowns.map((id) => warehouses.find((w) => w.id === id)?.short ?? id).join(', ') || 'No godown';
