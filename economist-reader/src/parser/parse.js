import { fixArticles } from './fixups.js';
// Turns an Economist PDF (opened with pdf.js) into structured articles.
// Works in the browser and in Node (for tests). No rendering happens here:
// images are returned as page + bounding box, and the UI crops them from a
// rendered page.

const DEFAULT_COLS = [31, 203, 375]; // left edges of the usual three columns
const HEADER_Y = 712; // anything above this (PDF y, from bottom) is the running header
const FOOTER_Y = 18;

// Left edges of the text columns on a page, found from where body lines start.
function detectCols(items) {
  const body = items.filter((i) => i.kind === 'body' && i.str.trim());
  const starts = body.filter(
    (it) => !body.some((o) => o !== it && Math.abs(o.y - it.y) < 1 && o.x < it.x - 0.5 && o.x > it.x - 40)
  );
  const counts = new Map();
  for (const it of starts) {
    const k = Math.round(it.x);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const cands = [...counts.entries()].filter(([, c]) => c >= 4).map(([x]) => x).sort((a, b) => a - b);
  const cols = [];
  for (const x of cands) if (!cols.length || x - cols[cols.length - 1] > 100) cols.push(x);
  return cols.length ? cols : DEFAULT_COLS;
}

function colOfIn(cols, x) {
  let c = 0;
  for (let i = 0; i < cols.length; i++) if (x >= cols[i] - 4) c = i;
  return c;
}

function cleanFont(name = '') {
  return name.replace(/^[A-Z]{6}\+/, '');
}

function classify(font, size, str) {
  const f = font;
  if (size >= 14 && /SerifSC-Bold/.test(f)) return 'sectionOpener';
  if (size >= 14 && /SerifLF-SemiBold|Serif-SemiBold|SerifLF-Bold|Serif-LightItalic/.test(f)) return 'headline';
  if (size >= 9.8 && size < 14 && /Serif-LightItalic/.test(f)) return 'rubric';
  if (size >= 14 && /Sans-Bold|Sans-SemiBold/.test(f)) return 'sectionOpener';
  if (size >= 14 && /Sans-Light/.test(f)) return 'sectionSub';
  if (size >= 17 && /Serif-Light|Serif-Regular/.test(f) && str.trim().length <= 2) return 'dropcap';
  if (size >= 8.5 && size <= 10.5) {
    if (/Serif-SemiBold|SerifLF-SemiBold/.test(f)) return 'rubric';
    if (/Sans-SemiBold/.test(f)) return 'sansSemi';
    if (/Sans-Bold/.test(f)) return 'sansBold';
    if (/Serif/.test(f)) return 'body';
  }
  if (size < 8.5) return 'small';
  if (/Serif/.test(f)) return 'body';
  return 'other';
}

// Group raw text items into lines (same column, same baseline).
function buildLines(items, cols) {
  const colOf = (x) => colOfIn(cols, x);
  const lines = [];
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of sorted) {
    const col = colOf(it.x);
    let line = null;
    // a drop cap is always its own line (it sits beside two lines of text, not inside one)
    for (let i = lines.length - 1; it.kind !== 'dropcap' && i >= 0 && i >= lines.length - 12; i--) {
      const l = lines[i];
      if (l.kind === 'dropcap') continue;
      if (l.col === col && Math.abs(l.y - it.y) < 1.5 && it.x >= l.x - 1 && it.x - l.xEnd < 25) {
        line = l;
        break;
      }
    }
    if (line) {
      const gap = it.x - line.xEnd;
      line.str += (gap > 1.2 && !line.str.endsWith(' ') && !it.str.startsWith(' ') ? ' ' : '') + it.str;
      line.xEnd = Math.max(line.xEnd, it.x + it.w);
      line.kinds[it.kind] = (line.kinds[it.kind] || 0) + it.str.length;
      if (it.size > line.size + 0.5) {
        line.size = it.size;
        line.font = it.font;
        line.big = it.kind;
      }
    } else {
      lines.push({ col, x: it.x, xEnd: it.x + it.w, y: it.y, size: it.size, font: it.font, kind: it.kind, big: it.kind, kinds: { [it.kind]: it.str.length }, str: it.str });
    }
  }
  for (const l of lines) {
    // inline bold words inside body text do not change the line's role
    if (l.kinds.sectionOpener || (l.kinds.sectionSub && l.size >= 14)) l.kind = l.kinds.sectionOpener ? 'sectionOpener' : 'sectionSub';
    else if (l.big !== l.kind && ['headline', 'dropcap'].includes(l.big)) l.kind = l.big;
    else if (l.kinds.body && l.kinds.body >= 3) l.kind = 'body';
    else l.kind = Object.entries(l.kinds).sort((a, b) => b[1] - a[1])[0][0];
  }
  return lines.filter((l) => l.str.trim());
}

// Image placements from the operator list (tracks the transform stack).
function imageBoxes(opList, OPS, pageHeight) {
  const boxes = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.transform) ctm = mul(ctm, args);
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) {
      const pts = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ].map(([x, y]) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const y0 = Math.min(...ys);
      const y1 = Math.max(...ys);
      // to top-left origin
      boxes.push({ x: x0, y: pageHeight - y1, w: x1 - x0, h: y1 - y0 });
    }
  }
  // drop tiny images (logos, icons) and merge duplicates
  const out = [];
  for (const b of boxes) {
    if (b.w < 60 || b.h < 40) continue;
    if (out.some((o) => Math.abs(o.x - b.x) < 2 && Math.abs(o.y - b.y) < 2)) continue;
    out.push(b);
  }
  return out;
}

// Charts are vector drawings, not images. Find them by their bold sans title
// followed by small sans labels, and return the region to crop.
function chartBoxes(lines, pageHeight) {
  const out = [];
  const titles = lines.filter((l) => l.kind === 'sansBold' && l.size >= 8.5 && l.size <= 10);
  for (const t of titles) {
    const region = { x0: t.x, x1: t.xEnd, top: t.y + t.size, bottom: t.y };
    const small = lines.filter((l) => l.kind === 'small' && l.y < t.y + 2 && l.x >= t.x - 8 && l.x < t.x + 330);
    if (!small.filter((l) => t.y - l.y < 30).length) continue;
    let changed = true;
    while (changed) {
      changed = false;
      for (const l of small) {
        if (l.y >= region.bottom || region.bottom - l.y > 40) continue;
        region.bottom = l.y;
        region.x1 = Math.max(region.x1, l.xEnd);
        changed = true;
      }
    }
    if (t.y - region.bottom < 40) continue;
    const x = region.x0 - 2;
    out.push({ x, y: pageHeight - region.top - 3, w: Math.max(region.x1 + 4 - x, 160), h: region.top - region.bottom + 8, chart: true, title: t.str.trim() });
  }
  return out;
}

const SKIP_LINES = /^(The Economist\b|©|\d{1,3}$)/;

function joinHyphen(prev, next) {
  // prev ends with "-"; decide whether it was a line-break hyphen.
  const m = prev.match(/([A-Za-z]+)-$/);
  const n = next.match(/^([a-z]+)/);
  if (m && n) return prev.slice(0, -1) + next;
  return prev + next;
}

// Read one page's text lines and picture boxes (plain data, safe to store as JSON).
export async function extractPage(doc, p, OPS, fontNames = {}) {
  const page = await doc.getPage(p);
  const view = page.view; // [x0,y0,x1,y1]
  const height = view[3] - view[1];
  const width = view[2] - view[0];
  const opList = await page.getOperatorList();
  const tc = await page.getTextContent();
  const items = [];
  for (const it of tc.items) {
    if (!it.str) continue;
    let fname = fontNames[it.fontName];
    if (fname === undefined) {
      try {
        fname = cleanFont(page.commonObjs.get(it.fontName).name);
      } catch (e) {
        fname = '';
      }
      fontNames[it.fontName] = fname;
    }
    const size = Math.hypot(it.transform[0], it.transform[1]);
    const x = it.transform[4];
    const y = it.transform[5];
    items.push({ str: it.str, font: fname, size, x, y, w: it.width, kind: classify(fname, size, it.str) });
  }
  const header = items.filter((i) => i.y > HEADER_Y && i.size < 10);
  const bodyItems = items.filter((i) => i.y <= HEADER_Y && i.y > FOOTER_Y || i.size >= 10);
  const runningHead = header
    .filter((i) => !/^\s*\d+\s*$/.test(i.str) && !/The Economist/.test(i.str) && i.str.trim())
    .map((i) => i.str.trim())
    .join(' ')
    .trim();
  const pageNum = (header.find((i) => /^\s*\d+\s*$/.test(i.str)) || {}).str;
  const cols = detectCols(bodyItems);
  const lines = buildLines(bodyItems, cols);
  const images = imageBoxes(opList, OPS, height).map((b) => ({ ...b, page: p }));
  for (const c of chartBoxes(lines, height)) images.push({ ...c, page: p });
  page.cleanup();
  return { p, width, height, lines, images, cols, runningHead, pageNum: pageNum ? +pageNum : null };
}

export async function parseIssue(doc, OPS, { onProgress } = {}) {
  const fontNames = {};
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    pages.push(await extractPage(doc, p, OPS, fontNames));
    if (onProgress) onProgress(p / doc.numPages);
  }
  return buildIssue(pages);
}

// Turn extracted pages into articles.
export function buildIssue(pages) {
  return buildArticles(pages);
}

const DATE_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(st|nd|rd|th) \d{4}\b/g;
const GLYPHS = /[▸⏩►◄■]/g;

function titleCase(s) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|\s)(\w)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The|In)\b(?!$)/g, (w, x, i) => (i ? w.toLowerCase() : w));
}

function cleanSection(s) {
  return s.replace(DATE_RE, '').replace(/\s+/g, ' ').trim();
}

// Order a page's lines for reading. A headline that does not fit inside one
// column (Leaders pages) splits the page into horizontal bands. Within a band:
// the headline group first, then column by column, top to bottom.
function readingOrder(pg) {
  const { lines, cols, width } = pg;
  const colRight = (c) => (c + 1 < cols.length ? cols[c + 1] - 4 : width - 20);
  const heads = lines.filter((l) => l.kind === 'headline');
  const spanning = heads.filter((h) => h.x < cols[h.col] - 6 || h.xEnd > colRight(h.col) + 6 || (cols.length === 2 && h.x > cols[h.col] + 40));
  // band boundaries (PDF y, top is larger): just above each spanning headline's flytitle
  const bounds = spanning
    .map((h) => {
      const fly = lines.find((f) => f.kind === 'sansSemi' && f.y > h.y && f.y - h.y < 30);
      return (fly ? fly.y : h.y) + 8;
    })
    .sort((a, b) => b - a);
  const bandOf = (l) => {
    let b = 0;
    for (const y of bounds) if (l.y < y) b++;
    return b;
  };
  const isHeaderItem = (l) =>
    spanning.some((h) => {
      if (l === h) return true;
      if (l.kind === 'sansSemi' && l.y > h.y && l.y - h.y < 30) return true; // flytitle
      if (l.kind === 'rubric' && l.y < h.y && h.y - l.y < 70) return true; // rubric
      if (l.kind === 'headline' && Math.abs(l.y - h.y) < 30) return true;
      return false;
    });
  return [...lines].sort((a, b) => {
    const ba = bandOf(a);
    const bb = bandOf(b);
    if (ba !== bb) return ba - bb;
    const ha = isHeaderItem(a) ? 0 : 1;
    const hb = isHeaderItem(b) ? 0 : 1;
    if (ha !== hb) return ha - hb;
    if (ha === 0) return b.y - a.y;
    return a.col - b.col || b.y - a.y;
  });
}

function buildArticles(pages) {
  const articles = [];
  let section = '';
  let current = null;
  const cover = [];

  const startArticle = (fields) => {
    current = { section, flytitle: '', title: '', rubric: '', paras: [], images: [], ...fields };
    articles.push(current);
  };

  for (const pg of pages) {
    if (pg.p === 1) {
      for (const l of pg.lines) if (l.size >= 9 && !DATE_RE.test(l.str)) cover.push(l.str.trim());
      DATE_RE.lastIndex = 0;
      continue;
    }
    const head = cleanSection(pg.runningHead || '');
    if (/^Contents/i.test(head)) continue;
    if (head) section = head;
    const hasBody = pg.lines.filter((l) => l.kind === 'body').length > 8;
    if (!hasBody) continue; // ads, full-page graphics

    const opener = pg.lines.find((l) => l.kind === 'sectionOpener');
    let openedHere = false;
    let columnName = '';
    if (opener && /SerifSC-Bold/.test(opener.font) && !/BY INVITATION|OBITUARY/i.test(opener.str)) {
      columnName = titleCase(cleanSection(opener.str)); // a named column (Banyan, Bagehot...) inside its section
    } else if (opener) {
      section = titleCase(cleanSection(opener.str));
      const sub = pg.lines.find((l) => l.kind === 'sectionSub');
      if (sub && /Briefing|Special report|Schools brief|Technology Quarterly|Essay|By Invitation/i.test(section)) section = `${section}: ${sub.str.trim()}`;
      openedHere = true;
    }
    if (/^Contents/i.test(section)) continue;

    // drop caps: glue the big letter onto the line beside it
    for (const d of pg.lines.filter((l) => l.kind === 'dropcap')) {
      const beside = pg.lines
        .filter((l) => l.kind === 'body' && l.col === d.col && l.y > d.y - 2 && l.y < d.y + d.size * 1.6 && l.x > d.x)
        .sort((a, b) => b.y - a.y);
      if (!beside.length) continue;
      beside[0].str = d.str.trim() + beside[0].str.trimStart();
      beside[0].paraStart = true;
      for (const b of beside.slice(1)) b.cont = true;
      d.kind = 'used';
    }
    const lines = readingOrder(pg);
    const pageArticles = [];
    let prevBody = null;
    let sawHeadline = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const s = l.str.replace(GLYPHS, '').trim();
      if (!s) continue;
      if (l.kind === 'headline') {
        if (current && current.letters && current.page === pg.p) {
          current.rubric = (current.rubric ? current.rubric + ' ' : '') + s;
          continue;
        }
        if (/^Letters$/i.test(s)) {
          section = 'Letters';
          startArticle({ title: 'Letters', section: 'Letters', letters: true, page: pg.p, pageNum: pg.pageNum, top: l.y });
          pageArticles.push(current);
          sawHeadline = true;
          continue;
        }
        const prev = lines[i - 1];
        if (current && prev && prev.kind === 'headline' && Math.abs(prev.y - l.y) < 30 && current.page === pg.p) {
          current.title += ' ' + s;
          continue;
        }
        const fly = lines.find((f) => f.kind === 'sansSemi' && f.y > l.y && f.y - l.y < 30 && Math.abs(f.x + (f.xEnd - f.x) / 2 - (l.x + (l.xEnd - l.x) / 2)) < 120);
        const byInv = /^By Invitation/i.test(section) && /Italic/.test(l.font);
        startArticle({ title: byInv ? `By Invitation: ${s}` : s, flytitle: fly ? fly.str.trim() : columnName, page: pg.p, pageNum: pg.pageNum, top: l.y });
        l.owner = current;
        if (fly) fly.owner = current;
        pageArticles.push(current);
        sawHeadline = true;
        continue;
      }
      if (l.kind === 'body' && !sawHeadline && openedHere && (!current || current.section !== section)) {
        // a section with no headline of its own, e.g. "The world this week"
        startArticle({ title: section, page: pg.p, pageNum: pg.pageNum, top: 9999 });
        pageArticles.push(current);
        sawHeadline = true;
      }
      if (!current) continue;
      if (l.kind === 'body' || l.kind === 'rubric' || l.kind === 'headline') l.owner = current;
      if (l.kind === 'rubric' && !current.paras.length) {
        current.rubric = (current.rubric ? current.rubric + ' ' : '') + s;
        continue;
      }
      if (l.kind === 'body') {
        const colLeft = pg.cols[l.col];
        const indented = !l.cont && l.x - colLeft > 4 && l.x - colLeft < 20;
        const gap = prevBody && prevBody.col === l.col && prevBody.y - l.y > l.size * 1.75 && prevBody.y - l.y < 60;
        prevBody = l;
        if (!current.paras.length || indented || l.paraStart || gap) current.paras.push(s);
        else {
          const last = current.paras[current.paras.length - 1];
          if (typeof last !== 'string') current.paras.push(s);
          else current.paras[current.paras.length - 1] = /-$/.test(last) ? joinHyphen(last, s) : last + ' ' + s;
        }
        continue;
      }
      if (l.kind === 'rubric' && current.paras.length && s.length < 60) {
        current.paras.push({ h: s }); // crosshead
      }
    }

    for (const img of pg.images) {
      if (img.w > pg.width * 0.95 && img.h > pg.height * 0.9) continue;
      const imgBottom = pg.height - (img.y + img.h);
      const imgTop = pg.height - img.y;
      // the article whose text sits closest to the picture (headline below it wins ties)
      let owner = null;
      let best = 1e9;
      for (const l of pg.lines) {
        if (!l.owner) continue;
        if (l.x > img.x + img.w || l.xEnd < img.x) continue;
        let d = l.y > imgTop ? l.y - imgTop + 6 : l.y < imgBottom ? imgBottom - l.y : 0;
        if (l.kind === 'headline' && l.y < imgBottom) d -= 4;
        if (d < best) {
          best = d;
          owner = l.owner;
        }
      }
      if (!owner) owner = articles.filter((a) => a.page <= pg.p).slice(-1)[0];
      if (!owner) continue;
      const cap = pg.lines.find(
        (l) => l.kind === 'sansSemi' && l.y < imgBottom && imgBottom - l.y < 16 && l.x >= img.x - 3 && l.x <= img.x + img.w
      );
      owner.images.push({ page: img.page, x: img.x, y: img.y, w: img.w, h: img.h, chart: !!img.chart, caption: img.chart ? img.title : cap ? cap.str.trim() : '' });
    }
  }

  const clean = articles
    .map((a, i) => {
      const paras = a.paras
        .map((p) => (typeof p === 'string' ? p.replace(GLYPHS, '').replace(/\s+/g, ' ').trim() : p))
        .filter((p) => (typeof p === 'string' ? p.length > 0 : true));
      const text = paras.filter((p) => typeof p === 'string').join(' ');
      return {
        id: `a${i}`,
        section: a.section,
        flytitle: a.flytitle,
        title: a.title.replace(/\s+/g, ' ').trim(),
        rubric: a.rubric.replace(/\s+/g, ' ').trim(),
        paras,
        images: a.images,
        page: a.page,
        pageNum: a.pageNum,
        words: text.split(' ').length,
      };
    })
    .filter((a) => a.words > 60 || a.images.length);
  return { cover, articles: fixArticles(clean) };
}
