import { isIngest } from '../lib/auth.mjs';
import { visionWork } from '../lib/prepare.mjs';

// Background job (up to 15 min): AI-reads the page images of a picture-only issue.
export default async (req) => {
  if (!isIngest(req)) return;
  const { fileId } = await req.json().catch(() => ({}));
  const r = await visionWork(fileId, Date.now() + 14 * 60 * 1000);
  console.log('vision-run', fileId, JSON.stringify(r));
};

export const config = { path: '/api/vision-run', background: true };
