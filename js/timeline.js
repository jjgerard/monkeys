/* ==========================================================================
   Timeline construction
   --------------------------------------------------------------------------
   Structure is a faithful reproduction of the 2022 timeline:

     familiarisation   tap all 9 pictures to hear their names
     forward practice  3 x span-2, forward recall, with feedback
     backward demo     3 x span-2, Orange demonstrates (child watches)
     backward practice 3 x span-2, backward recall, with feedback
     TEST span 2       4 trials, no feedback
     span-3 demo       2 x span-3, Orange demonstrates
     TEST span 3       4 trials, no feedback
     TEST span 4       4 trials, no feedback
                       -> 12 scored test trials, as in the JML paper

   One deliberate 2026 change, and only one: during TRAINING an incorrect tap
   no longer ends the item. See CONFIG.TRAINING and plugin-grid.js.

   Every sequence is drawn without replacement from the nine pictures and
   generated HERE, at build time, then handed to both the presentation and
   the response trial as a parameter. In 2022 the sequence was accumulated
   into a module-level `pictures[]` array by one trial and read back by
   another, which is what made the trial code so fragile.
   ========================================================================== */

function buildTimeline(jsPsych) {

  const S  = CONFIG.STRUCTURE;
  const tl = [];

  /* draw a fresh sequence of n distinct pictures */
  const seq = (n) => jsPsych.randomization.sampleWithoutReplacement(CONFIG.PICS, n);

  /* ---- trial factories --------------------------------------------------- */

  function instr(id) {
    const page = INSTR[id];
    return {
      type: jsPsychHtmlButtonResponse,
      stimulus: renderInstruction(id),
      choices: ['Next &gt;'],
      data: { condition: 'instruction', page: id },
      on_load: function () { if (page.audio) Audio2026.play(page.audio); },
      on_finish: function () { Audio2026.stop(); }
    };
  }

  /* Blue (or Orange) taps a sequence; the child watches. */
  function present(sequence, order, monkey, condition) {
    return {
      type: jsPsychGridPresent,
      sequence: sequence,
      order: order || 'forward',
      monkey: monkey || 'left',
      condition: condition || 'present',
      prompt: ''
    };
  }

  /* The child taps the sequence back. */
  function respond(sequence, order, feedback, condition) {
    const isBackward = order === 'backward';
    return {
      type: jsPsychGridRespond,
      sequence: sequence,
      order: order,
      feedback: feedback,
      hint_after:   CONFIG.TRAINING.hint_after,
      max_attempts: CONFIG.TRAINING.max_attempts,
      monkey: isBackward ? 'right' : 'left',
      condition: condition,
      prompt: isBackward
        ? 'Now, tap the pictures <i><b>backwards</b></i>!'
        : 'Which pictures did Blue tap? Tap them now!',
      on_load: function () {
        Audio2026.play(isBackward ? TRIAL_AUDIO.backward_response
                                  : TRIAL_AUDIO.forward_response);
      }
    };
  }

  /* ---- 0. meet the monkeys (2022: monkey_instructions1, its 9 pages) -----
     Blue, then Orange, then the three cartwheel/apple/cat demonstrations of
     "Orange copies Blue backwards" - which is the entire cover story for
     reverse recall. Five of these nine pages are videos.                   */

  for (let i = 1; i <= 9; i++) {
    tl.push(instr('intro' + i));
  }

  /* ---- 1. familiarisation ------------------------------------------------ */

  tl.push(instr('pictures'));
  tl.push({
    type: jsPsychGridExplore,
    prompt: 'What pictures do they have?<br>' +
            'Tap the picture that&rsquo;s coloured in and listen!',
    intro_audio: TRIAL_AUDIO.familiarisation_intro
  });

  /* ---- 2. forward practice (span 2, feedback) ---------------------------- */

  for (let i = 0; i < S.forward_practice_trials; i++) {
    const s = seq(2);
    tl.push(instr(i === 0 ? 'fwd_intro' : 'fwd_again'));
    tl.push(present(s, 'forward', 'left', 'practice_forward_present'));
    tl.push(respond(s, 'forward', true, 'practice_forward'));
  }

  /* ---- 3. backward demonstration (child watches Orange) ------------------ */

  for (let i = 0; i < S.backward_demo_trials; i++) {
    const s = seq(2);
    if (i === 0) {
      tl.push(instr('bwd_intro_video'));
      tl.push(instr('bwd_blue_first'));
    } else {
      tl.push(instr('bwd_again'));
    }
    tl.push(present(s, 'forward',  'left',  'demo_forward'));
    tl.push(instr('bwd_orange_now'));
    tl.push(present(s, 'backward', 'right', 'demo_backward'));
  }

  /* ---- 4. backward practice (span 2, feedback) --------------------------- */

  for (let i = 0; i < S.backward_practice_trials; i++) {
    const s = seq(2);
    if (i === 0) {
      tl.push(instr('your_turn_video'));
      tl.push(instr('practice_blue_first'));
    } else {
      tl.push(instr('bwd_again'));
    }
    tl.push(present(s, 'forward', 'left', 'practice_backward_present'));
    tl.push(respond(s, 'backward', true, 'practice_backward'));
  }

  /* ---- 5. TEST, span 2 (no feedback) ------------------------------------- */

  for (let i = 0; i < S.test_trials_per_span; i++) {
    const s = seq(2);
    if (i === 0) {
      tl.push(instr('test2_intro_video'));
      tl.push(instr('bwd_blue_first'));
    } else {
      tl.push(instr('bwd_again'));
    }
    tl.push(present(s, 'forward', 'left', 'test_present'));
    tl.push(respond(s, 'backward', false, 'test'));
  }

  /* ---- 6. span-3 demonstration ------------------------------------------- */

  for (let i = 0; i < S.span3_demo_trials; i++) {
    const s = seq(3);
    if (i === 0) {
      tl.push(instr('span3_intro_video'));
      tl.push(instr('span3_ready'));
    } else {
      tl.push(instr('span3_again'));
    }
    tl.push(present(s, 'forward',  'left',  'demo_forward'));
    tl.push(instr('bwd_orange_now'));
    tl.push(present(s, 'backward', 'right', 'demo_backward'));
  }

  /* ---- 7. TEST, span 3 --------------------------------------------------- */

  for (let i = 0; i < S.test_trials_per_span; i++) {
    const s = seq(3);
    if (i === 0) {
      tl.push(instr('span3_test_video'));
      tl.push(instr('span3_test_first'));
    } else {
      tl.push(instr('span3_again'));
    }
    tl.push(present(s, 'forward', 'left', 'test_present'));
    tl.push(respond(s, 'backward', false, 'test'));
  }

  /* ---- 8. TEST, span 4 --------------------------------------------------- */

  for (let i = 0; i < S.test_trials_per_span; i++) {
    const s = seq(4);
    if (i === 0) {
      tl.push(instr('span4_intro_video'));
      tl.push(instr('span4_ready'));
    } else if (i === S.test_trials_per_span - 1) {
      tl.push(instr('span4_last'));
    } else {
      tl.push(instr('span4_again'));
    }
    tl.push(present(s, 'forward', 'left', 'test_present'));
    tl.push(respond(s, 'backward', false, 'test'));
  }

  /* ---- 9. done ----------------------------------------------------------- */

  tl.push({
    type: jsPsychHtmlButtonResponse,
    stimulus:
      '<div class="mk-instr">' +
        '<div>Thank you for playing with Blue and Orange!</div>' +
        '<div class="mk-figure-row">' +
          '<img class="mk-figure" src="' + media('monkeyA-hat.png') + '" alt="Blue">' +
          '<img class="mk-figure" src="' + media('monkeyB-hat.png') + '" alt="Orange">' +
        '</div>' +
        '<div class="mk-parent-cue">Parent: click &ldquo;Finish&rdquo; to send your responses</div>' +
      '</div>',
    choices: ['Finish'],
    data: { condition: 'complete' }
  });

  return tl;
}
