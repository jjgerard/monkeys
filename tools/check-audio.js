/* Build-time guard: every audio clip named anywhere in js/ must be reachable
   through the preload manifest (INSTR[].audio or TRIAL_AUDIO), and the file
   must exist in media/.

   Run:  node tools/check-audio.js

   This exists because 'Instructions2' was written inline in timeline.js
   rather than declared in TRIAL_AUDIO, so it never entered the manifest and
   played silently on the live site. */

const fs = require('fs');
const path = require('path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const instr    = read('js/instructions.js');
const timeline = read('js/timeline.js');

/* declared: everything the manifest will pick up */
const declared = new Set([
  ...[...instr.matchAll(/audio:\s*'([^']+)'/g)].map(m => m[1]),
  ...[...instr.matchAll(/^\s*\w+:\s*'([^']+)'\s*(?:\/\/.*)?$/gm)]
        .map(m => m[1])
        .filter(v => /^[A-Z]/.test(v) || v.includes('_'))
]);

/* used: any bare clip-looking string passed as an audio parameter */
const usedInline = [...timeline.matchAll(/(?:intro_audio|audio):\s*'([^']+)'/g)].map(m => m[1]);

let problems = 0;

usedInline.forEach(name => {
  if (!declared.has(name)) {
    console.error('NOT IN MANIFEST: "' + name + '" is named inline in timeline.js');
    problems++;
  }
});

/* every declared clip must exist on disk */
declared.forEach(name => {
  const p = path.join(__dirname, '..', 'media', 'monkey_mp3s', name + '.mp3');
  if (!fs.existsSync(p)) {
    console.error('FILE MISSING:    media/monkey_mp3s/' + name + '.mp3');
    problems++;
  }
});

/* the nine picture labels + buzzer */
const pics = JSON.parse(read('js/config.js').match(/PICS:\s*(\[[^\]]+\])/)[1].replace(/'/g, '"'));
pics.forEach(p => {
  if (!fs.existsSync(path.join(__dirname, '..', 'media', 'mp3s', p + '-color.mp3'))) {
    console.error('FILE MISSING:    media/mp3s/' + p + '-color.mp3');
    problems++;
  }
});

console.log(declared.size + ' narration clips declared, ' + pics.length + ' picture labels');
if (problems) { console.error('\n' + problems + ' problem(s) found'); process.exit(1); }
console.log('all audio accounted for');
