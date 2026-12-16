// Lists every line the voice coach can say, as JSON lines for the Piper TTS engine.
// node scripts/voice-lines.mjs <outDir>   -> writes lines.jsonl and keys.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { COMBOS, STRETCHES, POSTURE } from '../src/data/conditioning.js';
import { DEFAULT_EXERCISES } from '../src/data/exercises.js';
import { ABS_AMRAP } from '../src/data/amrap.js';
import { sentences, keyOf, clipFile } from '../src/lib/voicekey.js';

const spoken = (t) => String(t)
  .replace(/\s*·\s*/g, ', ').replace(/:\s*/g, ', ').replace(/\bL\b/g, 'left').replace(/\bR\b/g, 'right')
  .replace(/1-2s\b/g, 'one twos').replace(/\(([^)]*)\)/g, '').replace(/\s+/g, ' ').trim();

const lines = new Map();
const add = (text, end = '.') => {
  for (const s of sentences(text)) {
    const k = keyOf(s);
    if (k && !lines.has(k)) lines.set(k, s + end);
  }
};

// Bag warm-up
COMBOS.forEach((c) => add(spoken(c.call)));
add('Burnout!', '!'); add('Fastest one twos.'); add('Do not stop.');
add('Fight!', '!'); add('Ten seconds!', '!'); add('Get ready.'); add('Time!', '!');
add('Warm-up done.'); add('Now lift.'); add('Next round opens with', ',');
for (let m = 1; m <= 8; m++) for (let n = 1; n <= m; n++) add(`Round ${n} of ${m}`);
for (let s = 5; s <= 120; s += 5) add(`Rest, ${s} seconds`);
add('Rest', ','); add('seconds');

// Lifting
DEFAULT_EXERCISES.forEach((e) => add(e.name));
add('Next up', ','); add('kilos for', ' '); add('reps'); add('Go.', '!');
for (let n = 1; n <= 10; n++) add(`Set ${n}`);
for (let n = 0; n <= 120; n++) add(String(n), '');
// Whole phrases sound natural; stitched numbers sound robotic.
add("1 rep"); for (let r = 2; r <= 30; r++) add(`${r} reps`);
for (let w = 1; w <= 100; w++) add(`${w} kilos`);
for (let w = 0.5; w <= 60; w += 1) add(`${w} kilos`);
add('point', ' '); add('Set', ' ');

// Stretch
[...STRETCHES, ...POSTURE].forEach((s) => { add(s.name); add(s.cue); });
add('Switch sides.'); add('Stretch done.'); add('Good session.');

// Abs AMRAP
ABS_AMRAP.moves.forEach((m) => add(`${m.n} ${m.name}`));
for (let r = 1; r <= 20; r++) add(`Round ${r}`);
add('Abs AMRAP'); add('Twenty minutes'); add('Five minutes left.'); add('One minute left.'); add('Empty the tank.'); add('Abs done.');

// Misc
['Voice coach on.', 'Starting over.', "Let's go.", "Let's work.", 'Voice coach check.', 'Jab, cross, hook.'].forEach((t) => add(t));

const out = process.argv[2] || 'voice-out';
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/lines.jsonl`, [...lines].map(([k, text]) => JSON.stringify({ text, output_file: `${out}/wav/${clipFile(k).replace('.mp3', '.wav')}` })).join('\n') + '\n');
writeFileSync(`${out}/keys.json`, JSON.stringify([...lines.keys()]));
console.log(lines.size, 'lines');
