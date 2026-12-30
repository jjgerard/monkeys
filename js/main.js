/* ==========================================================================
   Bootstrap
   --------------------------------------------------------------------------
   Flow:
     1. Show the welcome/consent card immediately (needs 2 images, nothing else)
     2. The parent's tap on "Start" is a REAL user gesture - we unlock WebAudio
        inside it. This single line is the difference between a game with sound
        and the silent one the 2022 build became on iOS.
     3. Preload every clip and tile, with a visible progress bar
     4. Hand over to jsPsych
   ========================================================================== */

/* ---- build the preload manifest from the content, not a hand-kept list ---
   The 2022 build had a hand-written `files = [...]` array of 32 MP3 names
   that had drifted out of sync with what the trials actually referenced
   (it still listed dog_intro.mp3 from a different study). Deriving it means
   it cannot drift.                                                        */

function audioManifest() {
  const items = [];

  /* the nine picture labels */
  CONFIG.PICS.forEach(pic => {
    items.push({ name: pic + '-color', url: media('mp3s/' + pic + '-color.mp3') });
  });

  /* error buzzer */
  items.push({ name: 'negativefeedback', url: media('mp3s/mp3/negativefeedback.mp3') });

  /* every clip named by an instruction page or an in-trial prompt */
  const narration = new Set();
  Object.keys(INSTR).forEach(k => { if (INSTR[k].audio) narration.add(INSTR[k].audio); });
  Object.keys(TRIAL_AUDIO).forEach(k => narration.add(TRIAL_AUDIO[k]));

  narration.forEach(name => {
    items.push({ name: name, url: media('monkey_mp3s/' + name + '.mp3') });
  });

  return items;
}

function imageManifest() {
  const items = [];
  CONFIG.PICS.forEach(pic => {
    ['bw', 'color', 'incorrect'].forEach(state => {
      items.push(GridRender.tile(pic, state));
    });
  });
  ['monkeyA-hat.png', 'monkeyB-hat.png',
   'monkeyA-hat-light.png', 'monkeyB-hat-light.png'].forEach(f => items.push(media(f)));
  return items;
}

function preloadImages(urls, onProgress) {
  let done = 0;
  const failed = [];
  return Promise.all(urls.map(url => new Promise(resolve => {
    const img = new Image();
    const finish = (ok) => {
      if (!ok) failed.push(url);
      done += 1;
      if (onProgress) onProgress(done, urls.length);
      resolve();
    };
    img.onload  = () => finish(true);
    img.onerror = () => finish(false);
    img.src = url;
  }))).then(() => ({ failed: failed }));
}

/* ---- saving -------------------------------------------------------------- */

function subjectId(jsPsych) {
  const fromUrl = jsPsych.data.getURLVariable(CONFIG.SUBJECT_URL_PARAM);
  if (fromUrl) return String(fromUrl).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
  /* Never leave a session unlabelled - the 2022 build would happily write a
     file called "undefined_wm.csv" if the subject parameter was missing. */
  return 'anon-' + Math.random().toString(36).slice(2, 10);
}

/* Has the session been written? Used by the unload beacon so a successful
   save is not duplicated. */
let saveCompleted = false;

/* Did the participant reach the end of the timeline? The unload beacon fires
   whenever the page goes away, which includes a child who wandered off after
   three trials. Those partial sessions are worth keeping - they tell you
   WHERE children drop out - but they must never be mistaken for a finished
   one, so this flag travels with the data and the server names the file
   accordingly. */
let experimentComplete = false;

function buildPayload(jsPsych, subject, via) {
  /* Interaction data is a SEPARATE collection in jsPsych - it is not part of
     jsPsych.data.get(), so it never appears in the CSV. It records focus,
     blur and fullscreen enter/exit events, which for child testing is the
     objective record of "the child tabbed away" or "a parent picked the
     tablet up mid-trial". Worth having when a session looks odd. */
  const interactions = jsPsych.data.getInteractionData();

  return JSON.stringify({
    token:    CONFIG.SAVE_TOKEN,
    subject:  subject,
    /* Both formats in one request: the CSV for the existing R workflow, the
       JSON so the nested per-attempt records are preserved losslessly. */
    csv:      jsPsych.data.get().csv(),
    json:     jsPsych.data.get().json(),
    interactions: interactions.count() ? interactions.json() : '',
    complete: experimentComplete,
    meta: {
      finished_at:  new Date().toISOString(),
      via:          via,                     // 'fetch' or 'beacon'
      complete:     experimentComplete,
      n_trials:     jsPsych.data.get().count(),
      n_test_trials: jsPsych.data.get().filter({ condition: 'test' }).count(),
      user_agent:   navigator.userAgent,
      screen:       screen.width + 'x' + screen.height,
      viewport:     window.innerWidth + 'x' + window.innerHeight,
      dpr:          window.devicePixelRatio,
      audio_state:  Audio2026.state(),
      n_interactions: interactions.count()
    }
  });
}

/* ---- unload safety net ---------------------------------------------------
   The docs warn against relying on on_finish alone: the page can be closed
   before the request completes, and with a parent holding a tablet that is a
   realistic way to lose a completed session. sendBeacon is designed for
   exactly this - the browser hands the request to the OS and lets the page
   die. It fires only if the normal save has not already succeeded.

   A duplicate is harmless: the PHP never overwrites, so a doubled submission
   produces a second file (…-2) rather than destroying the first, and meta.via
   tells you which route it took.                                           */

function installUnloadBeacon(jsPsych, subject) {
  const beacon = () => {
    if (saveCompleted || !CONFIG.SAVE_ENABLED) return;
    if (jsPsych.data.get().count() === 0) return;
    /* An abandoned session. Only ship it if the researcher wants partials. */
    if (!experimentComplete && !CONFIG.SAVE_PARTIAL_SESSIONS) return;
    try {
      const blob = new Blob([buildPayload(jsPsych, subject, 'beacon')],
                            { type: 'text/plain;charset=UTF-8' });
      navigator.sendBeacon(CONFIG.SAVE_ENDPOINT, blob);
    } catch (e) { /* nothing more we can do at this point */ }
  };

  /* pagehide is the reliable one on iOS Safari; visibilitychange catches the
     app-switch case where pagehide may not fire. */
  window.addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') beacon();
  });
}

function saveData(jsPsych, subject) {
  if (!CONFIG.SAVE_ENABLED) {
    console.info('[save] disabled (CONFIG.SAVE_ENABLED = false). Data kept in memory.');
    console.info(jsPsych.data.get().csv());
    return Promise.resolve({ ok: true, skipped: true });
  }

  const payload = buildPayload(jsPsych, subject, 'fetch');

  /* text/plain keeps this a CORS "simple request", so there is no preflight
     to configure when the page is on GitHub Pages and the PHP is on one.com. */
  return fetch(CONFIG.SAVE_ENDPOINT, {
    method:  'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body:    payload
  })
    .then(r => r.text().then(text => {
      if (r.ok) saveCompleted = true;      // stops the unload beacon duplicating
      return { ok: r.ok, status: r.status, body: text };
    }))
    .catch(err => ({ ok: false, status: 0, body: String(err) }));
}

/* ---- fullscreen -----------------------------------------------------------
   Never a gate. The 2022 build pushed a `fullscreen` TRIAL third in the
   timeline; the API is absent on iPhone Safari and unreliable on iPadOS, so
   the study could stall before it began.

   It must also be requested from INSIDE a user gesture - browsers reject it
   otherwise ("API can only be initiated by a user gesture"), which is why
   this is called from the Start button handler and not at jsPsych startup.
   If it fails for any reason we simply carry on windowed.                   */

function requestFullscreenIfPossible() {
  if (!CONFIG.USE_FULLSCREEN_WHERE_SUPPORTED) return;
  const el  = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;                       // iPhone Safari - expected, not an error
  try {
    const p = req.call(el);
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* continue windowed */ }
}

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/* Leaving fullscreen matters more than entering it. On a phone or tablet
   fullscreen hides ALL browser chrome - no address bar, no tabs, no back
   button - so a parent who reaches the end has no visible way out and has to
   know a system gesture. We exit automatically when the study finishes, and
   the completion screen also carries an explicit button in case the
   programmatic exit is refused. */
function exitFullscreenIfActive() {
  if (!isFullscreen()) return Promise.resolve(false);
  const fn = document.exitFullscreen || document.webkitExitFullscreen;
  if (!fn) return Promise.resolve(false);
  try {
    const p = fn.call(document);
    if (p && p.then) return p.then(() => true).catch(() => false);
    return Promise.resolve(true);
  } catch (e) {
    return Promise.resolve(false);
  }
}

/* Markup for the "leave fullscreen" control, shown only when it is needed. */
function exitFullscreenButtonHtml() {
  return isFullscreen()
    ? '<button id="mk-exit-fs" class="mk-btn mk-btn-ready">Exit full screen</button>'
    : '';
}

function wireExitFullscreenButton() {
  const b = document.getElementById('mk-exit-fs');
  if (!b) return;
  b.addEventListener('click', function () {
    exitFullscreenIfActive().then(() => { b.remove(); });
  });
}

/* ---- screens -------------------------------------------------------------- */

function showWelcome(onStart) {
  document.getElementById('mk-boot').innerHTML =
    '<div class="mk-instr">' +
      '<div class="mk-figure-row">' +
        '<img class="mk-figure" src="' + media('monkeyA-hat.png') + '" alt="Blue">' +
        '<img class="mk-figure" src="' + media('monkeyB-hat.png') + '" alt="Orange">' +
      '</div>' +
      '<h2 style="margin:0">Welcome to the Monkey game!</h2>' +
      '<p style="text-align:left;max-width:44em">In this online game your child will ' +
      'watch some animations with monkeys and tap pictures on the screen.</p>' +
      '<p style="text-align:left;max-width:44em">Each page has directions. Please tap ' +
      '<b>Next</b> when the directions have finished, but <b>let your child tap the ' +
      'pictures</b> without any hints.</p>' +
      '<p style="text-align:left;max-width:44em"><b>Please turn your sound on.</b> ' +
      'Some pictures and audio may take a moment to load.</p>' +
      '<button id="mk-start" class="mk-btn mk-btn-ready">Start the game</button>' +
    '</div>';

  const btn = document.getElementById('mk-start');

  /* The unlock MUST happen synchronously inside the gesture. pointerdown
     fires before click and is the earliest reliable hook on iOS. */
  btn.addEventListener('pointerdown', function () { Audio2026.unlock(); }, { once: true });
  btn.addEventListener('click', function () {
    Audio2026.unlock();
    requestFullscreenIfPossible();   // must also be inside the gesture
    onStart();
  }, { once: true });
}

function showLoading() {
  document.getElementById('mk-boot').innerHTML =
    '<div class="mk-loading">' +
      '<div>Loading the game&hellip;</div>' +
      '<div class="mk-bar"><div class="mk-bar-fill" id="mk-bar-fill"></div></div>' +
      '<div id="mk-load-note" style="font-size:0.8em;color:#666"></div>' +
    '</div>';
}

function setProgress(frac) {
  const el = document.getElementById('mk-bar-fill');
  if (el) el.style.width = Math.round(frac * 100) + '%';
}

/* ---- go ------------------------------------------------------------------- */

function start() {
  showLoading();
  Audio2026.watchdog();

  const audioItems = audioManifest();
  const imageItems = imageManifest();
  const total      = audioItems.length + imageItems.length;
  let   done       = 0;

  const bump = () => { done += 1; setProgress(done / total); };

  Promise.all([
    Audio2026.preload(audioItems, bump),
    preloadImages(imageItems, bump)
  ]).then(([audioReport, imageReport]) => {

    const problems = audioReport.failed.length + imageReport.failed.length;
    if (problems) {
      console.warn('[preload] ' + problems + ' asset(s) failed to load');
      console.warn('audio:',  audioReport.failed);
      console.warn('images:', imageReport.failed);
      const note = document.getElementById('mk-load-note');
      if (note) note.textContent = problems + ' file(s) could not be loaded.';
    }
    if (CONFIG.DEBUG) {
      console.info('[preload] audio', audioReport, 'images', imageReport);
      console.info('[audio] context state:', Audio2026.state());
    }

    runExperiment();
  });
}

function runExperiment() {
  const jsPsych = initJsPsych({
    display_element: 'jspsych-target',
    show_progress_bar: true,
    auto_update_progress_bar: true,

    on_finish: function () {
      /* Reached the end of the timeline - everything saved from here on is a
         complete session. Set before saveData so the flag is in the payload. */
      experimentComplete = true;

      /* Drop out of fullscreen the moment the study ends, BEFORE the final
         screen paints - otherwise the parent is left in a chromeless window
         with nothing to tap. Kept async-safe: whether or not it succeeds, the
         completion screen below still offers a manual button. */
      exitFullscreenIfActive();

      const subject = jsPsych.data.get().first(1).values()[0].subject_id;
      document.getElementById('jspsych-target').innerHTML =
        '<div class="mk-loading"><div>Sending your responses&hellip;</div>' +
        '<div class="mk-bar"><div class="mk-bar-fill" style="width:60%"></div></div></div>';

      saveData(jsPsych, subject).then(result => {
        const target = document.getElementById('jspsych-target');
        if (result.ok) {
          target.innerHTML =
            '<div class="mk-instr">' +
              '<h2>All done &mdash; thank you!</h2>' +
              '<div class="mk-figure-row">' +
                '<img class="mk-figure" src="' + media('monkeyA-hat.png') + '" alt="Blue">' +
                '<img class="mk-figure" src="' + media('monkeyB-hat.png') + '" alt="Orange">' +
              '</div>' +
              '<p>Your responses have been sent. You can close this page.</p>' +
              exitFullscreenButtonHtml() +
            '</div>';
          wireExitFullscreenButton();
          if (CONFIG.COMPLETION_URL) {
            setTimeout(() => { window.location = CONFIG.COMPLETION_URL; }, 2500);
          }
        } else {
          /* The 2022 build redirected to a "done" image regardless of whether
             the write succeeded, so a failed save looked identical to a good
             one. Here the parent is told, and the data is offered as a file
             so a session is never silently lost. */
          console.error('[save] failed', result);
          target.innerHTML =
            '<div class="mk-instr">' +
              '<h2>Almost there</h2>' +
              '<p class="mk-error">We could not send the responses automatically ' +
              '(' + (result.status || 'network error') + ').</p>' +
              '<p>Please tap below to save the file, and email it to the researcher.</p>' +
              '<button id="mk-download" class="mk-btn mk-btn-ready">Save responses</button>' +
              exitFullscreenButtonHtml() +
            '</div>';
          document.getElementById('mk-download').addEventListener('click', function () {
            jsPsych.data.get().localSave('csv', subject + '_monkeys.csv');
          });
          wireExitFullscreenButton();
        }
      });
    }
  });

  /* jsPsych 8 deliberately removed the global `jsPsych` object. We expose the
     instance under our own name so that (a) this can be debugged from a
     browser console during piloting, and (b) if a save ever fails, support
     can recover the session with
         __jsPsych.data.get().localSave('csv','recovered.csv')          */
  window.__jsPsych = jsPsych;

  const subject = subjectId(jsPsych);
  installUnloadBeacon(jsPsych, subject);

  jsPsych.data.addProperties({
    subject_id:  subject,
    task:        'monkeys_backward_span',
    version:     '2026.1',
    device_check: deviceCheck,
    started_at:  new Date().toISOString()
  });

  document.getElementById('mk-boot').style.display = 'none';
  document.getElementById('jspsych-target').style.display = 'block';

  jsPsych.run(buildTimeline(jsPsych));
}

document.addEventListener('DOMContentLoaded', function () {
  if (needsTouchscreen()) showTouchscreenNotice(document.getElementById('mk-boot'), 'Monkey game', () => showWelcome(start));
  else showWelcome(start);
});
