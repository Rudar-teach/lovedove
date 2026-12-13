import type { User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAuthClient } from '@/lib/supabase/request';

export const ADMIN_COOKIE = 'admin_token';

export function isAdministrator(user: User): boolean {
  return user.app_metadata.lovedove_admin === true;
}

export async function getAdministratorSession() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const client = createAuthClient(token);
    const { data: { user }, error } = await client.auth.getUser(token);
    return !error && user && isAdministrator(user) ? { client, user } : null;
  } catch {
    return null;
  }
}

export async function getAdministrator() {
  return (await getAdministratorSession())?.user ?? null;
}

export function adminJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
