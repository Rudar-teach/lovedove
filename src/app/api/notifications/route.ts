import { authenticateRequest } from '@/lib/supabase/request';
import { type Notification } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { client: supabase, user } = auth;

    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unread') === 'true';

    let query = supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (unreadOnly) {
      query = query.eq('read', false);
    }

    // Bound the payload: callers only ever render recent notifications,
    // and an unbounded history grows with every account's age.
    const { data, error } = await query.limit(100);

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json((data ?? []) as Notification[], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
