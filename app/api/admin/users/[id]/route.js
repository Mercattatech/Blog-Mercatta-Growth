import { query, queryOne } from '@/lib/db.js';
import { sendInvite } from '@/lib/invite.js';
import { mailConfigured } from '@/lib/mail.js';
import { hashPassword, validatePassword } from '@/lib/auth.js';
import { httpError } from '@/lib/posts.js';
import { body, json, route } from '@/lib/api.js';

const isGlobalSuper = (u) => !u.is_impersonating && (
  u.role === 'superadmin' || (u.role === 'admin' && (u.email === 'admin@grupomercatta.com.br' || u.tenant_id === 1))
);

async function otherActiveAdmins(exceptId, tenantId = null) {
  if (tenantId) {
    return (await queryOne(
      "SELECT count(*)::int AS n FROM users WHERE role IN ('admin', 'superadmin') AND active AND id <> $1 AND tenant_id = $2",
      [exceptId, tenantId]
    )).n;
  }
  return (await queryOne(
    "SELECT count(*)::int AS n FROM users WHERE role IN ('admin', 'superadmin') AND active AND id <> $1",
    [exceptId]
  )).n;
}

/** Altera papel/ativo/nome/empresa/senha, ou reenvia o link de senha (action: "invite"). */
export const PATCH = route(async ({ req, user, params }) => {
  const id = Number(params.id);
  const target = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
  if (!target) throw httpError(404, 'Usuário não encontrado.');

  const superGlobal = isGlobalSuper(user);
  if (!superGlobal && (target.role === 'superadmin' || Number(target.tenant_id) !== Number(user.tenant_id))) {
    throw httpError(403, 'Sem permissão para gerenciar usuários de outra empresa.');
  }

  const b = await body(req);

  if (b.action === 'invite') {
    const link = await sendInvite(req, target);
    return json({ ok: true, link: mailConfigured() ? undefined : link });
  }

  // Alteração manual direta de senha pelo administrador
  if (b.password && typeof b.password === 'string' && b.password.trim()) {
    const err = validatePassword(b.password);
    if (err) throw httpError(400, err);
    const hash = await hashPassword(b.password);
    await query(
      'UPDATE users SET password_hash = $2, token_version = token_version + 1, failed_attempts = 0, locked_until = NULL WHERE id = $1',
      [id, hash]
    );
  }

  let tenantId = target.tenant_id;
  if (superGlobal && b.tenant_id !== undefined && b.tenant_id !== null && target.role !== 'superadmin') {
    const nextTenantId = Number(b.tenant_id);
    const exists = await queryOne('SELECT id FROM tenants WHERE id = $1', [nextTenantId]);
    if (!exists) throw httpError(400, 'Empresa inválida.');
    tenantId = nextTenantId;
  }

  const role = target.role === 'superadmin'
    ? 'superadmin'
    : (b.role === 'admin' || b.role === 'author' ? b.role : target.role);
  const active = target.role === 'superadmin'
    ? true
    : (typeof b.active === 'boolean' ? b.active : target.active);
  const name = String(b.name || target.name).trim().slice(0, 80) || target.name;

  if (id === user.id && (role !== 'admin' && role !== 'superadmin' || !active)) {
    throw httpError(400, 'Você não pode remover seu próprio acesso de administrador.');
  }
  if ((target.role === 'admin' || target.role === 'superadmin') && (role !== 'admin' && role !== 'superadmin' || !active) && (await otherActiveAdmins(id, target.tenant_id)) === 0) {
    throw httpError(400, 'Mantenha ao menos um administrador ativo.');
  }

  // desativar ou trocar de papel/empresa encerra as sessões desse usuário
  const bump = !active || role !== target.role || Number(tenantId) !== Number(target.tenant_id);
  const row = await queryOne(
    `UPDATE users SET name = $2, role = $3, active = $4, tenant_id = $5, token_version = token_version + $6
     WHERE id = $1 RETURNING id, name, email, role, active, tenant_id`,
    [id, name, role, active, tenantId, bump ? 1 : 0]
  );
  return json({ user: row, password_updated: Boolean(b.password) });
}, { admin: true });

export const DELETE = route(async ({ user, params }) => {
  const id = Number(params.id);
  if (id === user.id) throw httpError(400, 'Você não pode excluir a si mesmo.');
  const target = await queryOne('SELECT role, active, tenant_id FROM users WHERE id = $1', [id]);
  if (!target) throw httpError(404, 'Usuário não encontrado.');
  if (target.role === 'superadmin') throw httpError(400, 'Não é possível excluir um Super Administrador.');
  const superGlobal = isGlobalSuper(user);
  if (!superGlobal && Number(target.tenant_id) !== Number(user.tenant_id)) {
    throw httpError(403, 'Sem permissão para excluir usuários de outra empresa.');
  }
  if (target.role === 'admin' && target.active && (await otherActiveAdmins(id, target.tenant_id)) === 0) {
    throw httpError(400, 'Mantenha ao menos um administrador ativo.');
  }
  await query('DELETE FROM users WHERE id = $1', [id]); // artigos ficam (author_id → NULL)
  return json({ ok: true });
}, { admin: true });
