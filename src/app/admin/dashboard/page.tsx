import { notFound } from 'next/navigation';
import { getAdministrator } from '@/lib/adminSession';
import AdminDashboard from './AdminDashboard';

export default async function AdminDashboardPage() {
  if (!(await getAdministrator())) notFound();
  return <AdminDashboard />;
}
