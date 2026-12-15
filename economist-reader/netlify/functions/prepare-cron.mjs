import { prepareNext } from '../lib/prepare.mjs';

// Every minute the site works on any issue that isn't ready yet, so issues are
// fully prepared before anyone opens the app.
export default async () => {
  const r = await prepareNext(21000);
  console.log('prepare-cron', JSON.stringify(r));
};

export const config = { schedule: '* * * * *' };
