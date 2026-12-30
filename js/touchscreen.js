/* The game needs a touchscreen. On a computer this shows a notice with a QR code that opens
   the same address, including ?subject=..., on a phone or tablet. There is no way to start
   the game from the notice. Set CONFIG.REQUIRE_TOUCHSCREEN to false to allow computers. */

const mouseOnly = window.matchMedia('(hover: hover) and (pointer: fine)');   // the main pointer is a mouse or trackpad

function needsTouchscreen() { return CONFIG.REQUIRE_TOUCHSCREEN && mouseOnly.matches; }

function showTouchscreenNotice(el, game) {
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
    '</div></div>';
  /* e.g. a laptop that folds into a tablet */
  mouseOnly.addEventListener('change', () => { if (!needsTouchscreen()) location.reload(); });
}
