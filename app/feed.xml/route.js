import { listVisible } from '@/lib/posts';
import { stripHtml } from '@/lib/content';
import { getCurrentTenant, getRequestBaseUrl } from '@/lib/currentTenant';

export const dynamic = 'force-dynamic';

const x = (s) => String(s || '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

export async function GET() {
  const { tenant } = await getCurrentTenant();
  const base = await getRequestBaseUrl(tenant);
  const posts = await listVisible({ limit: 30, tenantId: tenant?.id }).catch(() => []);
  const siteTitle = tenant?.site_title || tenant?.name || 'Blog';
  const fullTitle = tenant?.site_tagline ? `${siteTitle} — ${tenant.site_tagline}` : siteTitle;
  const description = tenant?.site_description || `Artigos e novidades oficiais de ${tenant?.name || siteTitle}.`;

  const items = posts
    .map(
      (p) =>
        `<item><title>${x(p.title)}</title><link>${base}/${p.slug}/</link><guid isPermaLink="true">${base}/${p.slug}/</guid><pubDate>${new Date(p.publish_at).toUTCString()}</pubDate>${p.cat ? `<category>${x(p.cat.name)}</category>` : ''}<description>${x(stripHtml(p.excerpt))}</description></item>`
    )
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(fullTitle)}</title><link>${base}/</link><description>${x(description)}</description><language>pt-BR</language>${items}</channel></rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      Vary: 'Host',
    },
  });
}
