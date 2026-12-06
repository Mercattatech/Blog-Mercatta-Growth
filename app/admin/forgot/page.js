import { getCurrentTenant } from '@/lib/currentTenant.js';
import { ForgotForm } from '@/components/admin/AuthForms.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Esqueci minha senha' };

export default async function ForgotPage() {
  const { tenant } = await getCurrentTenant().catch(() => ({ tenant: null }));
  const brand = {
    name: tenant?.name || '',
    logo_url: tenant?.logo_url || null,
    primary_color: tenant?.primary_color || '#2563eb',
  };
  return <ForgotForm brand={brand} />;
}
