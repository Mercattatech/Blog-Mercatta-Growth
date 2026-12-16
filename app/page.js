import { HomePage } from '@/components/HomePage';
import { MercattaHubLanding } from '@/components/MercattaHubLanding';
import { SuspendedBlogScreen } from '@/components/SuspendedBlogScreen';
import { getCurrentTenant, getRequestBaseUrl, tenantFaviconHref } from '@/lib/currentTenant';
import { listTenants } from '@/lib/tenant';
import { getUser } from '@/lib/auth';

export const revalidate = 0;

export async function generateMetadata() {
  const { isHub, tenant } = await getCurrentTenant();
  const base = await getRequestBaseUrl(tenant);
  if (isHub) {
    const title = 'Grupo Mercatta — Blogs Inteligentes para Empresas (SaaS Multi-Tenant)';
    const description = 'Tenha um blog corporativo de alta performance no seu próprio domínio com artigos gerados por Inteligência Artificial (Google Gemini) e SEO otimizado.';
    const hubIcon = tenantFaviconHref(tenant);
    return {
      title,
      description,
      icons: { icon: hubIcon, shortcut: hubIcon, apple: hubIcon },
      alternates: { canonical: `${base}/`, types: { 'application/rss+xml': `${base}/feed.xml` } },
      openGraph: { type: 'website', title, description, url: `${base}/`, locale: 'pt_BR', siteName: 'Grupo Mercatta' },
    };
  }
  const favicon = tenantFaviconHref(tenant);
  const title = `${tenant?.site_title || tenant?.name || 'Blog'} — ${tenant?.site_tagline || 'Artigos e Dicas'}`;
  const description = tenant?.site_description || 'Artigos, novidades e informações exclusivas.';
  return {
    title: { absolute: title },
    description,
    icons: {
      icon: favicon,
      shortcut: favicon,
      apple: favicon,
    },
    alternates: { canonical: `${base}/`, types: { 'application/rss+xml': `${base}/feed.xml` } },
    openGraph: {
      type: 'website',
      title,
      description,
      url: `${base}/`,
      locale: 'pt_BR',
      siteName: tenant?.site_title || tenant?.name || 'Blog',
    },
  };
}

export default async function Page() {
  const { isHub, tenant } = await getCurrentTenant();

  if (isHub) {
    const tenants = await listTenants().catch(() => []);
    const user = await getUser().catch(() => null);
    return <MercattaHubLanding tenants={tenants} user={user} />;
  }

  // Verifica se o blog está desativado/pausado pelo administrador
  if (tenant?.status && tenant.status !== 'active') {
    const user = await getUser().catch(() => null);
    const isStaff = !!(user && (user.role === 'admin' || user.role === 'superadmin'));
    if (!isStaff) {
      return <SuspendedBlogScreen tenant={tenant} isStaff={isStaff} />;
    }
  }

  return <HomePage page={1} tenant={tenant} />;
}
