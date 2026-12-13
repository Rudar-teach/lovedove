'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';
import { useAuthStore } from '@/stores/useAuthStore';
import { startPresence, stopPresence } from '@/lib/presence';

interface AuthContextType {
  user: Profile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const setZustandUser = useAuthStore((s) => s.setUser);
  const setZustandLoading = useAuthStore((s) => s.setLoading);

  useEffect(() => {
    let current = true;
    let generation = 0;
    let pending: ReturnType<typeof setTimeout> | undefined;

    const syncSession = async (account: User | null) => {
      const request = ++generation;
      if (!account) {
        stopPresence();
        setUserState(null);
        setZustandUser(null);
        setIsLoading(false);
        setZustandLoading(false);
        return;
      }

      const { data, error } = await supabase.rpc('get_my_lovedove_profile');
      const result = error
        ? (await supabase.from('profiles').select('id, full_name, username, avatar_url, bio, created_at')
            .eq('id', account.id).maybeSingle()).data
        : data;
      if (!current || request !== generation) return;

      const profile: Profile = {
        full_name: 'User',
        username: '',
        avatar_url: null,
        cover_image_url: null,
        partner_id: null,
        bio: null,
        date_of_birth: null,
        anniversary_date: null,
        theme_color: 'pink',
        created_at: account.created_at,
        updated_at: account.updated_at ?? account.created_at,
        ...result,
        id: account.id,
        email: account.email ?? '',
      };

      setUserState(profile);
      setZustandUser(profile);
      setIsLoading(false);
      setZustandLoading(false);
      startPresence(profile.id);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!current || event === 'TOKEN_REFRESHED') return;
      generation++;
      clearTimeout(pending);
      // Run database calls outside the auth callback so the SDK can release its lock.
      pending = setTimeout(() => void syncSession(session?.user ?? null), 0);
    });

    return () => {
      current = false;
      clearTimeout(pending);
      subscription.unsubscribe();
      stopPresence();
    };
  }, [setZustandUser, setZustandLoading]);

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
