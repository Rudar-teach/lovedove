import { authenticateRequest, createAuthClient } from '@/lib/supabase/request';
import { type UserBadge } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const getAll = url.searchParams.get('all');

    // If ?all=true, return all available badges without auth
    if (getAll === 'true') {
      const supabase = createAuthClient();
      const { data, error } = await supabase
        .from('badges')
        .select('*')
        .order('name')
        .limit(200);

      if (error) {
        return Response.json({ error: error.message }, { status: 400 });
      }

      return Response.json(data ?? [], { status: 200 });
    }

    // Otherwise, require auth and return the user's badges. Query with the
    // authenticated client so row-level security sees the caller's identity
    // instead of treating the read as anonymous.
    const auth = await authenticateRequest(request);
    if (!auth) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await auth.client
      .from('user_badges')
      .select(
        `
        *,
        badge:badges(*)
      `
      )
      .eq('user_id', auth.user.id)
      .order('earned_at', { ascending: false })
      .limit(200);

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json((data ?? []) as UserBadge[], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
