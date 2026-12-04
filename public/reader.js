'use strict';
document.querySelectorAll('[data-auto-submit]').forEach(select => select.addEventListener('change', () => select.form.requestSubmit()));
const refresh = document.getElementById('refresh');
const badge = document.getElementById('freshness');
function showVerified() {
  const stamp = badge.querySelector('time');
  badge.dataset.mode = 'VERIFIED SNAPSHOT';
  badge.classList.remove('live');
  badge.querySelector('span').replaceChildren('VERIFIED SNAPSHOT ', stamp);
}
if (badge.dataset.mode === 'LIVE') {
  const expires = Date.parse(badge.querySelector('time').dateTime) + 15 * 60_000;
  setTimeout(showVerified, Math.max(0, expires - Date.now()));
}
refresh.addEventListener('click', async () => {
  refresh.disabled = true;
  showVerified();
  refresh.querySelector('span').textContent = 'Refreshing…';
  const message = document.getElementById('refresh-msg');
  message.className = 'fallback';
  message.textContent = 'Checking CoinGecko and GeckoTerminal. The verified edition stays available while the providers respond.';
  try {
    const response = await fetch('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    if (!response.ok) throw new Error();
    await response.json();
    location.reload();
  } catch {
    refresh.querySelector('span').textContent = 'Retry refresh';
    message.textContent = 'Connection unavailable. Showing the verified edition already on this page.';
    refresh.disabled = false;
  }
});
const embed = document.getElementById('embed-code');
if (embed) {
  const parsed = new DOMParser().parseFromString(embed.value, 'text/html').querySelector('iframe');
  parsed.src = location.origin + '/embed/' + embed.dataset.chart;
  embed.value = parsed.outerHTML;
}
document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const field = document.getElementById(button.dataset.copy);
  const status = document.getElementById('copy-status');
  try {
    if (field.dataset.format === 'substack' && navigator.clipboard?.write && window.ClipboardItem) {
      const html = new DOMParser().parseFromString(field.value, 'text/html').body;
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html.innerHTML], { type: 'text/html' }),
        'text/plain': new Blob([html.textContent], { type: 'text/plain' })
      })]);
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(field.value);
    } else {
      field.select();
      if (!document.execCommand('copy')) throw new Error();
    }
    status.textContent = button.dataset.copy === 'embed-code' ? 'Embed code copied.' : 'Research report copied.';
  } catch {
    field.focus(); field.select();
    status.textContent = 'Text selected. Use your device’s Copy command.';
  }
}));
