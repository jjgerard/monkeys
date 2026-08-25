<?php
/* ==========================================================================
   save_monkeys.php  -  data endpoint for the monkey backward-span task
   --------------------------------------------------------------------------
   Replaces write_data_dogs.php, which was:

       $name = "data/dog_csvs/".$post_data['filename'].".csv";
       file_put_contents($name, $data);

   Four problems with that, all fixed here:

     1. PATH TRAVERSAL. 'filename' came straight from the client and went
        straight into a filesystem path. A filename of "../../something"
        wrote outside the data directory.
     2. SILENT OVERWRITE. No existence check. A repeated subject ID, or a
        participant who reloaded and finished twice, destroyed the earlier
        file with no trace. THIS IS THE ONE THAT COSTS YOU DATA.
     3. SILENT FAILURE. file_put_contents returns false on a permissions or
        disk error and nothing checked it. The client redirected to the
        "you're done" image either way, so a lost session looked identical
        to a saved one.
     4. NO CORS. Would reject a POST from a GitHub Pages origin outright.

   Install: upload to your one.com web root (alongside index.php etc.), then
   create the data directory and make it writable but NOT web-readable:

       mkdir -p data/monkey_csvs
       chmod 755 data/monkey_csvs
       printf 'Deny from all\n' > data/monkey_csvs/.htaccess

   Then set SAVE_ENDPOINT and SAVE_TOKEN in js/config.js to match.
   ========================================================================== */

/* ---- settings ----------------------------------------------------------- */

$DATA_DIR = __DIR__ . '/data/monkey_csvs';

/* Must match CONFIG.SAVE_TOKEN in js/config.js. This is visible in the page
   source - it is a speed-bump against drive-by junk, not a secret. The real
   protection is the sanitising and the no-overwrite rule below.            */
$EXPECTED_TOKEN = 'mk-c953734e70ba282b9442baec';

/* Origins allowed to POST here. Add your GitHub Pages origin.
   Use '*' only if you are comfortable with anyone posting.                 */
$ALLOWED_ORIGINS = array(
  'https://julianagerard.com',
  'https://jjgerard.github.io',
);

$MAX_BYTES = 5 * 1024 * 1024;   /* 5 MB - a session is ~100 KB */

/* ---- CORS ---------------------------------------------------------------- */

$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
if ($origin && in_array($origin, $ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function fail($code, $msg) {
    http_response_code($code);
    echo json_encode(array('ok' => false, 'error' => $msg));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST only');

/* ---- read + validate ------------------------------------------------------ */

$raw = file_get_contents('php://input');
if ($raw === false || $raw === '')        fail(400, 'empty body');
if (strlen($raw) > $MAX_BYTES)            fail(413, 'payload too large');

$post = json_decode($raw, true);
if (!is_array($post))                     fail(400, 'malformed JSON');

if (!isset($post['token']) || !hash_equals($EXPECTED_TOKEN, (string)$post['token'])) {
    fail(403, 'bad token');
}

$csv  = isset($post['csv'])  ? (string)$post['csv']  : '';
$json = isset($post['json']) ? (string)$post['json'] : '';
if ($csv === '' && $json === '')          fail(400, 'no data');

/* Browser interaction events (focus / blur / fullscreen). jsPsych keeps these
   in a separate collection that never reaches the CSV. Most sessions have
   none, so we only write a file when there is something to record - the
   presence of the file is itself the signal that a session was interrupted. */
$interactions = isset($post['interactions']) ? (string)$post['interactions'] : '';

/* ---- sanitise the subject id ---------------------------------------------
   Whitelist, not blacklist. basename() first so that any directory part is
   discarded before we even filter, then strip everything that is not a safe
   filename character. An empty result becomes 'unknown' rather than ''.   */

$subject = isset($post['subject']) ? (string)$post['subject'] : '';
$subject = basename($subject);
$subject = preg_replace('/[^A-Za-z0-9_-]/', '', $subject);
$subject = substr($subject, 0, 60);
if ($subject === '') $subject = 'unknown';

/* ---- write ---------------------------------------------------------------
   Never overwrite. If the name is taken, add -2, -3, ... so a duplicate ID
   or a repeat submission produces a SECOND file you can inspect, instead of
   quietly destroying the first.                                           */

if (!is_dir($DATA_DIR) && !@mkdir($DATA_DIR, 0755, true)) {
    fail(500, 'data directory missing and could not be created');
}
if (!is_writable($DATA_DIR)) fail(500, 'data directory not writable');

/* A session that did not reach the end of the timeline gets a -partial
   suffix. These arrive via the unload beacon when a page is closed early -
   worth keeping, because they tell you where children drop out, but they
   must never be mistaken for a finished run when you glob the folder. */
$complete = isset($post['complete']) ? (bool)$post['complete'] : true;

$stamp = gmdate('Ymd-His');
$base  = $stamp . '_' . $subject . ($complete ? '' : '-partial');

$suffix = '';
$n = 1;
while (file_exists($DATA_DIR . '/' . $base . $suffix . '.csv') ||
       file_exists($DATA_DIR . '/' . $base . $suffix . '.json')) {
    $n++;
    $suffix = '-' . $n;
    if ($n > 999) fail(500, 'too many collisions');
}
$base .= $suffix;

$written = array();

/* LOCK_EX so two simultaneous submissions cannot interleave. */
if ($csv !== '') {
    $p = $DATA_DIR . '/' . $base . '.csv';
    if (file_put_contents($p, $csv, LOCK_EX) === false) fail(500, 'write failed (csv)');
    $written[] = basename($p);
}
if ($json !== '') {
    $p = $DATA_DIR . '/' . $base . '.json';
    if (file_put_contents($p, $json, LOCK_EX) === false) fail(500, 'write failed (json)');
    $written[] = basename($p);
}
if ($interactions !== '' && $interactions !== '[]') {
    $p = $DATA_DIR . '/' . $base . '.interactions.json';
    if (file_put_contents($p, $interactions, LOCK_EX) === false) {
        fail(500, 'write failed (interactions)');
    }
    $written[] = basename($p);
}

/* One line per submission, so you can audit what arrived and when even if a
   file is later moved. */
$meta = isset($post['meta']) && is_array($post['meta']) ? $post['meta'] : array();
@file_put_contents(
    $DATA_DIR . '/_submissions.log',
    gmdate('c') . "\t" . $subject . "\t" .
    ($complete ? 'complete' : 'PARTIAL') . "\t" .
    (isset($meta['n_trials']) ? (int)$meta['n_trials'] : '?') . " trials\t" .
    (isset($meta['via']) ? $meta['via'] : '?') . "\t" .
    implode(',', $written) . "\t" .
    strlen($raw) . "B\t" . (isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '-') . "\n",
    FILE_APPEND | LOCK_EX
);

/* The client checks this. Reporting success honestly is the whole point. */
echo json_encode(array('ok' => true, 'files' => $written));
