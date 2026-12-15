// For issues whose pages are pictures (no text inside the PDF): have Claude read each page image.
import Anthropic from '@anthropic-ai/sdk';
import { fixArticles } from '../../src/parser/fixups.js';

const MODEL = process.env.VISION_MODEL || 'claude-haiku-5-5';

const PAGE_TOOL = {
  name: 'page',
  description: 'Return the editorial content of this magazine page, in reading order.',
  input_schema: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ['editorial', 'advert', 'contents', 'cover', 'other'], description: 'What this page mostly is.' },
      section: { type: 'string', description: 'Section name from the running header at the top of the page, e.g. "Leaders", "Asia", "Finance & economics". Empty if none.' },
      pageNumber: { type: 'integer', description: 'Printed page number, if visible.' },
      blocks: {
        type: 'array',
        description:
          'Every piece of editorial text and every photo/chart/map, in reading order (column by column, top to bottom; a headline spanning columns comes before its columns). Skip adverts, running headers, page numbers and footers.',
        items: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              enum: ['flytitle', 'headline', 'rubric', 'paragraph', 'crosshead', 'caption', 'picture'],
              description:
                'flytitle: small kicker above a headline. headline: an article title. rubric: the one-sentence standfirst under a headline. paragraph: body text paragraph. crosshead: small subheading inside an article. caption: text under a picture. picture: a photo, illustration, chart or map.',
            },
            text: { type: 'string', description: 'Exact text, joined across line breaks, hyphenation removed. For a picture, a short description.' },
            continues: { type: 'boolean', description: 'For the first paragraph on the page: true if it continues a sentence/paragraph from the previous page.' },
            chart: { type: 'boolean', description: 'For a picture: true if it is a chart, graph, map or table.' },
            box: {
              type: 'array',
              items: { type: 'integer' },
              description: 'For a picture: [left, top, right, bottom] on a 0-1000 scale of the page width and height, including its title and source line for charts.',
            },
          },
          required: ['type', 'text'],
        },
      },
    },
    required: ['kind', 'blocks'],
  },
};

let client;
export async function readPageImage(jpeg, { signal } = {}) {
  client = client || new Anthropic();
  const msg = await client.messages.create(
    {
      model: MODEL,
      max_tokens: 6000,
      tools: [PAGE_TOOL],
      tool_choice: { type: 'tool', name: 'page' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from(jpeg).toString('base64') } },
            { type: 'text', text: 'This is one page of a weekly news magazine. Transcribe its editorial content exactly with the page tool.' },
          ],
        },
      ],
    },
    { signal }
  );
  const t = msg.content.find((c) => c.type === 'tool_use');
  if (!t) throw new Error('no page result');
  return t.input;
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Turn per-page results into articles shaped like the text parser's output.
export function assembleFromPages(pages, id) {
  const articles = [];
  let cur = null;
  let pendingFly = '';
  let pendingPics = [];
  const start = (title, p) => {
    cur = { id: `a${articles.length + 1}`, section: p.section || (cur && cur.section) || '', flytitle: pendingFly, title, rubric: '', paras: [], images: [], page: p.p, pageNum: p.pageNumber || null };
    pendingFly = '';
    articles.push(cur);
    cur.images.push(...pendingPics);
    pendingPics = [];
  };
  for (const p of pages) {
    if (!p || p.kind === 'advert' || p.kind === 'contents' || p.kind === 'cover') continue;
    let lastPic = null;
    (p.blocks || []).forEach((b, i) => {
      const text = clean(b.text);
      if (b.type === 'flytitle') pendingFly = text;
      else if (b.type === 'headline') start(text, p);
      else if (b.type === 'rubric' && cur && !cur.paras.length) cur.rubric = cur.rubric ? `${cur.rubric} ${text}` : text;
      else if (b.type === 'crosshead' && cur) cur.paras.push({ h: text });
      else if (b.type === 'paragraph' && text) {
        if (!cur) start(p.section || 'The world this week', p);
        const last = cur.paras[cur.paras.length - 1];
        if (b.continues && typeof last === 'string' && i < 3) cur.paras[cur.paras.length - 1] = `${last.replace(/-$/, '')}${/-$/.test(last) ? '' : ' '}${text}`;
        else cur.paras.push(text);
      } else if (b.type === 'picture' && b.key) {
        lastPic = { key: b.key, chart: !!b.chart, caption: '', ratio: b.ratio };
        // a picture belongs to the article whose headline follows it on the page, else the current one
        const nextHead = (p.blocks || []).slice(i + 1).find((x) => x.type === 'headline' || x.type === 'paragraph');
        if (nextHead && nextHead.type === 'headline') pendingPics.push(lastPic);
        else if (cur) cur.images.push(lastPic);
        else pendingPics.push(lastPic);
      } else if (b.type === 'caption' && lastPic) lastPic.caption = text;
    });
  }
  return fixArticles(articles)
    .map((a) => ({ ...a, words: a.paras.filter((x) => typeof x === 'string').join(' ').split(' ').length }))
    .filter((a) => a.words > 60 || a.images.length);
}
