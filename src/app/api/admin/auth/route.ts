import { cookies } from 'next/headers';
import { ADMIN_COOKIE, adminJson, getAdministrator, isAdministrator } from '@/lib/adminSession';
import { createAuthClient } from '@/lib/supabase/request';

export async function GET() {
  const user = await getAdministrator();
  return user ? adminJson({ success: true }) : adminJson({ error: 'Not found' }, 404);
}

export async function POST(request: Request) {
  let credentials: unknown;
  try {
    credentials = await request.json();
  } catch {
    return adminJson({ error: 'Invalid credentials' }, 400);
  }

  if (!credentials || typeof credentials !== 'object' ||
      !('email' in credentials) || typeof credentials.email !== 'string' ||
      !('password' in credentials) || typeof credentials.password !== 'string' ||
      !credentials.email.trim() || !credentials.password) {
    return adminJson({ error: 'Invalid credentials' }, 400);
  }

  try {
    const { data, error } = await createAuthClient().auth.signInWithPassword({
      email: credentials.email.trim(),
      password: credentials.password,
    });

    if (error || !data.user || !data.session || !isAdministrator(data.user)) {
      return adminJson({ error: 'Invalid credentials' }, 401);
    }

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE, data.session.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: data.session.expires_in,
    });

    return adminJson({ success: true });
  } catch {
    return adminJson({ error: 'Sign-in is temporarily unavailable' }, 503);
  }
}

export async function DELETE() {
  (await cookies()).delete(ADMIN_COOKIE);
  return adminJson({ success: true });
}
