// Usage: node scripts/parse-test.mjs file.pdf out.json
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';
import { parseIssue } from '../src/parser/parse.js';
const data = new Uint8Array(fs.readFileSync(process.argv[2]));
const doc = await pdfjs.getDocument({ data, disableFontFace: true, fontExtraProperties: true }).promise;
const t = Date.now();
const issue = await parseIssue(doc, pdfjs.OPS);
console.error('parsed in', Date.now() - t, 'ms;', issue.articles.length, 'articles');
fs.writeFileSync(process.argv[3], JSON.stringify(issue, null, 1));
for (const a of issue.articles) console.log(`p${a.pageNum} [${a.section}] ${a.flytitle} | ${a.title} | ${a.rubric.slice(0,50)} | ${a.words}w ${a.images.length}img`);
