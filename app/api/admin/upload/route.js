import crypto from 'node:crypto';
import sharp from 'sharp';
import { json, route } from '@/lib/api.js';
import { storeBuffer } from '@/lib/storage.js';

export const maxDuration = 30;
const MAX_BYTES = 12 * 1024 * 1024; // 12 MB

/** Recebe uma imagem (ou ícone .ico/.svg), otimiza e armazena (preservando transparência para logos/favicons). */
export const POST = route(async ({ req }) => {
  const form = await req.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') return json({ error: 'Nenhum arquivo enviado.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'A imagem deve ter no máximo 12 MB.' }, 400);

  const fileName = String(file.name || '').toLowerCase();
  const fileType = String(file.type || '').toLowerCase();
  const isIco = fileName.endsWith('.ico') || fileType === 'image/x-icon' || fileType === 'image/vnd.microsoft.icon';
  const isSvg = fileName.endsWith('.svg') || fileType === 'image/svg+xml';
  const isRaster = /^image\/(jpeg|jpg|png|webp|gif|avif)$/i.test(fileType);

  if (!isIco && !isSvg && !isRaster) {
    return json({ error: 'Envie uma imagem JPG, PNG, WebP, GIF, AVIF, SVG ou ICO.' }, 400);
  }

  const input = Buffer.from(await file.arrayBuffer());
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;

  if (isIco) {
    try {
      const url = await storeBuffer(`${id}.ico`, input, 'image/x-icon');
      return json({ url, thumb: url });
    } catch (err) {
      console.error('[upload] Erro ao salvar ICO:', err);
      return json({ error: `Erro ao salvar arquivo: ${err.message}` }, 500);
    }
  }

  if (isSvg) {
    let pngBuf;
    try {
      pngBuf = await sharp(input, { density: 200 })
        .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
    } catch (err) {
      console.error('[upload] Erro ao processar SVG:', err);
      return json({ error: 'Não foi possível processar esse arquivo SVG.' }, 400);
    }
    try {
      const url = await storeBuffer(`${id}.png`, pngBuf, 'image/png');
      return json({ url, thumb: url });
    } catch (err) {
      console.error('[upload] Erro ao salvar PNG de SVG:', err);
      return json({ error: `Erro ao salvar arquivo: ${err.message}` }, 500);
    }
  }

  const purpose = String(form.get('purpose') || '').toLowerCase();
  const preserve = form.get('preserve') === '1' || purpose === 'favicon' || purpose === 'logo';

  if (preserve) {
    const maxDim = purpose === 'favicon' ? 512 : 1400;
    let pngBuf;
    try {
      pngBuf = await sharp(input, { failOn: 'none' })
        .rotate()
        .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
    } catch (err) {
      console.error('[upload] Erro ao processar PNG transparente:', err);
      return json({ error: 'Não foi possível ler ou processar essa imagem.' }, 400);
    }
    try {
      const url = await storeBuffer(`${id}.png`, pngBuf, 'image/png');
      return json({ url, thumb: url });
    } catch (err) {
      console.error('[upload] Erro ao gravar PNG no storage:', err);
      return json({ error: `Erro ao salvar arquivo: ${err.message}` }, 500);
    }
  }

  let main;
  let thumb;
  try {
    const base = sharp(input, { failOn: 'none' }).rotate();
    main = await base.clone().resize({ width: 1400, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    thumb = await base.clone().resize({ width: 640, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
  } catch (err) {
    console.error('[upload] Erro ao ler/redimensionar imagem:', err);
    return json({ error: 'Não foi possível ler ou processar essa imagem.' }, 400);
  }

  try {
    const url = await storeBuffer(`${id}.jpg`, main);
    const thumbUrl = await storeBuffer(`${id}-sm.jpg`, thumb);
    return json({ url, thumb: thumbUrl });
  } catch (err) {
    console.error('[upload] Erro ao gravar buffer no storage:', err);
    return json({ error: `Erro ao salvar arquivo: ${err.message}` }, 500);
  }
});
