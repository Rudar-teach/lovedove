import { authenticateRequest } from '@/lib/supabase/request';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { client: supabase, user } = auth;

    const body = (await request.json()) as {
      notification_ids?: string[];
    };

    if (!body.notification_ids || !Array.isArray(body.notification_ids)) {
      return Response.json(
        { error: 'notification_ids array is required' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .in('id', body.notification_ids)
      .eq('user_id', user.id);

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json({ success: true }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
