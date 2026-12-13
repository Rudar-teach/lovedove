'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const next = new URLSearchParams(window.location.search).get('next') ?? '/add-friends';
      const destination = /^\/(?![\/\\])[^\\]*$/.test(next) ? next : '/add-friends';
      window.location.replace(data.session ? destination : '/auth/login');
    });
    return () => { active = false; };
  }, []);

  return <p className="px-5 py-20 text-center text-gray-700" role="status">Finishing sign-in…</p>;
}
