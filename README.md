# Monkey Game

A picture memory game for children, played on a tablet or phone. Blue the monkey
taps some pictures, and his friend Orange copies him **backwards**. Can your
child copy Blue backwards too?

**Play it:** <https://jjgerard.github.io/monkeys/>

Behind the game is a backward span task, a measure of working memory. It is the
2026 version of the monkey game used in
[Gerard et al., *Journal of Memory and Language* (2025)](https://www.sciencedirect.com/science/article/pii/S0749596X25000555),
which replicated the touchscreen span task in
[*Behavior Research Methods* (2015)](https://link.springer.com/article/10.3758/s13428-015-0607-y).

---

## How it works

Nine pictures sit in a 3×3 grid, always in the same places:

| | | |
|:---:|:---:|:---:|
| moon | rose | fish |
| eye | cat | coat |
| fire | house | ice |

1. **Blue taps.** Each picture he taps colours in for two seconds and its name is spoken.
2. **The child taps the same pictures in reverse order.** If Blue taps *moon, cat*,
   the answer is *cat, moon*.
3. **The sequences get longer,** from 2 pictures to 3 and then 4.

Sequences are drawn at random for each child, and no picture repeats within a
sequence. All the instructions are read aloud, so the child doesn't need to
read. A parent taps **Next** between pages, and the child does all the picture
tapping.

## What happens in a session

| Part | What the child does | Trials |
|---|---|:---:|
| Meet the monkeys | Watches Blue and Orange: Blue eats an apple and then a banana, Orange eats a banana and then an apple | – |
| Learn the pictures | Taps each picture to hear its name | – |
| Copy Blue | Taps 2 pictures in the **same** order | 3 |
| Watch Orange | Watches Orange tap 2 pictures backwards | 3 |
| Practise backwards | Taps 2 pictures backwards | 3 |
| **Test: 2 pictures** | Taps them backwards | **4** |
| Watch Orange | Watches Orange tap 3 pictures backwards | 2 |
| **Test: 3 pictures** | Taps them backwards | **4** |
| **Test: 4 pictures** | Taps them backwards | **4** |

That makes **12 scored test trials**.

**In practice, children get help.** A wrong tap turns the picture red with a
buzzer, and the child tries again. After 2 wrong taps the right picture colours
in as a hint. After 4, the game shows and names it, then moves on, so nobody
gets stuck.

**In the test, there is no right-or-wrong feedback.** Whichever picture the child
taps colours in and is named, and the game carries on.

---

## Running it with participants

Add a subject ID to the link:

```
https://jjgerard.github.io/monkeys/?subject=ABC123
```

Without one, the session is saved as `anon-` plus eight random characters.

- **Device:** a tablet or phone. On a computer, the game shows a QR code that
  opens the same link, subject ID included, on a touchscreen. If the computer has
  a touchscreen, a button starts the game anyway.
- **Sound:** on. The game depends on it.
- **Before collecting data:** play a full session on the kind of device you will
  use, and check that the file arrives. The game has been checked in a simulated
  iPad screen, but no test on a physical iPad has been recorded here.

At the end, the parent taps **Finish** to send the responses. If sending fails,
the game offers the responses as a file to save and email to the researcher.

---

## Data

Each session is saved as a CSV and a JSON file with one row per trial. The JSON
keeps the full detail of every tap. If the browser logged events such as the
child switching away from the game, they go in a separate `.interactions.json` file.

Files are never overwritten. A session that stopped early has `-partial` in its
file name.

Scored trials have `condition: "test"`.

| Field | Meaning |
|---|---|
| `subject_id` | the ID from the link |
| `span` | how many pictures were in the sequence |
| `sequence` | pictures in the order Blue tapped them |
| `expected` | the order the child should tap them |
| `first_attempt` | the child's first tap at each position |
| `first_attempt_correct` | whether each of those taps was right |
| `n_correct_first_attempt` | how many of those taps were right |
| `trial_correct` | whether all of them were right |
| `responses` | every tap at every position, with its time |
| `rt_first` | time of the first tap at each position, in ms from when the board became tappable |
| `n_timed_out` | positions where the game gave the answer (practice only) |
| `pointer_type` | `touch`, `mouse` or `pen`, or a mix such as `mouse+touch` |
| `device_check` | `computer_said_touchscreen` if the game was started from the computer notice, otherwise `no_notice` |

Scoring uses first attempts only, the same measure as in the 2025 paper. Practice
does differ from that version: children now retry after a wrong tap.

---

## Changing the game

| To change | Edit |
|---|---|
| Timings, number of trials, hints, where data is sent | [`js/config.js`](js/config.js) |
| What the instruction pages say and which clip plays | [`js/instructions.js`](js/instructions.js) |
| The order of the parts | [`js/timeline.js`](js/timeline.js) |
| How the grid behaves | [`js/plugin-grid.js`](js/plugin-grid.js) |
| Layout and sizes | [`css/monkeys.css`](css/monkeys.css) |

To run it on your own computer:

```bash
python -m http.server 5199
```

Then open <http://localhost:5199/?subject=TEST01>. **Set `SAVE_ENABLED: false` in
`js/config.js` first**, or your test sessions will be sent to the real data folder.
With saving off, the CSV is printed in the browser console instead.

**When you publish a change to `js/` or `css/`,** raise the `?v=` number on every
line that has one in `index.html`. Otherwise some participants may keep playing
the old version from their browser's cache.

`node tools/check-audio.js` checks that every clip, picture and video the game
uses is present. It needs a local copy of the `media/` folder.

---

## Hosting

The game is built with [jsPsych](https://www.jspsych.org/) 8.3.0, which is included in `lib/`.

| What | Where |
|---|---|
| Code | this repo, served by GitHub Pages |
| Pictures, videos and voice recordings | `julianagerard.com/UlsterU/media/` |
| Participant data | sent to `julianagerard.com/UlsterU/save_monkeys.php`, never stored on GitHub |

To host your own copy:

1. Put the media folder on your server, with
   [`server/htaccess-for-media`](server/htaccess-for-media) inside it, renamed to
   `.htaccess`. Without it, the game plays with no sound if the media and the
   code are on different sites.
2. Upload [`server/save_monkeys.php`](server/save_monkeys.php). Next to it, create
   the data folder and block web access to it:
   ```bash
   mkdir -p data/monkey_csvs
   chmod 755 data/monkey_csvs
   printf 'Deny from all\n' > data/monkey_csvs/.htaccess
   ```
3. In the PHP file, add your site to `$ALLOWED_ORIGINS` and set `$EXPECTED_TOKEN`
   to a random string.
4. In `js/config.js`, set `SAVE_TOKEN` to the same string, and point `MEDIA_BASE`
   and `SAVE_ENDPOINT` at your server. Both must be `https`.
