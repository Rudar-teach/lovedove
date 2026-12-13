import { authenticateRequest } from '@/lib/supabase/request';
import { type Proposal } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const authUser = await authenticateRequest(request);
    if (!authUser) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await authUser.client
      .from('proposals')
      .select(
        `
        *,
        sender:profiles!proposals_sender_id_fkey(id, full_name, username, avatar_url),
        receiver:profiles!proposals_receiver_id_fkey(id, full_name, username, avatar_url)
      `
      )
      .or(`sender_id.eq.${authUser.user.id},receiver_id.eq.${authUser.user.id}`)
      .order('created_at', { ascending: false });

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json((data ?? []) as Proposal[], { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await authenticateRequest(request);
    if (!authUser) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json()) as {
      title?: string;
      message?: string;
      category?: string;
      receiver_id?: string;
    };

    if (!body.title || !body.message || !body.receiver_id) {
      return Response.json(
        { error: 'Missing required fields: title, message, receiver_id' },
        { status: 400 }
      );
    }

    const { data, error } = await authUser.client
      .from('proposals')
      .insert({
        sender_id: authUser.user.id,
        receiver_id: body.receiver_id,
        title: body.title,
        message: body.message,
        category: body.category ?? 'other',
        response: null,
        email_sent: false,
      } as Partial<Proposal>)
      .select(
        `
        *,
        sender:profiles!proposals_sender_id_fkey(id, full_name, username, avatar_url),
        receiver:profiles!proposals_receiver_id_fkey(id, full_name, username, avatar_url)
      `
      )
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json(data as Proposal, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
