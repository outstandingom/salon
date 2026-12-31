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

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      await loadUserRecord(newSession);
      setLoading(false);

      // Trigger one welcome push alert per fresh login session
      if (event === 'SIGNED_IN' && newSession?.access_token && typeof window !== 'undefined') {
        const key = `gloomi_welcome_sent_${newSession.user.id}`;
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          const bridge = (window as unknown as {
            SevaAndroid?: { showLocalNotification?: (t: string, b: string, r?: string) => void; getFcmToken?: () => string };
          }).SevaAndroid;
          const fcmToken = bridge?.getFcmToken?.();
          if (fcmToken) {
            await fetch('/api/notifications/register', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${newSession.access_token}`,
              },
              body: JSON.stringify({
                token: fcmToken,
                platform: 'android',
                device_label: 'Gloomi Android',
              }),
            }).catch(() => {});
          }
          fetch('/api/notifications/welcome', {
            method: 'POST',
            headers: { Authorization: `Bearer ${newSession.access_token}` },
          }).catch(() => {});
        }
      }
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

  // Register Android FCM push token automatically when running inside Gloomi native app
  React.useEffect(() => {
    if (!session?.access_token || typeof window === 'undefined') return;
    const bridge = (window as unknown as {
      SevaAndroid?: { getFcmToken?: () => string; isNativeApp?: () => boolean };
    }).SevaAndroid;

    const registerToken = async (fcmToken: string) => {
      if (!fcmToken || fcmToken.length < 20) return;
      try {
        await fetch('/api/notifications/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            token: fcmToken,
            platform: 'android',
            device_label: 'Gloomi Android',
          }),
        });
      } catch {
        // Non-blocking background sync
      }
    };

    const existing = bridge?.getFcmToken?.();
    if (existing) registerToken(existing);

    const onTokenEvent = (event: Event) => {
      const custom = event as CustomEvent<{ token?: string }>;
      if (custom.detail?.token) registerToken(custom.detail.token);
    };
    window.addEventListener('seva:fcm-token', onTokenEvent);
    return () => window.removeEventListener('seva:fcm-token', onTokenEvent);
  }, [session?.access_token]);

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
