import Anthropic from '@anthropic-ai/sdk';

// AI help for the reader: a brief (topline, facts, background, questions) and
// follow-up answers. Article text is sent only for that request; nothing is stored.
const MODEL = process.env.AI_MODEL || 'claude-sonnet-5-5';

const BRIEF_TOOL = {
  name: 'brief',
  description: 'Return the reading brief for this article.',
  input_schema: {
    type: 'object',
    properties: {
      topline: { type: 'string', description: '2-3 plain sentences: what this article says and its main argument.' },
      keyFacts: { type: 'array', items: { type: 'string' }, description: '3-5 key facts or numbers from the article, one sentence each.' },
      background: {
        type: 'string',
        description: 'Context the article assumes you already know: history, who the people and institutions are, how we got here. 80-150 words. Plain language.',
      },
      whyItMatters: { type: 'string', description: 'Why this matters for this specific reader (see profile). 2-3 sentences. Concrete.' },
      questions: {
        type: 'array',
        description: '3-4 questions this reader would most likely ask after reading, each with a direct answer of 2-4 sentences.',
        items: { type: 'object', properties: { q: { type: 'string' }, a: { type: 'string' } }, required: ['q', 'a'] },
      },
      terms: {
        type: 'array',
        description: 'Up to 4 jargon terms or acronyms in the article, explained in one line each.',
        items: { type: 'object', properties: { term: { type: 'string' }, meaning: { type: 'string' } }, required: ['term', 'meaning'] },
      },
    },
    required: ['topline', 'keyFacts', 'background', 'whyItMatters', 'questions'],
  },
};

function system(profile, article) {
  return `You help one person read The Economist on their phone. Reader profile: ${profile}

Write in plain, direct English. No em dashes. Never invent facts: if something is uncertain or happened after the article's date (${article.date}), say so briefly. Use your general knowledge for background, and make clear when a point is not from the article.

The article:
Section: ${article.section}
Headline: ${article.title}
Subtitle: ${article.rubric}

${article.text.slice(0, 60000)}`;
}

export default async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
  const need = process.env.APP_PASSCODE;
  if (need && req.headers.get('x-passcode') !== need) return Response.json({ error: 'Wrong passcode. Set it in Settings.' }, { status: 401 });
  if (!process.env.ANTHROPIC_BASE_URL && !process.env.ANTHROPIC_API_KEY)
    return Response.json({ error: 'AI is not switched on for this site yet.' }, { status: 503 });

  const body = await req.json().catch(() => null);
  if (!body || !body.article) return Response.json({ error: 'Bad request' }, { status: 400 });
  const client = new Anthropic();
  try {
    if (body.mode === 'brief') {
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        system: system(body.profile, body.article),
        tools: [BRIEF_TOOL],
        tool_choice: { type: 'tool', name: 'brief' },
        messages: [{ role: 'user', content: 'Make the reading brief for this article.' }],
      });
      const tool = msg.content.find((c) => c.type === 'tool_use');
      return Response.json(tool ? tool.input : { error: 'No brief returned' });
    }
    if (body.mode === 'ask') {
      const history = (body.history || []).slice(-8).flatMap((h) => [
        { role: 'user', content: h.q },
        { role: 'assistant', content: h.a },
      ]);
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 900,
        system: system(body.profile, body.article) + '\n\nAnswer the reader\'s question in 2-6 short sentences or a few bullets. Be concrete.',
        messages: [...history, { role: 'user', content: String(body.question).slice(0, 2000) }],
      });
      const text = msg.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
      return Response.json({ answer: text });
    }
    return Response.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e.message || String(e) }, { status: 500 });
  }
};

export const config = {
  path: '/api/ai',
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
