import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { NextResponse } from 'next/server';
import { getCurrentTenant } from '@/lib/currentTenant.js';
import { getTenantBySlug } from '@/lib/tenant.js';
import { getUploadDir, readStoredUpload } from '@/lib/storage.js';

export const dynamic = 'force-dynamic';

async function loadImageSource(src) {
  if (!src) return null;
  if (src.startsWith('/uploads/')) {
    const rel = src.replace(/^\/uploads\//, '').split('?')[0];
    const safeName = rel.replace(/(\.\.[\/\\]|\.\.)/g, '');
    try {
      const dir = await getUploadDir();
      const buffer = await fs.readFile(path.join(dir, safeName));
      return { buffer, ext: path.extname(safeName).toLowerCase(), contentType: '' };
    } catch {
      const stored = await readStoredUpload(safeName).catch(() => null);
      if (stored?.buffer) {
        return { buffer: stored.buffer, ext: path.extname(safeName).toLowerCase(), contentType: stored.contentType || '' };
      }
    }
    return null;
  }

  if (src.startsWith('/')) {
    const clean = src.split('?')[0].replace(/^\/+/, '').replace(/(\.\.[\/\\]|\.\.)/g, '');
    try {
      const buffer = await fs.readFile(path.join(process.cwd(), 'public', clean));
      return { buffer, ext: path.extname(clean).toLowerCase(), contentType: '' };
    } catch {
      return null;
    }
  }

  if (src.startsWith('http://') || src.startsWith('https://')) {
    try {
      const res = await fetch(src, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      const buffer = Buffer.from(await res.arrayBuffer());
      if (!buffer.length) return null;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const pathname = new URL(src).pathname;
      return { buffer, ext: path.extname(pathname).toLowerCase(), contentType };
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET(req) {
  let tenant = null;
  try {
    const url = new URL(req.url);
    const tParam = (url.searchParams.get('t') || url.searchParams.get('tenant') || '').trim();
    if (tParam && tParam !== 'default') {
      tenant = await getTenantBySlug(tParam).catch(() => null);
    }
    if (!tenant) {
      const current = await getCurrentTenant().catch(() => null);
      tenant = current?.tenant || null;
    }
  } catch {}

  const candidates = [tenant?.favicon_url, tenant?.logo_url, '/img/logo.png'].filter(Boolean);
  let loaded = null;
  for (const src of candidates) {
    // eslint-disable-next-line no-await-in-loop
    loaded = await loadImageSource(src);
    if (loaded?.buffer?.length) break;
  }

  if (!loaded) {
    try {
      const fallbackBuf = await fs.readFile(path.join(process.cwd(), 'public', 'img', 'logo.png'));
      loaded = { buffer: fallbackBuf, ext: '.png', contentType: 'image/png' };
    } catch {
      return new NextResponse(null, { status: 404 });
    }
  }

  const isIco = loaded.ext === '.ico' || loaded.contentType.includes('icon');
  let outBuffer = loaded.buffer;
  let outType = loaded.contentType || (isIco ? 'image/x-icon' : 'image/png');

  if (!isIco) {
    try {
      outBuffer = await sharp(loaded.buffer, { failOn: 'none' })
        .resize(64, 64, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer();
      outType = 'image/png';
    } catch {
      // Se o sharp não conseguir processar (ex: formato incomum), entrega o buffer original
    }
  } else {
    outType = 'image/x-icon';
  }

  return new NextResponse(outBuffer, {
    status: 200,
    headers: {
      'Content-Type': outType,
      'Content-Length': String(outBuffer.length),
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      Vary: 'Host',
    },
  });
}
