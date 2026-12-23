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

    // Bound the inbox payload to the newest 100, matching the
    // notifications page; the query already rides idx_notifications_user.
    query = query.limit(100);

    const { data, error } = await query;

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json((data ?? []) as Notification[], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
