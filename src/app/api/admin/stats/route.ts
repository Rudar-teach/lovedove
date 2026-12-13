import { adminJson, getAdministratorSession } from '@/lib/adminSession';

export async function GET() {
  const session = await getAdministratorSession();
  if (!session) return adminJson({ error: 'Not found' }, 404);

  const { data, error } = await session.client.rpc('get_lovedove_admin_stats');
  if (error?.code === '42501') return adminJson({ error: 'Not found' }, 404);
  if (error) return adminJson({ error: 'Could not load dashboard data' }, 500);

  return adminJson(data);
}
