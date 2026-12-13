import { notFound, redirect } from 'next/navigation';
import { getAdministrator } from '@/lib/adminSession';

export default async function AdminPage() {
  if (!(await getAdministrator())) notFound();
  redirect('/admin/dashboard');
}
