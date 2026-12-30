# Monkey Game — backward picture span (2026 rebuild)

A child-facing backward (reverse) span task. Nine pictures sit in a fixed 3×3
grid. Blue the monkey taps a sequence; Orange copies him **backwards**. The
child watches Blue, then taps the sequence back in reverse order.

Rebuild of the 2022 study used in
[Gerard et al., *Journal of Memory and Language* (2025)](https://www.sciencedirect.com/science/article/pii/S0749596X25000555),
which replicated the touchscreen span task in
[*Behavior Research Methods* (2015)](https://link.springer.com/article/10.3758/s13428-015-0607-y).

---

## Live

- **Game:** <https://jjgerard.github.io/monkeys/>
- **Repo:** <https://github.com/jjgerard/monkeys> (public; code only)
- **Media + data:** `julianagerard.com/UlsterU/`

> **Not yet playable end to end.** The site deploys and all images render, but
> every audio clip is currently blocked: the one.com media folder returns no
> `Access-Control-Allow-Origin` header, and narration is preloaded via
> WebAudio. Install `server/htaccess-for-media` as `.htaccess` in that folder
> to fix it. Verified live 2026-08-25: 11/11 images render, 0/9 clips decode.

---

## Device

The game needs a **tablet or phone**. On a computer it shows a notice with a QR code, which opens the same link (including the
`?subject=` ID) on a touchscreen. People whose computer has a touchscreen can click a link to start
anyway; the `device_check` column then says `computer_said_touchscreen`. To never show the notice, set
`REQUIRE_TOUCHSCREEN: false` in [`js/config.js`](js/config.js).

---

## Why this exists

The 2022 build (`monkeys_lookit_autosubj.html`, jsPsych 6.1) did not work on
iPad. Six independent causes:

| # | Problem | Fix |
|---|---|---|
| 1 | `type:'fullscreen'` ran 3rd in the timeline. The Fullscreen API is absent on iPhone Safari, unreliable on iPadOS — the study could stall before it began. | Requested opportunistically, never a gate. |
| 2 | Three competing audio mechanisms (WebAudio, dynamic `<audio>`, inline `<audio autoplay>`), most firing outside a user gesture, so iOS silently refused them. | One WebAudio graph, unlocked once from a real tap, fully preloaded. |
| 3 | Every size computed from `screen.height` — the *device* screen, not the visible viewport — then multiplied by `devicePixelRatio`. Grid drew larger than the screen. | All sizing in CSS via `dvh`/`dvw`, correct after rotation and toolbar collapse. |
| 4 | `<meta viewport>` used `height=device-width` (not a real property) and `initial-scale=0.95`. | Standard viewport with `viewport-fit=cover` + safe-area padding. |
| 5 | `<video>` had no `playsinline`, so iOS pulled clips into a fullscreen player. | `playsinline`, muted, looping, no `controls`. |
| 6 | Click handlers on wrapper `<div>`s, nine elements sharing `id="training"`, double-tap zoom active. | `pointerdown` on one board, unique IDs, `touch-action: manipulation`. |

### Two data problems in the 2022 build

Worth checking against your archived CSVs:

- In the forward-practice trials, `data.correct = 1` was assigned inside a
  **5000 ms** `jsPsych.pluginAPI.setTimeout`. The next trial's `end_trial()`
  calls `clearAllTimeouts()`, cancelling it. Incorrect responses got
  `correct = 0` immediately; **correct ones may have no value at all.**
- `write_data_dogs.php` did no existence check, so a repeated subject ID or a
  reload silently overwrote the earlier file — and never reported a failed
  write, so a lost session looked identical to a saved one.

---

## What changed in the procedure

**One deliberate change.** During **training**, an incorrect tap no longer ends
the item. The child retries until correct:

- wrong tap → red X + buzzer → tile reverts, same target
- after **2** wrong attempts → the correct picture colours in as a hint
- after **4** wrong attempts → correct picture shown and named, item logged as
  `n_timed_out` and the trial moves on, so nobody gets stuck

Tunable in [`js/config.js`](js/config.js) → `CONFIG.TRAINING`.

**Test trials are unchanged**: no correctness feedback, exactly as in 2022.

Everything else — trial counts, spans, sampling, narration, ordering — is a
faithful reproduction. **12 scored test trials** (4 each at span 2, 3, 4).

---

## Data

One row per trial. Scored trials have `condition: "test"`.

| Field | Meaning |
|---|---|
| `sequence` | pictures in the order Blue tapped them |
| `expected` | the order the child had to produce (reversed for backward) |
| `first_attempt` | the child's **first** tap at each position |
| `first_attempt_correct` | per-position boolean, first attempt only |
| `n_correct_first_attempt` | count correct on first attempt |
| `trial_correct` | **all** positions correct on first attempt |
| `responses` | every attempt at every position, with RT |
| `n_timed_out` | positions abandoned at the attempt cap (training only) |
| `rt_first` | RT of the first tap at each position |
| `pointer_type` | `touch`, `mouse` or `pen` (e.g. `mouse+touch` if a trial had both); each tap's own type is in `responses` |

> **`trial_correct` and `first_attempt_correct` are scored on first attempts
> only.** That is deliberate — it is the same measure as the 2022/JML dataset,
> so the new data stays comparable despite training now continuing to
> correction.

Saved as **both** CSV (for the existing R workflow) and JSON (lossless — the
nested `responses` survive intact) in a single request.

---

## Hosting

**Code on GitHub Pages, media and data on one.com.**

```
GitHub Pages  ──img/video/audio──>  julianagerard.com/UlsterU/media/
(this repo)   ──POST results─────>  julianagerard.com/UlsterU/save_monkeys.php
```

The media is **not in this repo** — it already lives on one.com at exactly the
paths the code expects, unchanged since 2022, so nothing needed re-uploading.
`media/` is kept locally (and gitignored) so you can develop offline by setting
`CONFIG.MEDIA_BASE = 'media/'`.

Because only code is published, the repo being public (which Pages requires on
a free account) exposes no artwork or voice recordings. Participant data never
touches GitHub.

### The one thing that will break if you skip it

`server/htaccess-for-media` **must** be installed as `.htaccess` in the one.com
media folder. Verified 2026-08-25: those files currently return **no**
`Access-Control-Allow-Origin` header.

`<img>`, `<video>` and `<audio src=…>` load cross-origin without CORS — but the
narration is preloaded through WebAudio (`fetch` + `decodeAudioData`), which is
a genuine cross-origin request. Without the header every clip fails to decode
and **the game plays silently** — precisely the failure this rebuild exists to
fix. The server is Apache, so `mod_headers` should apply it directly.

### Deploying

1. **Data endpoint** — upload `server/save_monkeys.php` to your one.com web
   root, then:
   ```
   mkdir -p data/monkey_csvs
   chmod 755 data/monkey_csvs
   printf 'Deny from all\n' > data/monkey_csvs/.htaccess
   ```
2. **Set the token** — pick a random string, put it in *both*
   `$EXPECTED_TOKEN` (PHP) and `CONFIG.SAVE_TOKEN` (`js/config.js`).
3. **Allow your origin** — add your Pages origin to `$ALLOWED_ORIGINS` in the PHP.
4. **Turn saving on** — `CONFIG.SAVE_ENABLED = true`.
5. **Install the media `.htaccess`** — see the section above. This is the step
   that silently breaks the audio if skipped.

Both ends must be **https** — Pages is https-only and browsers block
mixed-content POSTs.

### Participant links

Subject ID comes from the URL, as in 2022:

```
https://jjgerard.github.io/monkeys/?subject=ABC123
```

Missing `?subject=` produces `anon-xxxxxxxx` rather than the 2022 behaviour of
writing a file literally named `undefined_wm.csv`.

---

## Deploying an update mid-collection

`index.html` loads every script with a `?v=` stamp:

```html
<script src="js/timeline.js?v=2026.1.1"></script>
```

**Bump that version on every deploy that touches `js/` or `css/`.** GitHub
Pages caches aggressively, so without it a participant who opened the study
before your update keeps running the old JavaScript from cache — meaning two
children could complete different versions of the task on the same day. This
was observed for real during setup.

Before pushing, run the audio guard:

```bash
node tools/check-audio.js
```

It fails if any clip is played but never preloaded — the bug that made the
familiarisation screen silent on the first live deploy.

---

## Local development

```bash
python -m http.server 5199
```

Then open <http://localhost:5199/?subject=TEST01>. `CONFIG.SAVE_ENABLED` is
`false` by default, so nothing is POSTed; the CSV is dumped to the console.

Recover a session from the browser console at any point:

```js
__jsPsych.data.get().localSave('csv', 'recovered.csv')
```

---

## Layout

```
index.html                 shell + script load order
css/monkeys.css            all sizing (no JS measures anything)
js/config.js               every tunable: paths, timings, counts, endpoint
js/audio.js                WebAudio engine — unlock, preload, play
js/plugin-grid.js          grid-present / grid-respond / grid-explore
js/instructions.js         all narration text + figures, as data
js/timeline.js             block structure
js/main.js                 preload, boot, save
lib/                       jsPsych 8.3.0 + plugin, vendored
media/                     local copy only — gitignored, lives on one.com
server/save_monkeys.php    hardened data endpoint
server/htaccess-for-media  REQUIRED on one.com — see Hosting
```

jsPsych is **vendored, not CDN-linked**: a CDN outage mid-collection would take
the study down, and pinning the version keeps the build reproducible.

---

## Not yet verified

**This has not been tested on real iPadOS.** It has been verified in a
simulated iPad viewport — layout, audio unlock, tap handling, the retry/hint/cap
logic and the data shape all confirmed. But the iOS-specific behaviour this
rebuild exists to fix can only be truly confirmed on a physical iPad. Run it on
one before it goes near participants.
