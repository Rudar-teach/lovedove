import { createClient, type User } from '@supabase/supabase-js';

export function createAuthClient(token?: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    },
  );
}

export function requestAccessToken(request: Request): string | undefined {
  return /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
}

export async function authenticateRequest(request: Request): Promise<{
  client: ReturnType<typeof createAuthClient>;
  user: User;
} | null> {
  const token = requestAccessToken(request);
  if (!token) return null;

  const client = createAuthClient(token);
  const { data: { user }, error } = await client.auth.getUser(token);
  return user && !error ? { client, user } : null;
}
