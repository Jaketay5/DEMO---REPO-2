// Server-side version of the phone importer: PDF in, articles + JPEG pictures out.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { createCanvas } from '@napi-rs/canvas';

// Hand pdf.js its worker directly, so it never has to find the file on disk.
globalThis.pdfjsWorker = pdfWorker;
import { parseIssue, extractPage, buildIssue } from '../../src/parser/parse.js';

export function issueDateFromName(name) {
  const m = String(name).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : new Date().toISOString().slice(0, 10);
}

async function openPdf(data) {
  const task = pdfjs.getDocument({ data, fontExtraProperties: true, isEvalSupported: false, verbosity: 0 });
  return { task, doc: await task.promise };
}

// Read pages [from..] until the deadline. Returns { pages, next, total }.
export async function extractPages(data, from, deadline) {
  const { task, doc } = await openPdf(data);
  const fonts = {};
  const pages = [];
  let p = from;
  for (; p <= doc.numPages && (p === from || Date.now() < deadline); p++) pages.push(await extractPage(doc, p, pdfjs.OPS, fonts));
  const total = doc.numPages;
  await task.destroy().catch(() => {});
  return { pages, next: p, total };
}

// Build the issue (ready to read) and the picture jobs from extracted pages.
export function assemble(pages, name) {
  const id = issueDateFromName(name);
  return fromParsed(buildIssue(pages), id, name);
}

// Step 1 (one go): read the articles. Returns the issue (ready to read) and the picture jobs.
export async function parsePdf(data, name) {
  const id = issueDateFromName(name);
  const { task, doc } = await openPdf(data);
  const parsed = await parseIssue(doc, pdfjs.OPS, {});
  await task.destroy().catch(() => {});
  return fromParsed(parsed, id, name);
}

function fromParsed(parsed, id, name) {
  const jobs = new Map(); // page -> crops
  const add = (page, job) => (jobs.has(page) ? jobs.get(page).push(job) : jobs.set(page, [job]));
  add(1, { key: `${id}/cover`, cover: true });
  const articles = parsed.articles.map((a) => {
    const images = [];
    a.images.forEach((img, n) => {
      if (img.w < 10 || img.h < 10) return;
      const key = `${id}/${a.id}/${n}`;
      add(img.page, { key, x: img.x, y: img.y, w: img.w, h: img.h });
      const { page, x, y, w, h, ...rest } = img;
      images.push({ ...rest, ratio: img.h / img.w, key });
    });
    return { ...a, images };
  });
  const issue = { id, date: id, name, cover: parsed.cover, remote: true, importedAt: Date.now(), articles };
  return { issue, jobs: [...jobs.entries()].sort((x, y) => x[0] - y[0]).map(([page, crops]) => ({ page, crops })) };
}

// Step 2..n: cut out pictures for jobs[from...] until the deadline. Returns the next job index.
export async function renderJobs(data, jobs, from, saveImage, deadline) {
  const { task, doc } = await openPdf(data);
  let i = from;
  for (; i < jobs.length && (i === from || Date.now() < deadline); i++) {
    const { page: pno, crops } = jobs[i];
    const page = await doc.getPage(pno);
    const scale = 2.2;
    const vp = page.getViewport({ scale });
    const canvas = createCanvas(Math.floor(vp.width), Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    for (const c of crops) {
      if (c.cover) {
        const w = 700;
        const out = createCanvas(w, Math.round((canvas.height / canvas.width) * w));
        out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height);
        await saveImage(c.key, await out.encode('jpeg', 80));
        continue;
      }
      const sx = Math.max(0, c.x * scale);
      const sy = Math.max(0, c.y * scale);
      const sw = Math.min(canvas.width - sx, c.w * scale);
      const sh = Math.min(canvas.height - sy, c.h * scale);
      if (sw < 4 || sh < 4) continue;
      const k = Math.min(1, 1100 / sw);
      const out = createCanvas(Math.max(1, Math.round(sw * k)), Math.max(1, Math.round(sh * k)));
      out.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
      await saveImage(c.key, await out.encode('jpeg', 82));
    }
    page.cleanup();
  }
  await task.destroy().catch(() => {});
  return i;
}

// One-shot version (used by the local test).
export async function processPdf(data, { name, saveImage }) {
  const { issue, jobs } = await parsePdf(data, name);
  await renderJobs(data, jobs, 0, saveImage, Infinity);
  return issue;
}

// Render one page to a canvas (white background). Used for picture-only pages.
export async function openDoc(data) {
  return openPdf(data);
}
export async function renderPage(doc, pno, width) {
  const page = await doc.getPage(pno);
  const base = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: width / base.width });
  const canvas = createCanvas(Math.floor(vp.width), Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
  page.cleanup();
  return canvas;
}
export async function cropBox(canvas, box, maxW = 1100) {
  const [l, t, r, b] = box.map((v) => Math.max(0, Math.min(1000, v)));
  const sx = (l / 1000) * canvas.width;
  const sy = (t / 1000) * canvas.height;
  const sw = ((r - l) / 1000) * canvas.width;
  const sh = ((b - t) / 1000) * canvas.height;
  if (sw < 30 || sh < 30) return null;
  const k = Math.min(1, maxW / sw);
  const out = createCanvas(Math.round(sw * k), Math.round(sh * k));
  out.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return { jpeg: await out.encode('jpeg', 82), ratio: sh / sw };
}
export async function scaleTo(canvas, w, q = 80) {
  const out = createCanvas(w, Math.round((canvas.height / canvas.width) * w));
  out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height);
  return out.encode('jpeg', q);
}
