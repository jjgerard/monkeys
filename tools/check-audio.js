/* Build-time guard. Run before every deploy:
 *
 *     node tools/check-audio.js
 *
 * Checks three things, each of which has already gone wrong once:
 *
 *   1. AUDIO IN MANIFEST. 'Instructions2' was named inline in timeline.js
 *      rather than declared in TRIAL_AUDIO. main.js derives the preload
 *      manifest from INSTR[].audio + TRIAL_AUDIO only, so it was never
 *      fetched and the familiarisation screen played silently.
 *
 *   2. FILES EXIST. A declared clip whose file is missing fails the same way.
 *
 *   3. NO ORPHANED PAGES. All nine opening pages (intro1..intro9, five of
 *      them videos) were written but never pushed into buildTimeline, so
 *      participants skipped the entire cover story. Nothing errored - the
 *      pages simply never ran.
 */

const fs   = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (...p) => fs.existsSync(path.join(root, ...p));

const instr    = read('js/instructions.js');
const timeline = read('js/timeline.js');
const config   = read('js/config.js');

let problems = 0;
const fail = msg => { console.error(msg); problems++; };

/* ---- 1. every clip played is in the manifest ---------------------------- */

// clips declared via `audio: '...'` on an INSTR page
const fromInstr = [...instr.matchAll(/audio:\s*'([^']+)'/g)].map(m => m[1]);

// clips declared in the TRIAL_AUDIO block
const trialBlock = (instr.match(/const TRIAL_AUDIO = \{[\s\S]*?\};/) || [''])[0];
const fromTrial  = [...trialBlock.matchAll(/'([^']+)'/g)].map(m => m[1]);

const declared = new Set([...fromInstr, ...fromTrial]);

// clips named inline in timeline.js as a literal
const inline = [...timeline.matchAll(/(?:intro_audio|audio):\s*'([^']+)'/g)].map(m => m[1]);
inline.forEach(name => {
  if (!declared.has(name)) {
    fail('NOT IN MANIFEST: "' + name + '" is named inline in timeline.js. ' +
         'Declare it in TRIAL_AUDIO instead, or it will never be preloaded.');
  }
});

/* ---- 2. every declared clip has a file ---------------------------------- */

declared.forEach(name => {
  if (!exists('media', 'monkey_mp3s', name + '.mp3')) {
    fail('FILE MISSING:    media/monkey_mp3s/' + name + '.mp3');
  }
});

const pics = JSON.parse(config.match(/PICS:\s*(\[[^\]]+\])/)[1].replace(/'/g, '"'));
pics.forEach(p => {
  if (!exists('media', 'mp3s', p + '-color.mp3')) {
    fail('FILE MISSING:    media/mp3s/' + p + '-color.mp3');
  }
  ['bw', 'color', 'incorrect'].forEach(state => {
    if (!exists('media', 'grid_images', p + '-' + state + '.png')) {
      fail('FILE MISSING:    media/grid_images/' + p + '-' + state + '.png');
    }
  });
});

/* ---- 3. every video file referenced exists ------------------------------ */

const videos = [...instr.matchAll(/video:\s*'([^']+)'/g)].map(m => m[1]);
[...new Set(videos)].forEach(v => {
  if (!exists('media', v)) fail('FILE MISSING:    media/' + v);
});

/* ---- 4. no orphaned instruction pages ----------------------------------- */

// top-level keys of the INSTR object (two-space indent, then `name: {`)
const instrBlock = (instr.match(/const INSTR = \{[\s\S]*?\n\};/) || [''])[0];
const pageIds = [...instrBlock.matchAll(/^  ([a-z][A-Za-z0-9_]*):\s*\{/gm)].map(m => m[1]);

// timeline may name a page directly, or build it in a loop like 'intro' + i
const loopBuilt = /'intro'\s*\+/.test(timeline);

const orphaned = pageIds.filter(id => {
  if (timeline.indexOf("'" + id + "'") !== -1) return false;
  if (loopBuilt && /^intro\d+$/.test(id)) return false;
  return true;
});

orphaned.forEach(id => {
  fail('ORPHAN PAGE:     INSTR.' + id + ' is defined but never reaches the timeline');
});

/* ---- report -------------------------------------------------------------- */

console.log(
  declared.size + ' narration clips, ' +
  pics.length + ' picture labels, ' +
  [...new Set(videos)].length + ' videos, ' +
  pageIds.length + ' instruction pages'
);

if (problems) {
  console.error('\n' + problems + ' problem(s) found');
  process.exit(1);
}
console.log('all assets accounted for, no orphaned pages');
