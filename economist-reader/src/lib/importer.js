import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { parseIssue } from '../parser/parse.js';
import { putImage, putIssue } from './db.js';

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

function canvasToBlob(canvas, quality = 0.82) {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', quality));
}

// "2026-12-06 The Economist.pdf" -> "2026-12-06"
export function issueDateFromName(name) {
  const m = name.match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : new Date().toISOString().slice(0, 10);
}

// Parse a PDF and store the issue + cropped pictures on this device.
export async function importPdf(data, { name, driveId, onProgress = () => {} }) {
  const date = issueDateFromName(name);
  const id = date;
  const task = pdfjs.getDocument({ data, fontExtraProperties: true, disableFontFace: true, isEvalSupported: false });
  const doc = await task.promise;
  onProgress({ stage: 'Reading articles', pct: 0 });
  const parsed = await parseIssue(doc, pdfjs.OPS, { onProgress: (p) => onProgress({ stage: 'Reading articles', pct: p * 0.6 }) });

  // pictures: render each page that has pictures once, then crop
  const byPage = new Map();
  parsed.articles.forEach((a) =>
    a.images.forEach((img, n) => {
      if (!byPage.has(img.page)) byPage.set(img.page, []);
      byPage.get(img.page).push({ a, img, n });
    })
  );
  byPage.set(1, [...(byPage.get(1) || []), { cover: true }]);
  const pagesWithImages = [...byPage.keys()].sort((x, y) => x - y);
  let done = 0;
  for (const pno of pagesWithImages) {
    const page = await doc.getPage(pno);
    const scale = 2.2;
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    for (const job of byPage.get(pno)) {
      const crop = document.createElement('canvas');
      if (job.cover) {
        const w = 700;
        crop.width = w;
        crop.height = Math.round((canvas.height / canvas.width) * w);
        crop.getContext('2d').drawImage(canvas, 0, 0, crop.width, crop.height);
        await putImage(`${id}/cover`, await canvasToBlob(crop, 0.8));
        continue;
      }
      const { img, a, n } = job;
      const sx = Math.max(0, img.x * scale);
      const sy = Math.max(0, img.y * scale);
      const sw = Math.min(canvas.width - sx, img.w * scale);
      const sh = Math.min(canvas.height - sy, img.h * scale);
      if (sw < 20 || sh < 20) continue;
      const maxW = 1100;
      const k = Math.min(1, maxW / sw);
      crop.width = Math.round(sw * k);
      crop.height = Math.round(sh * k);
      crop.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
      await putImage(`${id}/${a.id}/${n}`, await canvasToBlob(crop));
      img.ok = true;
      img.ratio = crop.height / crop.width;
    }
    page.cleanup();
    canvas.width = canvas.height = 0;
    done++;
    onProgress({ stage: 'Saving pictures', pct: 0.6 + (done / pagesWithImages.length) * 0.4 });
  }
  await task.destroy().catch(() => {});

  const issue = {
    id,
    date,
    name,
    driveId: driveId || null,
    cover: parsed.cover,
    importedAt: Date.now(),
    articles: parsed.articles.map((a) => ({
      ...a,
      images: a.images.filter((i) => i.ok).map(({ page, x, y, w, h, ...rest }) => rest),
      imgKeys: a.images.map((i, n) => (i.ok ? `${id}/${a.id}/${n}` : null)).filter(Boolean),
    })),
  };
  // keep image list and keys aligned
  issue.articles.forEach((a) => {
    a.images = a.images.map((img, i) => ({ ...img, key: a.imgKeys[i] }));
    delete a.imgKeys;
  });
  await putIssue(issue);
  onProgress({ stage: 'Done', pct: 1 });
  return issue;
}
