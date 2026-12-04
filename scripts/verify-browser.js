async (page) => {
  const origin = new URL(page.url()).origin;
  const errors = [], external = [], badResponses = [], failedRequests = [], pages = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (new URL(request.url()).origin !== origin) external.push(request.url()); });
  page.on('response', response => { if (response.status() >= 400) badResponses.push([response.status(), response.url()]); });
  page.on('requestfailed', request => failedRequests.push([request.url(), request.failure()?.errorText]));
  const check = (value, message) => { if (!value) throw new Error(message); };
  const visit = async (name, path) => {
    await page.waitForLoadState('networkidle');
    await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
    await page.waitForURL(origin + path);
    await page.waitForLoadState('load');
  };
  async function inspect(label, width) {
    await page.waitForLoadState('networkidle');
    const state = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth, headings: document.querySelectorAll('main h1').length,
      badge: document.querySelector('#freshness').dataset.mode
    }));
    check(state.headings === 1 && state.width <= width, label + ' overflows or lacks a heading');
    check(['LIVE', 'VERIFIED SNAPSHOT'].includes(state.badge), 'Missing data badge');
    pages.push([label, state.width, state.badge]);
  }
  for (const [device, width, height] of [['desktop', 1440, 960], ['mobile', 390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin, { waitUntil: 'load' });
    await inspect(device + '/executive', width);
    await page.screenshot({ path: 'output/playwright/' + device + '-executive.png' });
    await visit('Launchpad survival', '/survival');
    await inspect(device + '/survival', width);
    await page.screenshot({ path: 'output/playwright/' + device + '-survival.png' });
    await page.getByLabel('Trading venue').selectOption('pumpswap');
    await page.waitForURL(origin + '/survival?dex=pumpswap');
    check(await page.getByLabel('Trading venue').inputValue() === 'pumpswap', 'Venue filter');
    await visit('Narrative rotation', '/rotation');
    await inspect(device + '/rotation', width);
    await page.screenshot({ path: 'output/playwright/' + device + '-rotation.png' });
    await page.getByRole('link', { name: 'Velocity map' }).click();
    await page.getByRole('img', { name: 'Sector velocity quadrant', exact: false }).waitFor();
    await inspect(device + '/rotation-velocity', width);
    await visit('Treasury risk', '/treasury');
    await inspect(device + '/treasury', width);
    await page.screenshot({ path: 'output/playwright/' + device + '-treasury.png' });
    await page.getByLabel('Treasury asset').selectOption('bitcoin');
    await page.waitForURL(origin + '/treasury?asset=bitcoin');
    check((await page.locator('.margin-note h2').innerText()).includes('BTC'), 'Treasury filter');
    await visit('Writer’s studio', '/studio');
    await inspect(device + '/studio', width);
    await page.screenshot({ path: 'output/playwright/' + device + '-studio.png' });
    await page.getByRole('button', { name: 'Copy embed code' }).click();
    await page.getByRole('status').filter({ hasText: 'Embed code copied.' }).waitFor();
    check((await page.evaluate(() => navigator.clipboard.readText())).includes(origin + '/embed/survival'), 'Copy embed');
    await page.getByRole('button', { name: 'Copy Markdown report' }).click();
    await page.getByRole('status').filter({ hasText: 'Research report copied.' }).waitFor();
    check((await page.evaluate(() => navigator.clipboard.readText())).includes('## Corporate treasury risk'), 'Markdown copied');
    await page.waitForLoadState('networkidle');
    await page.getByRole('link', { name: 'Substack HTML', exact: true }).click();
    await page.getByRole('button', { name: 'Copy Substack HTML' }).click();
    await page.getByRole('status').filter({ hasText: 'Research report copied.' }).waitFor();
    const rich = await page.evaluate(async () => (await navigator.clipboard.read()).some(item => item.types.includes('text/html')));
    check(rich, 'Substack HTML clipboard');
    await page.waitForLoadState('networkidle');
    await page.getByRole('link', { name: 'X thread', exact: true }).click();
    check((await page.locator('#report-text').inputValue()).includes('5/5'), 'X export');
    for (const id of ['survival', 'rotation', 'treasury']) {
      await page.waitForLoadState('networkidle');
      await page.getByRole('link', { name: id, exact: true }).click();
      const frame = page.frameLocator('iframe.preview');
      await frame.getByRole('img').waitFor();
      const valid = await frame.locator('figure').evaluate(node =>
        node.querySelectorAll('svg title').length > 0 && node.querySelector('figcaption').textContent.trim().length > 0 &&
        node.ownerDocument.documentElement.scrollWidth <= node.ownerDocument.defaultView.innerWidth);
      check(valid, 'Embed structure and width: ' + id);
    }
    await page.waitForLoadState('networkidle');
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download', exact: true }).click();
    check((await download).suggestedFilename().endsWith('.txt'), 'Thread download');
  }
  check(!errors.length && !external.length && !badResponses.length && !failedRequests.length, JSON.stringify({ errors, external, badResponses, failedRequests }));
  return { pages, consoleErrors: errors.length, externalRequests: external.length, httpErrors: badResponses.length, failedRequests: failedRequests.length };
}
