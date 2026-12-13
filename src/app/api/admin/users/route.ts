import { adminJson, getAdministratorSession } from '@/lib/adminSession';

export async function GET(request: Request) {
  const session = await getAdministratorSession();
  if (!session) return adminJson({ error: 'Not found' }, 404);

  const params = new URL(request.url).searchParams;
  const limit = Math.max(1, Math.min(100, Number.parseInt(params.get('limit') ?? '', 10) || 50));
  const offset = Math.max(0, Math.min(100_000, Number.parseInt(params.get('offset') ?? '', 10) || 0));
  const search = (params.get('search') ?? '').slice(0, 80).trim();
  const { data, error } = await session.client.rpc('get_lovedove_admin_users', {
    page_limit: limit, page_offset: offset, search_query: search,
  });

  if (error?.code === '42501') return adminJson({ error: 'Not found' }, 404);
  if (error) return adminJson({ error: 'Could not load users' }, 500);

  return adminJson({ ...data, limit, offset });
}
