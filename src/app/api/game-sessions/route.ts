import { authenticateRequest } from '@/lib/supabase/request';

export async function GET(request: Request) {
  try {
    const authUser = await authenticateRequest(request);
    if (!authUser) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await authUser.client
      .from('game_sessions')
      .select('*')
      .or(`player1_id.eq.${authUser.user.id},player2_id.eq.${authUser.user.id}`)
      .order('started_at', { ascending: false })
      .limit(100);

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json(data ?? [], { status: 200 });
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
      game_type?: string;
      player2?: string;
      game_state?: Record<string, any>;
    };

    if (!body.game_type || !body.player2) {
      return Response.json(
        { error: 'game_type and player2 are required' },
        { status: 400 }
      );
    }

    const insertData: Record<string, unknown> = {
      game_type: body.game_type,
      player1_id: authUser.user.id,
      player2_id: body.player2,
      current_turn: authUser.user.id,
      game_state: body.game_state ?? {},
      status: 'active',
      winner_id: null,
      started_at: new Date().toISOString(),
    };

    const { data, error } = await authUser.client
      .from('game_sessions')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json(data, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return Response.json({ error: message }, { status: 500 });
  }
}
