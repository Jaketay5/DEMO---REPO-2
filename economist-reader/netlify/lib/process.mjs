// Server-side version of the phone importer: PDF in, articles + JPEG pictures out.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { parseIssue } from '../../src/parser/parse.js';

export function issueDateFromName(name) {
  const m = String(name).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : new Date().toISOString().slice(0, 10);
}

// saveImage(key, Buffer) is awaited for every picture; returns the issue JSON.
export async function processPdf(data, { name, saveImage, log = () => {} }) {
  const id = issueDateFromName(name);
  const task = pdfjs.getDocument({ data, fontExtraProperties: true, isEvalSupported: false, verbosity: 0 });
  const doc = await task.promise;
  const parsed = await parseIssue(doc, pdfjs.OPS, {});
  log(`parsed ${parsed.articles.length} articles`);

  const byPage = new Map();
  parsed.articles.forEach((a) =>
    a.images.forEach((img, n) => {
      if (!byPage.has(img.page)) byPage.set(img.page, []);
      byPage.get(img.page).push({ a, img, n });
    })
  );
  byPage.set(1, [...(byPage.get(1) || []), { cover: true }]);

  for (const pno of [...byPage.keys()].sort((x, y) => x - y)) {
    const page = await doc.getPage(pno);
    const scale = 2.2;
    const vp = page.getViewport({ scale });
    const canvas = createCanvas(Math.floor(vp.width), Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    for (const job of byPage.get(pno)) {
      if (job.cover) {
        const w = 700;
        const c = createCanvas(w, Math.round((canvas.height / canvas.width) * w));
        c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
        await saveImage(`${id}/cover`, await c.encode('jpeg', 80));
        continue;
      }
      const { img, a, n } = job;
      const sx = Math.max(0, img.x * scale);
      const sy = Math.max(0, img.y * scale);
      const sw = Math.min(canvas.width - sx, img.w * scale);
      const sh = Math.min(canvas.height - sy, img.h * scale);
      if (sw < 20 || sh < 20) continue;
      const k = Math.min(1, 1100 / sw);
      const c = createCanvas(Math.round(sw * k), Math.round(sh * k));
      c.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
      await saveImage(`${id}/${a.id}/${n}`, await c.encode('jpeg', 82));
      img.ok = true;
      img.ratio = c.height / c.width;
    }
    page.cleanup();
  }
  await task.destroy().catch(() => {});

  return {
    id,
    date: id,
    name,
    cover: parsed.cover,
    remote: true,
    importedAt: Date.now(),
    articles: parsed.articles.map((a) => ({
      ...a,
      images: a.images
        .map((img, n) => ({ img, n }))
        .filter(({ img }) => img.ok)
        .map(({ img: { page, x, y, w, h, ok, ...rest }, n }) => ({ ...rest, key: `${id}/${a.id}/${n}` })),
    })),
  };
}
