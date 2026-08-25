/* ==========================================================================
   Audio engine
   --------------------------------------------------------------------------
   The 2022 build had THREE competing audio mechanisms fighting each other
   and iOS at the same time:
       1. WebAudio buffers  (playAudio)
       2. dynamically created <audio> elements  (playAudio2)
       3. inline <audio autoplay> tags inside stimulus HTML strings
   plus a hacked "audio-safari-init" plugin. Most .play() calls fired from
   on_finish handlers and stimulus functions - i.e. NOT inside a user
   gesture - so iOS silently refused them, and the game played in silence.

   This replaces all of it with one WebAudio graph that is unlocked exactly
   once, from a real touch, and then preloaded so every later cue is
   gesture-free and sample-accurate.
   ========================================================================== */

const Audio2026 = (function () {

  let ctx = null;
  const buffers = new Map();   // name -> AudioBuffer
  let current = null;          // currently playing BufferSourceNode
  let unlocked = false;
  let useFallback = false;     // true if WebAudio is unavailable entirely

  function getCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { useFallback = true; return null; }
    ctx = new AC();
    return ctx;
  }

  /* Decode with support for both the promise form and Safari's older
     callback-only form of decodeAudioData. */
  function decode(arrayBuffer) {
    const c = getCtx();
    if (!c) return Promise.reject(new Error('no AudioContext'));
    try {
      const p = c.decodeAudioData(arrayBuffer);
      if (p && typeof p.then === 'function') return p;
    } catch (e) { /* fall through to callback form */ }
    return new Promise((resolve, reject) => {
      c.decodeAudioData(arrayBuffer, resolve, reject);
    });
  }

  /* ---- Unlock -----------------------------------------------------------
     MUST be called synchronously from inside a real user gesture handler
     (touchend / click). Plays a one-sample silent buffer, which is what
     actually flips iOS out of its blocked state.                          */
  function unlock() {
    const c = getCtx();
    if (!c) return Promise.resolve(false);
    if (c.state === 'suspended') c.resume();
    if (!unlocked) {
      try {
        const src = c.createBufferSource();
        src.buffer = c.createBuffer(1, 1, 22050);
        src.connect(c.destination);
        src.start(0);
        unlocked = true;
      } catch (e) {
        console.warn('[audio] unlock failed', e);
      }
    }
    return Promise.resolve(c.state === 'running');
  }

  /* iOS suspends the context when the tab backgrounds or the device sleeps.
     Without this the game goes permanently silent after a phone call or a
     parent switching apps - which is a very plausible cause of "it stopped
     working halfway through" reports. */
  function watchdog() {
    const resume = () => { if (ctx && ctx.state === 'suspended') ctx.resume(); };
    document.addEventListener('visibilitychange', resume);
    document.addEventListener('touchend', resume, { passive: true });
    document.addEventListener('pointerdown', resume, { passive: true });
  }

  /* ---- Preload ----------------------------------------------------------
     Fetches and decodes every clip up front. Returns a report rather than
     rejecting, so one missing file cannot take the whole study down - the
     2022 build would just play nothing and give no clue why.              */
  function preload(entries, onProgress) {
    const total = entries.length;
    let done = 0;
    const failed = [];

    return Promise.all(entries.map(({ name, url }) =>
      fetch(url, { mode: 'cors' })
        .then(r => {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.arrayBuffer();
        })
        .then(decode)
        .then(buf => { buffers.set(name, buf); })
        .catch(err => { failed.push({ name, url, error: String(err) }); })
        .then(() => {
          done += 1;
          if (onProgress) onProgress(done, total);
        })
    )).then(() => ({ loaded: buffers.size, total, failed }));
  }

  /* ---- Playback ---------------------------------------------------------
     Returns a promise that resolves when the clip finishes, so callers can
     sequence narration against animation without magic-number timeouts.  */
  function play(name, { interrupt = true } = {}) {
    if (interrupt) stop();

    const buf = buffers.get(name);
    const c = getCtx();

    if (!buf || !c) {
      /* Always warn, not just in DEBUG. A clip that was never preloaded plays
         silently and is otherwise invisible - which is how 'Instructions2'
         went missing: it was named inline in timeline.js instead of being
         declared in TRIAL_AUDIO, so the derived manifest never saw it. */
      console.warn('[audio] no buffer for "' + name + '" - it is missing from ' +
                   'the preload manifest (declare it in TRIAL_AUDIO or as an ' +
                   'INSTR audio) or it failed to load.');
      return Promise.resolve(false);
    }
    if (c.state === 'suspended') c.resume();

    return new Promise(resolve => {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.onended = () => { if (current === src) current = null; resolve(true); };
      src.start(0);
      current = src;
    });
  }

  function stop() {
    if (current) {
      try { current.stop(0); } catch (e) { /* already stopped */ }
      current = null;
    }
  }

  function has(name) { return buffers.has(name); }
  function isUnlocked() { return unlocked && ctx && ctx.state === 'running'; }
  function state() { return ctx ? ctx.state : (useFallback ? 'unsupported' : 'uninitialised'); }

  return { unlock, watchdog, preload, play, stop, has, isUnlocked, state };
})();
