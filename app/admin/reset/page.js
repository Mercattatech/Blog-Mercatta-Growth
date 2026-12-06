import { getCurrentTenant } from '@/lib/currentTenant.js';
import { ResetForm } from '@/components/admin/AuthForms.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nova senha', referrer: 'no-referrer' };

export default async function ResetPage({ searchParams }) {
  const sp = await searchParams;
  const { tenant } = await getCurrentTenant().catch(() => ({ tenant: null }));
  const brand = {
    name: tenant?.name || '',
    logo_url: tenant?.logo_url || null,
    primary_color: tenant?.primary_color || '#2563eb',
  };
  return <ResetForm token={typeof sp?.token === 'string' ? sp.token : ''} brand={brand} />;
}
