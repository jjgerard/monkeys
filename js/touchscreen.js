/* The game needs a touchscreen. On a computer this shows a notice with a QR code that opens
   the same address, including ?subject=..., on a phone or tablet. "My computer has a
   touchscreen" starts the game anyway, and the data say so (device_check).
   Set CONFIG.REQUIRE_TOUCHSCREEN to false to never show the notice. */

const mouseOnly = window.matchMedia('(hover: hover) and (pointer: fine)');   // the main pointer is a mouse or trackpad

let deviceCheck = 'no_notice';   // 'computer_said_touchscreen' if the link was used

function needsTouchscreen() { return CONFIG.REQUIRE_TOUCHSCREEN && mouseOnly.matches; }

function showTouchscreenNotice(el, game, start) {
  const qr = qrcode(0, 'M');
  qr.addData(location.href);
  qr.make();
  el.innerHTML = '<div class="touch-notice"><div class="touch-box">' +
    '<div class="touch-callout">' +
      '<svg viewBox="0 0 92 60" aria-hidden="true"><rect x="2" y="4" width="62" height="46" rx="6" fill="#fff" stroke="#102a36" stroke-width="4"/>' +
      '<rect x="62" y="20" width="26" height="38" rx="5" fill="#fff" stroke="#102a36" stroke-width="4"/><path d="M27 43h12M72 52h6" stroke="#102a36" stroke-width="3" stroke-linecap="round"/></svg>' +
      '<div><strong>Please use a tablet or phone</strong><p>In the ' + game + ', your child taps pictures on the screen, so it needs a touchscreen.</p></div>' +
    '</div>' +
    '<div class="touch-scan">' + qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: 'QR code that opens the game' }) +
      '<p><b>Are you on a computer?</b> Scan this code with the camera on your tablet or phone to open the game there.</p></div>' +
    '<p class="touch-skip"><button type="button">My computer has a touchscreen</button></p>' +
    '</div></div>';
  /* e.g. a laptop that folds into a tablet */
  const recheck = () => { if (!needsTouchscreen()) location.reload(); };
  mouseOnly.addEventListener('change', recheck);
  el.querySelector('.touch-skip button').addEventListener('click', () => {
    mouseOnly.removeEventListener('change', recheck);   // never reload in the middle of a game
    deviceCheck = 'computer_said_touchscreen';
    el.innerHTML = '';
    start();
  });
}
