import { getCategories, listVisible } from '@/lib/posts';
import { stripHtml, trunc } from '@/lib/content';
import { getCurrentTenant, getRequestBaseUrl } from '@/lib/currentTenant';
import { getTenantWebsite } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

// llms.txt: guia em texto simples para assistentes de IA entenderem e citarem o blog.
export async function GET() {
  const { tenant } = await getCurrentTenant();
  const base = await getRequestBaseUrl(tenant);
  const [cats, posts] = await Promise.all([
    getCategories(tenant?.id).catch(() => []),
    listVisible({ limit: 60, tenantId: tenant?.id }).catch(() => []),
  ]);

  const title = tenant?.site_title || tenant?.name || 'Blog';
  const tagline = tenant?.site_tagline ? ` — ${tenant.site_tagline}` : '';
  const website = getTenantWebsite(tenant);
  const desc = tenant?.site_description || `Artigos e conteúdos oficiais de ${tenant?.name || title}.`;

  const body = `# ${title}${tagline}

> Blog oficial de ${tenant?.name || title}${website ? ` (${website})` : ''}. ${desc}

## Categorias
${cats.map((c) => `- [${c.name}](${base}/categoria/${c.slug}/): ${c.count} artigos`).join('\n')}

## Artigos recentes
${posts.map((p) => `- [${p.title}](${base}/${p.slug}/): ${trunc(stripHtml(p.excerpt), 140)}`).join('\n')}

## Informações
- Sitemap: ${base}/sitemap.xml
- Feed RSS: ${base}/feed.xml
- Idioma: pt-BR
`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      Vary: 'Host',
    },
  });
}
