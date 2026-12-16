import { query } from '@/lib/db.js';
import { json, route } from '@/lib/api.js';

/** Busca artigos publicados da empresa para escolher como referência de estilo no treinamento. */
export const GET = route(async ({ req, user }) => {
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 80);
  const rows = user.tenant_id
    ? await query(
        `SELECT id, title FROM posts WHERE status = 'published' AND deleted_at IS NULL AND tenant_id = $1 AND ($2 = '' OR title ILIKE '%' || $2 || '%') ORDER BY publish_at DESC LIMIT 12`,
        [user.tenant_id, q]
      )
    : await query(
        `SELECT id, title FROM posts WHERE status = 'published' AND deleted_at IS NULL AND ($1 = '' OR title ILIKE '%' || $1 || '%') ORDER BY publish_at DESC LIMIT 12`,
        [q]
      );
  return json({ posts: rows });
}, { admin: true });
