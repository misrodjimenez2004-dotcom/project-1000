export function populatePacket(dialog) {
  dialog.innerHTML = `
    <header class="panel-heading">
      <h2 id="notice-title">NOTICE OF IMPENDING ANNIHILATION</h2>
      <button type="button" class="control close-panel" data-close aria-label="Close Information Packet" autofocus>×</button>
    </header>
    <p>If you are reading this, you have likely already made several questionable decisions.</p>
    <p>A nuclear catastrophe will occur when the countdown reaches zero.</p>
    <p>The red button generates money. Unfortunately, each press also advances the countdown by one day.</p>
    <p>Time will continue passing regardless of your actions.</p>
    <p>Your objective is to accumulate $1,000,000 and purchase evacuation before the countdown expires.</p>
    <p>Additional income opportunities are available through the shop. Spend wisely.</p>
    <p>Good luck. You will need it.</p>
    <p>Information packet purchases are non-refundable.</p>
  `;
}
