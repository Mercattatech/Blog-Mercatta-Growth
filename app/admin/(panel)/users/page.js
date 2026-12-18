import { requireUser } from '@/lib/guard.js';
import { query } from '@/lib/db.js';
import { mailConfigured } from '@/lib/mail.js';
import UsersManager from '@/components/admin/UsersManager.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Usuários' };

export default async function UsersPage() {
  const me = await requireUser({ admin: true });
  const isGlobalSuper = !me.is_impersonating && (
    me.role === 'superadmin' || (me.role === 'admin' && (me.email === 'admin@grupomercatta.com.br' || me.tenant_id === 1))
  );

  const selectCols = `u.id, u.tenant_id, t.name AS tenant_name, t.slug AS tenant_slug,
    u.name, u.email, u.role, u.active, u.last_login, u.created_at, u.password_hash IS NOT NULL AS has_password,
    (SELECT count(*)::int FROM posts p WHERE p.author_id = u.id) AS posts`;

  let users;
  if (isGlobalSuper) {
    users = await query(`SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id ORDER BY u.id`);
  } else if (me.tenant_id) {
    users = await query(
      `SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.tenant_id = $1 AND u.role <> 'superadmin' ORDER BY u.id`,
      [me.tenant_id]
    );
  } else {
    users = await query(
      `SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1 ORDER BY u.id`,
      [me.id]
    );
  }

  const tenants = isGlobalSuper ? await query('SELECT id, name, slug FROM tenants ORDER BY name ASC') : [];

  return (
    <UsersManager
      initial={JSON.parse(JSON.stringify(users))}
      me={me.id}
      smtp={mailConfigured()}
      isGlobalSuper={isGlobalSuper}
      tenants={JSON.parse(JSON.stringify(tenants))}
      currentTenantId={me.tenant_id || null}
      currentTenantName={me.tenant?.name || ''}
    />
  );
}
