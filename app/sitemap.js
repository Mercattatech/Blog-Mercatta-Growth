import { query } from '@/lib/db';
import { getCategories, VISIBLE } from '@/lib/posts';
import { getCurrentTenant, getRequestBaseUrl } from '@/lib/currentTenant';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const { isHub, tenant } = await getCurrentTenant();
  const base = await getRequestBaseUrl(tenant);

  if (isHub) {
    return [{ url: `${base}/`, changeFrequency: 'weekly', priority: 1 }];
  }

  try {
    const posts = tenant?.id
      ? await query(
          `SELECT p.slug, p.updated_at, p.publish_at FROM posts p WHERE ${VISIBLE} AND p.tenant_id = $1 ORDER BY p.publish_at DESC`,
          [tenant.id]
        )
      : await query(`SELECT p.slug, p.updated_at, p.publish_at FROM posts p WHERE ${VISIBLE} ORDER BY p.publish_at DESC`);
    const cats = await getCategories(tenant?.id);
    return [
      { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
      ...cats.map((c) => ({ url: `${base}/categoria/${c.slug}/`, changeFrequency: 'weekly', priority: 0.7 })),
      ...posts.map((p) => ({
        url: `${base}/${p.slug}/`,
        lastModified: p.updated_at || p.publish_at,
        changeFrequency: 'monthly',
        priority: 0.8,
      })),
    ];
  } catch {
    return [{ url: `${base}/` }];
  }
}
