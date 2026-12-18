import { supabase } from './supabase';

export async function trackLogin(userId: string, email: string) {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'server';
  const { error } = await supabase
    .from('login_tracking')
    .insert({ user_id: userId, email, user_agent: userAgent });

  if (error) console.error('Login tracking error:', error);
  return error;
}
