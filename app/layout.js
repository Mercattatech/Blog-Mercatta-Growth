import './globals.css';
import { getCurrentTenant, getRequestBaseUrl, tenantFaviconHref } from '@/lib/currentTenant';

export async function generateMetadata() {
  const base = await getRequestBaseUrl(null, { allowStaticFallback: true });
  let isHub = false;
  let tenant = null;
  try {
    const res = await getCurrentTenant();
    isHub = Boolean(res?.isHub);
    tenant = res?.tenant || null;
  } catch {
    // Fallback seguro durante prerender estático (ex: /_not-found no build)
  }

  if (isHub) {
    const hubIcon = tenantFaviconHref(tenant);
    return {
      metadataBase: new URL(base),
      title: {
        default: 'Grupo Mercatta — Blogs Inteligentes para Empresas',
        template: '%s | Grupo Mercatta',
      },
      description: 'Plataforma multi-tenant de blogs corporativos de alta performance com SEO otimizado e Inteligência Artificial.',
      icons: { icon: [{ url: hubIcon, type: 'image/png', sizes: '64x64' }], shortcut: hubIcon, apple: hubIcon },
      alternates: { types: { 'application/rss+xml': `${base}/feed.xml` } },
    };
  }

  const name = tenant?.site_title || tenant?.name || 'Blog';
  const tagline = tenant?.site_tagline || 'Artigos e Dicas';
  const icon = tenantFaviconHref(tenant);

  return {
    metadataBase: new URL(base),
    title: { default: `${name} — ${tagline}`, template: `%s | ${name}` },
    description: tenant?.site_description || 'Artigos, novidades e conteúdos exclusivos.',
    icons: { icon: [{ url: icon, type: 'image/png', sizes: '64x64' }], shortcut: icon, apple: icon },
    alternates: { types: { 'application/rss+xml': `${base}/feed.xml` } },
  };
}

export const viewport = { themeColor: '#0a1a44' };

const themeScript = `document.documentElement.classList.add('js');try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
