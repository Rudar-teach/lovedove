import { createClient } from '@supabase/supabase-js';
import { sendProposalEmail } from '@/lib/email';
import { authenticateRequest } from '@/lib/supabase/request';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || !('proposalId' in body) ||
        typeof body.proposalId !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.proposalId)) {
      return Response.json({ error: 'A proposal ID is required' }, { status: 400 });
    }

    const { data: proposal } = await auth.client.from('proposals')
      .select('id, sender_id, receiver_id, title, message, category, response, responded_at')
      .eq('id', body.proposalId)
      .eq('receiver_id', auth.user.id)
      .maybeSingle();

    if (!proposal?.responded_at || !['yes', 'no', 'maybe'].includes(proposal.response)) {
      return Response.json({ error: 'Proposal response not found' }, { status: 404 });
    }

    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) return Response.json({ error: 'Email delivery is unavailable' }, { status: 503 });

    const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [{ data: recipient }, { data: recipientProfile }, { data: responderProfile }] = await Promise.all([
      service.auth.admin.getUserById(proposal.sender_id),
      auth.client.from('profiles').select('full_name, username').eq('id', proposal.sender_id).maybeSingle(),
      auth.client.from('profiles').select('full_name, username').eq('id', proposal.receiver_id).maybeSingle(),
    ]);
    if (!recipient?.user?.email) return Response.json({ error: 'Recipient unavailable' }, { status: 404 });

    const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const result = await sendProposalEmail(recipient.user.email, {
      proposalId: proposal.id,
      senderName: responderProfile?.full_name || responderProfile?.username || 'A friend',
      receiverName: recipientProfile?.full_name || recipientProfile?.username || 'Friend',
      title: proposal.title,
      message: proposal.message,
      category: proposal.category,
      categoryEmoji: '💕',
      responseUrl: new URL('/proposals', site).href,
      isResponse: true,
      response: proposal.response,
    });
    return Response.json({ success: result.success, dev: result.dev || false }, { status: result.success ? 200 : 502 });
  } catch {
    return Response.json({ error: 'Could not send email' }, { status: 500 });
  }
}
