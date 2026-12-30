/* ==========================================================================
   Grid plugins for the monkey backward-span task  (jsPsych 8)
   --------------------------------------------------------------------------
   Three plugins, one shared renderer:

     grid-present   Blue (or Orange) taps a sequence; the child watches.
                    order:'backward' makes this the "Orange copies backwards"
                    demonstration - it is the same plugin, reversed.
     grid-respond   The child taps the sequence back. Handles training
                    feedback, retry-until-correct, hinting and the attempt cap.
     grid-explore   Familiarisation: tap each coloured-in picture to hear its
                    name, all nine, then the parent continues.

   Design note. The 2022 build used ONE TRIAL PER TAP, coordinated through
   four module-level mutable counters (grid_count, click_counter, test_click,
   pictures[]) that were mutated from both on_finish handlers and inline DOM
   onclick attributes. That is where its data bugs came from. Here a whole
   sequence is one trial, all state is trial-local, and the sequence is passed
   in as a parameter - so nothing is shared between trials at all.
   ========================================================================== */

/* ---- shared renderer ---------------------------------------------------- */

const GridRender = {

  tile(pic, state) {                       // state: 'bw' | 'color' | 'incorrect'
    return media('grid_images/' + pic + '-' + state + '.png');
  },

  /* Build the 3x3 board. Every picture always occupies the same cell, in
     CONFIG.PICS reading order, matching the original artwork. */
  board(interactive) {
    const cells = CONFIG.PICS.map((pic, i) =>
      '<div class="mk-cell">' +
        '<img class="mk-tile" id="mk-tile-' + pic + '" data-pic="' + pic + '"' +
             ' data-index="' + i + '"' +
             ' src="' + GridRender.tile(pic, 'bw') + '" alt="' + pic + '"' +
             ' draggable="false">' +
      '</div>'
    ).join('');
    return '<div class="mk-board' + (interactive ? ' mk-board-live' : '') + '">' +
             cells +
           '</div>';
  },

  /* monkeys: which side is "active" (full colour) vs faded */
  scene(activeSide, interactive) {
    const left  = activeSide === 'left'  ? 'monkeyA-hat.png' : 'monkeyA-hat-light.png';
    const right = activeSide === 'right' ? 'monkeyB-hat.png' : 'monkeyB-hat-light.png';
    return '<div class="mk-scene">' +
             '<img class="mk-monkey" src="' + media(left)  + '" alt="Blue">' +
             GridRender.board(interactive) +
             '<img class="mk-monkey" src="' + media(right) + '" alt="Orange">' +
           '</div>';
  },

  set(root, pic, state) {
    const el = root.querySelector('#mk-tile-' + pic);
    if (el) el.src = GridRender.tile(pic, state);
  },

  reset(root) {
    CONFIG.PICS.forEach(p => GridRender.set(root, p, 'bw'));
  }
};

/* helper: the order the child must produce */
function expectedOrder(sequence, order) {
  return order === 'backward' ? sequence.slice().reverse() : sequence.slice();
}

/* ==========================================================================
   grid-present
   ========================================================================== */
var jsPsychGridPresent = (function (jspsych) {
  'use strict';

  const info = {
    name: 'grid-present',
    version: '1.0.0',
    parameters: {
      sequence:  { type: jspsych.ParameterType.STRING, array: true, default: undefined },
      order:     { type: jspsych.ParameterType.STRING, default: 'forward' },
      monkey:    { type: jspsych.ParameterType.STRING, default: 'left' },
      prompt:    { type: jspsych.ParameterType.HTML_STRING, default: '' },
      condition: { type: jspsych.ParameterType.STRING, default: 'present' }
    },
    data: {
      sequence:  { type: jspsych.ParameterType.STRING, array: true },
      shown:     { type: jspsych.ParameterType.STRING, array: true },
      order:     { type: jspsych.ParameterType.STRING },
      span:      { type: jspsych.ParameterType.INT },
      condition: { type: jspsych.ParameterType.STRING }
    }
  };

  class GridPresentPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {
      const shown = expectedOrder(trial.sequence, trial.order);

      /* The prompt and footer zones are ALWAYS emitted, even when empty. Every
         screen therefore has the same three rows - header / stage / footer -
         so the board lands in exactly the same place on every screen. */
      display_element.innerHTML =
        '<div class="mk-wrap">' +
          '<div class="mk-prompt">' + (trial.prompt || '') + '</div>' +
          GridRender.scene(trial.monkey, false) +
          '<div class="mk-foot"></div>' +
        '</div>';

      const root = display_element;
      const T = CONFIG.TIMING;
      let i = 0;

      const step = () => {
        if (i >= shown.length) {
          this.jsPsych.pluginAPI.setTimeout(
            () => this.finish(display_element, trial, shown), T.present_gap);
          return;
        }
        const pic = shown[i];
        GridRender.set(root, pic, 'color');
        Audio2026.play(pic + '-color');

        this.jsPsych.pluginAPI.setTimeout(() => {
          GridRender.set(root, pic, 'bw');
          i += 1;
          this.jsPsych.pluginAPI.setTimeout(step, T.present_gap);
        }, T.present_duration);
      };

      step();
    }

    finish(display_element, trial, shown) {
      Audio2026.stop();
      display_element.innerHTML = '';
      this.jsPsych.finishTrial({
        sequence:  trial.sequence,
        shown:     shown,
        order:     trial.order,
        span:      trial.sequence.length,
        condition: trial.condition
      });
    }
  }
  GridPresentPlugin.info = info;
  return GridPresentPlugin;
})(jsPsychModule);

/* ==========================================================================
   grid-respond
   ========================================================================== */
/* 'touch', 'mouse' or 'pen'; joined with + if a trial had more than one kind */
function pointerTypes(taps) {
  return [...new Set(taps.map(t => t.pointer_type).filter(Boolean))].sort().join('+');
}

var jsPsychGridRespond = (function (jspsych) {
  'use strict';

  const info = {
    name: 'grid-respond',
    version: '1.0.0',
    parameters: {
      sequence:     { type: jspsych.ParameterType.STRING, array: true, default: undefined },
      order:        { type: jspsych.ParameterType.STRING, default: 'backward' },
      /* feedback:true  -> TRAINING: buzzer, retry until correct, hint, cap
         feedback:false -> TEST: tile colours in, name plays, no correctness cue */
      feedback:     { type: jspsych.ParameterType.BOOL, default: false },
      hint_after:   { type: jspsych.ParameterType.INT,  default: 2 },
      max_attempts: { type: jspsych.ParameterType.INT,  default: 4 },
      monkey:       { type: jspsych.ParameterType.STRING, default: 'right' },
      prompt:       { type: jspsych.ParameterType.HTML_STRING, default: '' },
      condition:    { type: jspsych.ParameterType.STRING, default: 'test' }
    },
    data: {
      sequence:                { type: jspsych.ParameterType.STRING, array: true },
      expected:                { type: jspsych.ParameterType.STRING, array: true },
      order:                   { type: jspsych.ParameterType.STRING },
      span:                    { type: jspsych.ParameterType.INT },
      condition:               { type: jspsych.ParameterType.STRING },
      responses:               { type: jspsych.ParameterType.COMPLEX, array: true },
      first_attempt:           { type: jspsych.ParameterType.STRING, array: true },
      first_attempt_correct:   { type: jspsych.ParameterType.BOOL,   array: true },
      rt_first:                { type: jspsych.ParameterType.INT,    array: true },
      n_correct_first_attempt: { type: jspsych.ParameterType.INT },
      trial_correct:           { type: jspsych.ParameterType.BOOL },
      n_timed_out:             { type: jspsych.ParameterType.INT },
      pointer_type:            { type: jspsych.ParameterType.STRING },
      rt:                      { type: jspsych.ParameterType.INT }
    }
  };

  class GridRespondPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {
      const T        = CONFIG.TIMING;
      const expected = expectedOrder(trial.sequence, trial.order);
      const root     = display_element;
      const self     = this;

      /* ---- trial-local state (nothing module-level, nothing shared) ---- */
      let position = 0;      // which item of `expected` we are waiting for
      const attempts = [];   // attempts[position] = [ {pic, rt, correct, pointer_type}, ... ]
      const timedOut = [];   // positions abandoned after max_attempts
      let locked   = true;   // starts LOCKED - see the lockout below
      let t0       = performance.now();   // reset when the board goes live

      display_element.innerHTML =
        '<div class="mk-wrap">' +
          '<div class="mk-prompt">' + (trial.prompt || '') + '</div>' +
          GridRender.scene(trial.monkey, true) +
          '<div class="mk-foot">' +
            '<div class="mk-progress" id="mk-progress"></div>' +
          '</div>' +
        '</div>';

      const updateProgress = () => {
        const dots = expected.map((_, i) =>
          '<span class="mk-dot' + (i < position ? ' mk-dot-done' : '') + '"></span>'
        ).join('');
        const el = root.querySelector('#mk-progress');
        if (el) el.innerHTML = dots;
      };
      updateProgress();

      const board = root.querySelector('.mk-board');

      /* ---- opening lockout ----------------------------------------------
         Ignore taps for the first CONFIG.TIMING.response_lockout ms, then
         start the response clock. Without this, a tap already in flight as
         the board renders is recorded as a real (and absurdly fast) answer.
         Measuring rt from the unlock means an RT can never be smaller than
         a child could physically produce.                                  */
      board.classList.add('mk-board-locked');
      this.jsPsych.pluginAPI.setTimeout(() => {
        board.classList.remove('mk-board-locked');
        locked = false;
        t0 = performance.now();
      }, T.response_lockout);

      /* ---- finish -------------------------------------------------------- */
      const finish = () => {
        board.removeEventListener('pointerdown', onTap);
        Audio2026.stop();
        display_element.innerHTML = '';

        const firstAttempt        = expected.map((_, i) => attempts[i] ? attempts[i][0].pic : null);
        const firstAttemptCorrect = expected.map((_, i) => attempts[i] ? attempts[i][0].correct : false);
        const rtFirst             = expected.map((_, i) => attempts[i] ? attempts[i][0].rt : null);
        const nCorrect            = firstAttemptCorrect.filter(Boolean).length;

        self.jsPsych.finishTrial({
          sequence:  trial.sequence,
          expected:  expected,
          order:     trial.order,
          span:      trial.sequence.length,
          condition: trial.condition,

          responses:             attempts,
          first_attempt:         firstAttempt,
          first_attempt_correct: firstAttemptCorrect,
          rt_first:              rtFirst,

          /* The comparability fields. `trial_correct` scored on FIRST attempts
             is the 2022/JML measure, preserved even though training now
             continues to correction. */
          n_correct_first_attempt: nCorrect,
          trial_correct:           nCorrect === expected.length,
          n_timed_out:             timedOut.length,
          pointer_type:            pointerTypes(attempts.flat()),
          rt:                      Math.round(performance.now() - t0)
        });
      };

      /* ---- advance to the next item, or finish ------------------------- */
      const advance = () => {
        position += 1;
        updateProgress();
        if (position >= expected.length) {
          self.jsPsych.pluginAPI.setTimeout(finish, T.post_response_delay);
        } else {
          GridRender.reset(root);
          locked = false;
        }
      };

      /* ---- accept a correct (or test-phase) tap ------------------------ */
      const acceptTap = (pic) => {
        GridRender.set(root, pic, 'color');
        Audio2026.play(pic + '-color');
        self.jsPsych.pluginAPI.setTimeout(advance, T.correct_hold);
      };

      /* ---- wrong tap during TRAINING ----------------------------------- */
      const rejectTap = (pic, nAttempts) => {
        GridRender.set(root, pic, 'incorrect');
        Audio2026.play('negativefeedback');

        self.jsPsych.pluginAPI.setTimeout(() => {
          GridRender.set(root, pic, 'bw');

          if (nAttempts >= trial.max_attempts) {
            /* Attempt cap reached: show and name the correct picture, log it,
               and move on so a stuck child is never trapped. */
            timedOut.push(position);
            const target = expected[position];
            GridRender.set(root, target, 'color');
            Audio2026.play(target + '-color');
            self.jsPsych.pluginAPI.setTimeout(advance, T.correct_hold + 400);
            return;
          }

          if (nAttempts >= trial.hint_after) {
            /* Hint: colour in the target and leave it visible. */
            GridRender.set(root, expected[position], 'color');
          }
          locked = false;
        }, T.feedback_duration);
      };

      /* ---- tap handler -------------------------------------------------- */
      const onTap = (event) => {
        const img = event.target.closest('.mk-tile');
        if (!img || locked) return;
        event.preventDefault();

        locked = true;
        const pic     = img.dataset.pic;
        const rt      = Math.round(performance.now() - t0);
        const correct = pic === expected[position];

        if (!attempts[position]) attempts[position] = [];
        attempts[position].push({ pic: pic, rt: rt, correct: correct, pointer_type: event.pointerType });

        if (!trial.feedback) {
          /* TEST: no correctness information, exactly as in 2022. */
          acceptTap(pic);
        } else if (correct) {
          acceptTap(pic);
        } else {
          rejectTap(pic, attempts[position].length);
        }
      };

      board.addEventListener('pointerdown', onTap);
    }
  }
  GridRespondPlugin.info = info;
  return GridRespondPlugin;
})(jsPsychModule);

/* ==========================================================================
   grid-explore   (familiarisation - tap each coloured picture to hear it)
   ========================================================================== */
var jsPsychGridExplore = (function (jspsych) {
  'use strict';

  const info = {
    name: 'grid-explore',
    version: '1.0.0',
    parameters: {
      prompt:      { type: jspsych.ParameterType.HTML_STRING, default: '' },
      next_label:  { type: jspsych.ParameterType.STRING, default: 'Next &gt;' },
      intro_audio: { type: jspsych.ParameterType.STRING, default: null }
    },
    data: {
      condition: { type: jspsych.ParameterType.STRING },
      taps:      { type: jspsych.ParameterType.COMPLEX, array: true },
      pointer_type: { type: jspsych.ParameterType.STRING },
      rt:        { type: jspsych.ParameterType.INT }
    }
  };

  class GridExplorePlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {
      const T    = CONFIG.TIMING;
      const root = display_element;
      const self = this;
      const t0   = performance.now();

      let step   = 0;       // index into CONFIG.PICS - the currently lit target
      let locked = true;    // starts LOCKED - see the lockout below
      const taps = [];

      display_element.innerHTML =
        '<div class="mk-wrap">' +
          '<div class="mk-prompt">' + (trial.prompt || '') + '</div>' +
          GridRender.scene('left', true) +
          '<div class="mk-foot">' +
            '<div class="mk-footer">' +
              '<span class="mk-child-cue">Child: tap each of the pictures</span>' +
              '<button id="mk-next" class="mk-btn" disabled>' + trial.next_label + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      if (trial.intro_audio) Audio2026.play(trial.intro_audio);

      const light = () => {
        GridRender.reset(root);
        if (step < CONFIG.PICS.length) GridRender.set(root, CONFIG.PICS[step], 'color');
      };
      light();

      const board   = root.querySelector('.mk-board');
      const nextBtn = root.querySelector('#mk-next');

      /* same opening lockout as grid-respond */
      board.classList.add('mk-board-locked');
      self.jsPsych.pluginAPI.setTimeout(() => {
        board.classList.remove('mk-board-locked');
        locked = false;
      }, T.response_lockout);

      const onTap = (event) => {
        const img = event.target.closest('.mk-tile');
        if (!img || locked || step >= CONFIG.PICS.length) return;
        event.preventDefault();

        const pic     = img.dataset.pic;
        const target  = CONFIG.PICS[step];
        const correct = pic === target;
        taps.push({ pic: pic, target: target, correct: correct,
                    rt: Math.round(performance.now() - t0), pointer_type: event.pointerType });

        if (correct) {
          locked = true;
          Audio2026.play(pic + '-color');
          self.jsPsych.pluginAPI.setTimeout(() => {
            step += 1;
            light();
            locked = false;
            if (step >= CONFIG.PICS.length) {
              nextBtn.disabled = false;
              nextBtn.classList.add('mk-btn-ready');
              root.querySelector('.mk-child-cue').textContent =
                'Parent: click "Next" to continue';
            }
          }, T.correct_hold);
        } else {
          /* Wrong tap: buzz, flash, and let them try again. This already
             matched the 2022 familiarisation behaviour. */
          locked = true;
          GridRender.set(root, pic, 'incorrect');
          Audio2026.play('negativefeedback');
          self.jsPsych.pluginAPI.setTimeout(() => {
            GridRender.set(root, pic, 'bw');
            light();
            locked = false;
          }, T.feedback_duration);
        }
      };

      board.addEventListener('pointerdown', onTap);

      nextBtn.addEventListener('click', () => {
        board.removeEventListener('pointerdown', onTap);
        Audio2026.stop();
        display_element.innerHTML = '';
        self.jsPsych.finishTrial({
          condition: 'familiarisation',
          taps:      taps,
          pointer_type: pointerTypes(taps),
          rt:        Math.round(performance.now() - t0)
        });
      });
    }
  }
  GridExplorePlugin.info = info;
  return GridExplorePlugin;
})(jsPsychModule);
