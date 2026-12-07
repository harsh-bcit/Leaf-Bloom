import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, setRememberPreference } from '../lib/supabase';

const AuthContext = createContext({
  user: null,
  accessToken: null,
  role: null,
  roleLoading: true,
  roleError: null,
  loading: true,
  configured: false,
  signIn: async () => { },
  signUp: async () => { },
  resetPassword: async () => { },
  signOut: async () => { },
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [roleState, setRoleState] = useState({
    userId: null,
    role: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let useInitialSession = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!useInitialSession) return;
      setUser(data?.session?.user ?? null);
      setAccessToken(data?.session?.access_token ?? null);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      useInitialSession = false;
      setUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? null);
      setLoading(false);
    });
    return () => {
      useInitialSession = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId || !supabase) {
      setRoleState({ userId: null, role: null, loading: false, error: null });
      return;
    }

    let active = true;
    setRoleState({ userId, role: null, loading: true, error: null });
    async function fetchRole() {
      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .single();
        if (error) throw error;
        if (active) setRoleState({ userId, role: data.role, loading: false, error: null });
      } catch (error) {
        if (active) {
          console.error('Role fetch failed:', error.message);
          setRoleState({ userId, role: null, loading: false, error: error.message });
        }
      }
    }
    fetchRole();
    return () => { active = false; };
  }, [userId]);

  const role = user && roleState.userId === userId ? roleState.role : null;
  const roleLoading = loading || Boolean(user && (roleState.userId !== userId || roleState.loading));
  const roleError = roleState.userId === userId ? roleState.error : null;

  const signIn = async (email, password, rememberMe = true) => {
    if (!supabase) throw new Error('Supabase keys missing in .env');
    setRememberPreference(rememberMe);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Supabase keys missing in .env');
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  };

  const signUp = async (email, password, fullName) => {
    if (!supabase) {
      throw new Error('Supabase keys missing in .env');
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName,
          role: 'consumer',
        },
      },
    });

    if (error) throw error;

    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{
      user, accessToken, role, roleLoading, roleError, loading,
      configured: isSupabaseConfigured,
      signIn, signUp, resetPassword, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
