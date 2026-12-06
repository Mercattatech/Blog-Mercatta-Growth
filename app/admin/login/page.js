import { redirect } from 'next/navigation';
import { optionalUser } from '@/lib/guard.js';
import { getCurrentTenant } from '@/lib/currentTenant.js';
import { LoginForm } from '@/components/admin/AuthForms.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Entrar' };

export default async function LoginPage() {
  if (await optionalUser()) redirect('/admin/');
  const { tenant } = await getCurrentTenant().catch(() => ({ tenant: null }));
  const brand = {
    name: tenant?.name || '',
    logo_url: tenant?.logo_url || null,
    primary_color: tenant?.primary_color || '#2563eb',
  };
  return <LoginForm brand={brand} />;
}
