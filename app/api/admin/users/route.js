import { query, queryOne } from '@/lib/db.js';
import { sendInvite } from '@/lib/invite.js';
import { mailConfigured } from '@/lib/mail.js';
import { hashPassword, validatePassword } from '@/lib/auth.js';
import { body, isEmail, json, route } from '@/lib/api.js';

const isGlobalSuper = (u) => !u.is_impersonating && (
  u.role === 'superadmin' || (u.role === 'admin' && (u.email === 'admin@grupomercatta.com.br' || u.tenant_id === 1))
);

export const GET = route(async ({ user }) => {
  const superGlobal = isGlobalSuper(user);
  const selectCols = `u.id, u.tenant_id, t.name AS tenant_name, t.slug AS tenant_slug,
    u.name, u.email, u.role, u.active, u.last_login, u.created_at, u.password_hash IS NOT NULL AS has_password,
    (SELECT count(*)::int FROM posts p WHERE p.author_id = u.id) AS posts`;

  let users;
  if (superGlobal) {
    users = await query(`SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id ORDER BY u.id`);
  } else if (user.tenant_id) {
    users = await query(
      `SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.tenant_id = $1 AND u.role <> 'superadmin' ORDER BY u.id`,
      [user.tenant_id]
    );
  } else {
    users = await query(
      `SELECT ${selectCols} FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1 ORDER BY u.id`,
      [user.id]
    );
  }

  const tenants = superGlobal ? await query('SELECT id, name, slug FROM tenants ORDER BY name ASC') : [];
  return json({ users, tenants, smtp: mailConfigured() });
}, { admin: true });

/** Cria um usuário manualmente com senha OU gera um convite caso a senha não seja fornecida. */
export const POST = route(async ({ req, user }) => {
  const { name, email, password, role, tenant_id } = await body(req);
  if (!String(name || '').trim()) return json({ error: 'Informe o nome.' }, 400);
  if (!isEmail(email)) return json({ error: 'E-mail inválido.' }, 400);
  if (await queryOne('SELECT 1 AS x FROM users WHERE lower(email) = lower($1)', [email.trim()])) {
    return json({ error: 'Já existe um usuário com este e-mail.' }, 409);
  }

  const superGlobal = isGlobalSuper(user);
  let targetTenantId;
  if (superGlobal) {
    targetTenantId = tenant_id ? Number(tenant_id) : (user.tenant_id || 1);
    const exists = await queryOne('SELECT id FROM tenants WHERE id = $1', [targetTenantId]);
    if (!exists) return json({ error: 'Empresa inválida.' }, 400);
  } else {
    targetTenantId = user.tenant_id;
    if (!targetTenantId) return json({ error: 'Empresa não identificada para este usuário.' }, 400);
  }

  let hash = null;
  if (password && typeof password === 'string' && password.trim()) {
    const err = validatePassword(password);
    if (err) return json({ error: err }, 400);
    hash = await hashPassword(password);
  }

  const newUser = await queryOne(
    'INSERT INTO users (name, email, password_hash, role, tenant_id) VALUES ($1, lower($2), $3, $4, $5) RETURNING id, name, email, role, tenant_id',
    [String(name).trim().slice(0, 80), email.trim(), hash, role === 'admin' ? 'admin' : 'author', targetTenantId]
  );

  let link = undefined;
  if (!hash) {
    link = await sendInvite(req, newUser);
  }

  return json({
    user: newUser,
    created_with_password: Boolean(hash),
    link: mailConfigured() ? undefined : link,
  }, 201);
}, { admin: true });
