/* ==========================================================================
   Instruction content
   --------------------------------------------------------------------------
   In the 2022 build these were ~20 near-identical `var monkey_instructionsN`
   objects, each ~12 lines of string concatenation differing only in one
   sentence and one MP3 filename. Editing the wording meant hunting through
   1700 lines of HTML.

   Here they are data. To change what a page says, edit `text`. To change
   which clip plays, edit `audio`. Nothing else needs touching.

   Keys of `figure`:
     image  - a still or GIF from media/
     video  - an MP4 from media/, played inline, muted, looping
     board  - the live 3x3 board, in a given state:
                'grey'  all nine greyscale
                'color' all nine coloured in
   ========================================================================== */

const PARENT_CUE = '<div class="mk-parent-cue">Parent: click &ldquo;Next&rdquo;</div>';
const PARENT_CUE_VIDEO =
  '<div class="mk-parent-cue">Parent: click &ldquo;Next&rdquo; (after the video repeats)</div>';

const INSTR = {

  /* ---- meet the monkeys (2022: monkey_instructions1, pages 1-9) --------- */

  intro1: {
    text:  'This is Blue the monkey.<br>Hi Blue!',
    audio: 'Blue1',
    figure: { image: 'monkeyA-hat intro.gif' }
  },
  intro2: {
    text:  'This is Blue&rsquo;s friend, Orange.<br>Hi Orange!',
    audio: 'Orange1',
    figure: { images: ['monkeyA-hat-light.png', 'monkeyB-hat intro.gif'] }
  },
  intro3: {
    text:  'Whenever Blue does something, Orange copies him <i><b>backwards</b></i>!<br>Let&rsquo;s see!',
    audio: 'Backwards1',
    figure: { images: ['monkeyA-hat.png', 'monkeyB-hat.png'] }
  },
  intro4: {
    text:  'Blue does a cartwheel, and Orange copies him!',
    audio: 'Backwards2',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  intro5: {
    text:  'Blue eats an apple, and then a banana&hellip;',
    audio: 'Backwards3',
    figure: { video: '2a cartwheel actions.mp4' }
  },
  intro6: {
    text:  '&hellip;and Orange eats a banana, and then an apple!',
    audio: 'Backwards4',
    figure: { video: '2b cartwheel actions.mp4' }
  },
  intro7: {
    text:  'Blue draws a cat, and then a fish&hellip;',
    audio: 'Backwards5',
    figure: { video: '3a cartwheel actions.mp4' }
  },
  intro8: {
    text:  '&hellip;and Orange draws a fish, and then a cat!',
    audio: 'Backwards6',
    figure: { video: '3b cartwheel actions.mp4' }
  },
  intro9: {
    text:  'Let&rsquo;s play a game now with Blue and Orange!',
    audio: 'Game start',
    figure: { images: ['monkeyA-hat.png', 'monkeyB-hat.png'] }
  },

  /* ---- the pictures (2022: monkey_instructions2) ------------------------ */

  pictures: {
    text:  'Look, Blue and Orange have some pictures!',
    audio: 'Instructions1',
    figure: { board: 'color' }
  },

  /* ---- forward training (2022: monkey_instructions3, 4) ---------------- */

  fwd_intro: {
    text:  'Now, Blue will tap 2 pictures!<br>Let&rsquo;s see which pictures he will tap!',
    audio: 'Instructions3',
    figure: { board: 'grey' }
  },
  fwd_again: {
    text:  'Let&rsquo;s do that again!<br>Get ready for Blue to tap the pictures!',
    audio: 'Again get ready',
    figure: { board: 'grey' }
  },

  /* ---- backward demonstration (2022: 5a, 5b, 6, 7b) -------------------- */

  bwd_intro_video: {
    text:  'Now Orange will copy Blue, <i><b>backwards</b></i>!',
    audio: 'Now backwards',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  bwd_blue_first: {
    text:  'First, Blue taps 2 pictures&hellip;',
    audio: 'Backwards practice 1',
    figure: { board: 'grey' }
  },
  bwd_orange_now: {
    text:  'And now, Orange taps them <i><b>backwards</b></i>!&hellip;',
    audio: 'Practice backwards 2',
    figure: { board: 'grey' }
  },
  bwd_again: {
    text:  'Let&rsquo;s do that again!<br>First, Blue taps 2 pictures&hellip;',
    audio: 'Practice backwards 3',
    figure: { board: 'grey' }
  },

  /* ---- child's turn, span 2 (2022: 8a, 8b, 9a) ------------------------- */

  your_turn_video: {
    text:  'Now it&rsquo;s your turn!<br>Can you copy Blue <i><b>backwards</b></i>?',
    audio: 'Test instructions 1',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  practice_blue_first: {
    text:  'Let&rsquo;s practice!<br>First, Blue taps 2 pictures&hellip;',
    audio: 'Test instructions 2',
    figure: { board: 'grey' }
  },
  test2_intro_video: {
    text:  'Alright! Let&rsquo;s copy Blue backwards again!<br>Get ready!',
    audio: 'Test instructions 4',
    figure: { video: '1 cartwheel actions.mp4' }
  },

  /* ---- span 3 (2022: 10a, 10b, 11, 12a, 12b) --------------------------- */

  span3_intro_video: {
    text:  'Now, Blue will tap 3 pictures!<br>Let&rsquo;s practice with Orange!',
    audio: 'Intro 3 pictures',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  span3_ready: {
    text:  'Get ready! Blue will tap 3 pictures&hellip;',
    audio: 'Practice 3 pictures',
    figure: { board: 'grey' }
  },
  span3_again: {
    text:  'Let&rsquo;s do that again!<br>First, Blue taps 3 pictures&hellip;',
    audio: 'Practice 3b',
    figure: { board: 'grey' }
  },
  span3_test_video: {
    text:  'Now it&rsquo;s your turn!<br>Can you copy Blue <i><b>backwards</b></i> again?',
    audio: 'Test 3 intro',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  span3_test_first: {
    text:  'First, Blue taps 3 pictures&hellip;',
    audio: 'Test 3 picturesb',
    figure: { board: 'grey' }
  },

  /* ---- span 4 (2022: 13a, 13b, 14, 14a) -------------------------------- */

  span4_intro_video: {
    text:  'Alright! Let&rsquo;s copy Blue <i><b>backwards</b></i> one more time!<br>' +
           'This time Blue will tap 4 pictures!',
    audio: 'Intro 4 pictures',
    figure: { video: '1 cartwheel actions.mp4' }
  },
  span4_ready: {
    text:  'Get ready! Blue will tap 4 pictures&hellip;',
    audio: 'Test 4a',
    figure: { board: 'grey' }
  },
  span4_again: {
    text:  'Let&rsquo;s do that again!<br>First, Blue taps 4 pictures&hellip;',
    audio: 'Test 4ba',
    figure: { board: 'grey' }
  },
  span4_last: {
    text:  'Let&rsquo;s do that one more time!<br>First, Blue taps 4 pictures&hellip;',
    audio: 'Test 4b',
    figure: { board: 'grey' }
  }
};

/* ---- in-trial prompts (spoken over the response board) ------------------ */

/* EVERY clip played from a trial must be declared here (or as an INSTR
   `audio`), because js/main.js derives the preload manifest from exactly
   these two sources. A clip name written inline in timeline.js will load
   as undefined and play silently. */
const TRIAL_AUDIO = {
  forward_response:     'Forwards_test',       // "Which pictures did Blue tap?"
  backward_response:    'Test instructions 3', // "Now, tap the pictures backwards!"
  familiarisation_intro:'Instructions2'        // "Tap the picture that's coloured in"
};

/* ==========================================================================
   Rendering
   ========================================================================== */

function renderFigure(figure) {
  if (!figure) return '';

  if (figure.video) {
    /* playsinline is the critical attribute: without it iOS Safari pulls
       every clip into its own fullscreen player and the study loses the
       page. The 2022 build had `controls autoplay muted loop` and no
       playsinline. We also drop `controls`, because children tap them. */
    return '<video class="mk-video" autoplay muted loop playsinline ' +
           'disablepictureinpicture preload="auto">' +
           '<source src="' + media(figure.video) + '" type="video/mp4">' +
           '</video>';
  }

  if (figure.images) {
    return '<div class="mk-figure-row">' +
      figure.images.map(src =>
        '<img class="mk-figure" src="' + media(src) + '" alt="">').join('') +
      '</div>';
  }

  if (figure.image) {
    return '<img class="mk-figure" src="' + media(figure.image) + '" alt="">';
  }

  if (figure.board) {
    const state = figure.board === 'color' ? 'color' : 'bw';
    const cells = CONFIG.PICS.map(pic =>
      '<div class="mk-cell"><img class="mk-tile" src="' +
      GridRender.tile(pic, state) + '" alt="' + pic + '"></div>').join('');
    return '<div class="mk-scene">' +
             '<img class="mk-monkey" src="' + media('monkeyA-hat.png') + '" alt="Blue">' +
             '<div class="mk-board">' + cells + '</div>' +
             '<img class="mk-monkey" src="' + media('monkeyB-hat-light.png') + '" alt="Orange">' +
           '</div>';
  }

  return '';
}

/* Build the HTML for one instruction page.

   Three zones, matching the task screens exactly: a fixed-height header, a
   flexible stage, and a fixed-height cue row. Combined with the pinned button
   group below, this puts the stage band in the SAME place on an instruction
   page as on a trial - so the grid does not jump between screens. */
function renderInstruction(id) {
  const page = INSTR[id];
  if (!page) throw new Error('Unknown instruction page: ' + id);
  const cue = (page.figure && page.figure.video) ? PARENT_CUE_VIDEO : PARENT_CUE;
  return '<div class="mk-instr">' +
           '<div class="mk-prompt">' + page.text + '</div>' +
           '<div class="mk-stage">' + renderFigure(page.figure) + '</div>' +
           '<div class="mk-cue-zone">' + cue + '</div>' +
         '</div>';
}
