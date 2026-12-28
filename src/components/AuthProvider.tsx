'use client';

import * as React from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { AppUser, Salon } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  authUser: User | null;
  appUser: AppUser | null;
  ownerSalon: Salon | null;
  loading: boolean;
  configured: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [appUser, setAppUser] = React.useState<AppUser | null>(null);
  const [ownerSalon, setOwnerSalon] = React.useState<Salon | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadUserRecord = React.useCallback(async (activeSession: Session | null) => {
    if (!isSupabaseConfigured || !activeSession?.user) {
      setAppUser(null);
      setOwnerSalon(null);
      return;
    }

    const uid = activeSession.user.id;

    // Fetch public.users profile
    let { data: profile, error } = await supabase
      .from('users')
      .select('*')
      .eq('auth_uid', uid)
      .maybeSingle();

    // Fallback: if trigger didn't run (e.g., schema run after user created), upsert profile
    if (!profile && !error) {
      const meta = activeSession.user.user_metadata ?? {};
      const reqType = String(meta.account_type || meta.role || 'customer').toLowerCase();
      const isSalon = ['merchant', 'partner', 'salon', 'salon_owner'].includes(reqType);
      const { data: created } = await supabase
        .from('users')
        .insert({
          auth_uid: uid,
          full_name: meta.full_name || meta.name || activeSession.user.email?.split('@')[0] || 'User',
          email: activeSession.user.email || '',
          phone: meta.phone || null,
          role: isSalon ? 'partner' : 'customer',
          account_type: isSalon ? 'merchant' : 'customer',
        })
        .select('*')
        .maybeSingle();
      profile = created;
    }

    setAppUser((profile as AppUser) ?? null);

    if (profile) {
      const { data: salon } = await supabase
        .from('salons')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setOwnerSalon((salon as Salon) ?? null);
    } else {
      setOwnerSalon(null);
    }
  }, []);

  const refreshProfile = React.useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadUserRecord(data.session);
  }, [loadUserRecord]);

  React.useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        await loadUserRecord(data.session);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      await loadUserRecord(newSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserRecord]);

  const signOut = React.useCallback(async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setAppUser(null);
    setOwnerSalon(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        authUser: session?.user ?? null,
        appUser,
        ownerSalon,
        loading,
        configured: isSupabaseConfigured,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
