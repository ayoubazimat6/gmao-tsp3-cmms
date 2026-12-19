import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { clearOfflineCache } from '@/lib/offline';

interface StaffLink { id: string; full_name: string; team_id: string | null; shift_group: string }
interface AuthState {
  session: Session | null;
  loading: boolean;
  permissions: Set<string>;
  roles: string[];
  staff: StaffLink | null;
  displayName: string;
  can: (perm: string) => boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [roles, setRoles] = useState<string[]>([]);
  const [staff, setStaff] = useState<StaffLink | null>(null);
  const [displayName, setDisplayName] = useState('');

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setPermissions(new Set()); setRoles([]); setStaff(null); setDisplayName(''); return; }
    const [p, r, st, pr] = await Promise.all([
      supabase.rpc('my_permissions'),
      supabase.rpc('my_roles'),
      supabase.from('staff').select('id, full_name, team_id, shift_group').eq('profile_id', s.user.id).is('archived_at', null).maybeSingle(),
      supabase.from('profiles').select('full_name, is_active').eq('id', s.user.id).maybeSingle(),
    ]);
    setPermissions(new Set((p.data as string[] | null) ?? []));
    setRoles((r.data as string[] | null) ?? []);
    setStaff(st.data ?? null);
    setDisplayName(pr.data?.full_name || st.data?.full_name || s.user.email || '');
    void supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', s.user.id);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      void loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const value = useMemo<AuthState>(() => ({
    session, loading, permissions, roles, staff, displayName,
    can: (perm: string) => permissions.has(perm),
    signOut: async () => {
      await supabase.auth.signOut();
      await clearOfflineCache(); // appareils partagés : purge du cache local à la déconnexion
    },
    refresh: () => loadProfile(session),
  }), [session, loading, permissions, roles, staff, displayName, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth hors AuthProvider');
  return v;
}
