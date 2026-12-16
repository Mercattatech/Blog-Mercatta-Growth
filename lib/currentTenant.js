import crypto from 'node:crypto';
import { headers, cookies } from 'next/headers';
import { resolveTenantFromHost, getMercattaHubTenant, getTenantBySlug, MERCATTA_DOMAIN } from './tenant.js';
import { siteUrl } from './content.js';

/**
 * Gera a URL dinâmica de favicon específica da empresa (com hash de versão para invalidar cache ao trocar).
 */
export function tenantFaviconHref(tenant = null) {
  const slug = tenant?.slug || 'default';
  const hash = crypto
    .createHash('sha1')
    .update(`${tenant?.id || 0}:${tenant?.favicon_url || ''}:${tenant?.logo_url || ''}`)
    .digest('hex')
    .slice(0, 8);
  return `/favicon.ico?t=${encodeURIComponent(slug)}&v=${hash}`;
}

function firstHeaderVal(h, name) {
  const v = h?.get(name);
  return v ? v.split(',')[0].trim() : '';
}

/**
 * Resolve a URL base (ex: "https://blog.europcar.com.br") a partir dos headers da requisição atual.
 */
export async function getRequestBaseUrl(tenant = null, { allowStaticFallback = false } = {}) {
  try {
    const h = await headers();
    const rawHost = firstHeaderVal(h, 'x-tenant-host') || firstHeaderVal(h, 'x-forwarded-host') || firstHeaderVal(h, 'host');
    const host = rawHost.toLowerCase();
    if (host) {
      const rawProto = firstHeaderVal(h, 'x-forwarded-proto').toLowerCase();
      const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
      const proto = rawProto || (isLocal ? 'http' : 'https');
      return `${proto}://${host}`;
    }
  } catch (err) {
    if (!allowStaticFallback && (err?.digest === 'DYNAMIC_SERVER_USAGE' || err?.message?.includes('Dynamic server usage'))) {
      throw err;
    }
  }
  const cd = tenant?.custom_domain ? String(tenant.custom_domain).trim().replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  if (cd) return `https://${cd}`;
  return siteUrl();
}

/**
 * Tenant das páginas PÚBLICAS do blog.
 * Ordem: ?tenant= / cookie de pré-visualização (validado no middleware) → domínio.
 * A empresa em que o Super Admin "entrou no painel" (impersonação) e o tenant do
 * usuário logado NÃO influenciam o blog público — eles valem só dentro do /admin.
 */
export async function getCurrentTenant() {
  try {
    const h = await headers();
    const c = await cookies();
    const host = firstHeaderVal(h, 'x-tenant-host') || firstHeaderVal(h, 'x-forwarded-host') || firstHeaderVal(h, 'host') || 'localhost:3100';
    const override = h.get('x-tenant-override') || null;

    // 1. Override explícito (?tenant=slug ou cookie de navegação interna)
    if (override) {
      return await resolveTenantFromHost(host, override);
    }

    const cleanHost = host.toLowerCase().trim().split(':')[0];
    const isDirectHubDomain = cleanHost === MERCATTA_DOMAIN || cleanHost === `www.${MERCATTA_DOMAIN}` || cleanHost === `hub.${MERCATTA_DOMAIN}`;

    // 2. Cookie de navegação persistido (ignorado se o middleware o descartou)
    const devCookieTenant = h.get('x-tenant-cookie-cleared') ? null : c.get('mercatta_dev_tenant')?.value;
    if (devCookieTenant && !isDirectHubDomain) {
      const devTenant = await getTenantBySlug(devCookieTenant);
      if (devTenant) return { isHub: false, tenant: devTenant };
    }

    // 3. Resolução padrão por domínio
    return await resolveTenantFromHost(host, null);
  } catch (err) {
    if (err?.digest === 'DYNAMIC_SERVER_USAGE' || err?.message?.includes('Dynamic server usage')) {
      throw err;
    }
    return { isHub: true, tenant: await getMercattaHubTenant() };
  }
}
