import { isIngest } from '../lib/auth.mjs';
import { proofreadWork } from '../lib/proofread.mjs';

// Background job (up to 15 min): fixes scanning mistakes in a finished issue.
export default async (req) => {
  if (!isIngest(req)) return;
  const { fileId } = await req.json().catch(() => ({}));
  const r = await proofreadWork(fileId, Date.now() + 14 * 60 * 1000);
  console.log('proofread-run', fileId, JSON.stringify(r));
};

export const config = { path: '/api/proofread-run', background: true };
