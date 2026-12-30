/* ==========================================================================
   Monkey backward-span task - configuration
   All tunable parameters live here. Nothing else should hard-code a number,
   a path, or a URL.
   ========================================================================== */

const CONFIG = {

  /* ---- Where the media lives -------------------------------------------
     This project uses hosting option B: code on GitHub Pages, media on
     one.com. The media already lives at these paths (unchanged since 2022),
     so nothing needed re-uploading.

     IMPORTANT: this requires server/htaccess-for-media to be installed as
     .htaccess in the one.com media folder. Images and video load
     cross-origin without CORS, but the narration is preloaded through
     WebAudio (fetch + decodeAudioData), which is a real cross-origin
     request. Without that header every clip fails to decode and the game
     plays silently - the exact failure we rebuilt this to escape.

     To run against a local copy of the media instead, set 'media/'.        */
  MEDIA_BASE: 'https://julianagerard.com/UlsterU/media/',

  /* ---- Where the data goes ---------------------------------------------
     Must be https:// - a GitHub Pages site is https and browsers block
     mixed-content POSTs to http://                                          */
  SAVE_ENDPOINT: 'https://julianagerard.com/UlsterU/save_monkeys.php',

  /* Shared token, must match $EXPECTED_TOKEN in server/save_monkeys.php.
     This is visible in client source - it is a spam speed-bump, not a
     secret. Real protection is the sanitising + no-overwrite in the PHP.  */
  SAVE_TOKEN: 'mk-c953734e70ba282b9442baec',

  /* Set false while developing so you don't POST junk rows to the server. */
  SAVE_ENABLED: true,

  /* Save sessions that were abandoned part-way (the page closed before the
     end of the timeline). They arrive via the unload beacon and are written
     with a -partial suffix, so they can never be confused with a finished
     session. Keep true: knowing WHERE children stop is useful, and a partial
     session is still data you paid a family's time for. Set false to save
     only completed runs. */
  SAVE_PARTIAL_SESSIONS: true,

  /* Where participants land when they are finished. */
  COMPLETION_URL: null,   // e.g. a Prolific/SONA return link; null = stay put

  /* ---- The nine pictures ------------------------------------------------
     Order here IS the 3x3 grid reading order (top-left -> bottom-right).
     The board is built from the individual media/grid_images/ tiles, so this
     array alone determines where each picture sits. Reordering it moves the
     pictures on screen - which would break comparability with 2022, so don't,
     unless that is deliberately what you want.                             */
  PICS: ['moon', 'rose', 'fish', 'eye', 'cat', 'coat', 'fire', 'house', 'ice'],

  /* ---- Timing (ms) ------------------------------------------------------ */
  TIMING: {
    present_duration:   2000,  // how long each picture is highlighted (2022: 2000)
    present_gap:         250,  // blank gap between highlights (2022: 0)
    post_response_delay:1000,  // pause after the final tap (2022 plugin: 1000)
    feedback_duration:   800,  // how long a wrong picture stays red
    correct_hold:        600,  // how long a correct picture shows before advancing

    /* Dead period after a response board appears, during which taps are
       ignored. jsPsych's own button plugins call this `enable_button_after`.
       It exists for the excited-five-year-old problem: a child who is already
       tapping as the board renders, or whose last tap of the previous screen
       carries over. Response times are measured from the END of this window
       - i.e. from the moment tapping actually became possible.            */
    response_lockout:    400
  },

  /* ---- Training error handling -----------------------------------------
     2026 change, per Juliana: in TRAINING an incorrect tap no longer ends
     the item. The child retries until correct.
       - after HINT_AFTER wrong attempts, the correct picture colours in
       - after MAX_ATTEMPTS wrong attempts, we colour it, name it, and move
         on, logging timed_out so the item is identifiable in analysis
     TEST trials are unchanged from 2022: no correctness feedback at all.  */
  TRAINING: {
    hint_after:   2,
    max_attempts: 4
  },

  /* ---- Trial structure (mirrors the 2022 timeline exactly) -------------- */
  STRUCTURE: {
    forward_practice_trials:  3,  // span 2, forward recall, with feedback
    backward_demo_trials:     3,  // span 2, Orange demonstrates - child watches
    backward_practice_trials: 3,  // span 2, backward recall, with feedback
    span3_demo_trials:        2,  // span 3, Orange demonstrates
    test_trials_per_span:     4,  // span 2, 3 and 4 -> 12 scored trials
    spans:                 [2, 3, 4]
  },

  /* ---- Behaviour -------------------------------------------------------- */
  /* The 2022 version forced fullscreen, which is absent on iPhone Safari and
     unreliable on iPadOS - a prime suspect for the iPad failure. We now ask
     for it only where supported and never block on it.                     */
  USE_FULLSCREEN_WHERE_SUPPORTED: true,

  /* The task needs a tablet or phone. true = on a computer, show a notice and
     a QR code (which keeps ?subject=...) instead of the game.             */
  REQUIRE_TOUCHSCREEN: true,

  /* Subject ID is read from ?subject=... as in 2022 (the "autosubj" bit).
     If absent we generate one so a session is never unlabelled.           */
  SUBJECT_URL_PARAM: 'subject',

  DEBUG: false   // true = skip straight to the test blocks, log verbosely
};

/* Resolve a media path. Every media reference in the codebase goes through
   this, which is what makes MEDIA_BASE a genuine one-line switch.
   encodeURI (not encodeURIComponent) so that '/' survives but the spaces in
   filenames like "Test instructions 1.mp3" are escaped properly - the 2022
   code hand-wrote %20 in some places and not others, which is exactly the
   sort of thing that 404s on a case- and space-sensitive server.          */
function media(path) {
  return CONFIG.MEDIA_BASE + encodeURI(path);
}
