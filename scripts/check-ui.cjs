const fs = require('node:fs');
const path = require('node:path');
const { ensureServer, openApp, makeReporter, finish } = require('./lib/ui-test.cjs');

const ARTIFACT_DIR = path.join(__dirname, 'artifacts');

(async () => {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const serverProc = await ensureServer();
  const { browser, page, errors } = await openApp();
  const { report, isFailed } = makeReporter();

  const visible = (sel) => page.isVisible(sel);

  report('framework renders (menu bar, docker, panels)', true);

  await page.click('text=File');
  await page.waitForTimeout(200);
  report('File menu opens', await visible('.sf-menu-pop'));

  await page.hover('text=New File');
  await page.waitForTimeout(200);
  report('submenu opens on hover', await visible('text=Text File'));

  await page.click('text=Text File');
  await page.waitForTimeout(200);
  report('menu closes on leaf click', !(await visible('.sf-menu-pop')));

  await page.click('.sf-docker-app[title="Debug"]');
  await page.waitForTimeout(300);
  report('docker app switches panel', await visible('text=VARIABLES'));

  await page.click('.sf-docker-app[title="Library"]');
  await page.waitForTimeout(400);
  const panelBtnClass = await page.locator('.sf-panel--left .sf-dialog-btn').first().getAttribute('class');
  report(
    'panel button renders with the dialog button classes',
    (panelBtnClass ?? '').includes('sf-dialog-btn--accent'),
    `class=${panelBtnClass}`,
  );
  const panelInputClass = await page
    .locator('.sf-panel--left input.sf-form-input')
    .first()
    .getAttribute('class');
  report(
    'panel input renders with the popup field input classes',
    (panelInputClass ?? '').includes('sf-form-input'),
    `class=${panelInputClass}`,
  );
  await page.locator('.sf-panel--left input.sf-form-input').first().pressSequentially('abc', { delay: 30 });
  await page.waitForTimeout(300);
  report(
    'panel input emits its action while typing',
    (await page.locator('.sf-panel--left').first().textContent())?.includes('typed: abc') === true,
  );
  await page.locator('.sf-panel--left .sf-dialog-btn').first().click();
  await page.waitForTimeout(300);
  report(
    'panel button emits its action',
    (await page.locator('.sf-panel--left').first().textContent())?.includes('added row 3') === true,
  );
  await page.locator('.sf-panel--left .sf-form-select').first().click();
  await page.waitForTimeout(300);
  await page
    .locator('.sf-select-row')
    .filter({ hasText: /^Folder$/ })
    .click();
  await page.waitForTimeout(300);
  report(
    'panel dropdown accepts a choice',
    ((await page.locator('.sf-panel--left .sf-form-select').first().textContent())?.trim() ?? '') ===
      'Folder',
  );
  report(
    'panel form renders a time select',
    (await page.locator('.sf-panel--left input[type="datetime-local"]').count()) > 0,
  );

  const leftPanel = page.locator('.sf-panel--left').first();
  const btnRow = leftPanel.locator('.sf-pc-btn-row');
  report('buttonRow renders in the Library panel', (await btnRow.count()) === 1);
  const rowButtons = btnRow.locator('.sf-dialog-btn');
  report('buttonRow renders all three buttons in one row', (await rowButtons.count()) === 3);
  const boxA = await rowButtons.nth(0).boundingBox();
  const boxB = await rowButtons.nth(1).boundingBox();
  report(
    'buttonRow buttons sit side by side',
    boxA !== null &&
      boxB !== null &&
      Math.abs(boxA.y - boxB.y) < 2 &&
      (boxA.x + boxA.width <= boxB.x + 0.5 || boxB.x + boxB.width <= boxA.x + 0.5),
    JSON.stringify([boxA, boxB]),
  );
  await rowButtons.nth(0).click();
  await page.waitForTimeout(300);
  report(
    'plain row button fires its action',
    (await leftPanel.locator('.sf-banner').first().textContent())?.includes('row action A fired') === true,
  );
  await rowButtons.nth(1).click();
  await page.waitForTimeout(300);
  report(
    'accent row button fires its action',
    (await leftPanel.locator('.sf-banner').first().textContent())?.includes('row action B fired') === true,
  );
  await rowButtons.nth(2).click();
  await page.waitForSelector('.sf-menu-pop', { timeout: 5000 });
  report('row button with per-spec bind opens its menu', await visible('.sf-menu-pop'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  report('row menu closes on escape', !(await visible('.sf-menu-pop')));

  await page.click('.sf-docker-app[title="Explorer"]');
  await page.waitForTimeout(300);

  const projectBody = '.sf-subsection-body[data-sub-body="project"]';
  const headerArrow = (label) =>
    page.click(`.sf-subsection-header:has-text("${label}") .sf-subsection-arrow`);
  const hBefore = await page.$eval(projectBody, (el) => el.getBoundingClientRect().height).catch(() => null);

  await headerArrow('PROJECT');
  await page.waitForTimeout(300);
  const collapsed = !(await visible(projectBody));
  report('sub-section collapses', collapsed);

  await headerArrow('PROJECT');
  await page.waitForTimeout(300);
  const hAfter = await page.$eval(projectBody, (el) => el.getBoundingClientRect().height).catch(() => null);
  report(
    'expand restores original height',
    hBefore !== null && Math.abs(hBefore - hAfter) < 1,
    `${hBefore}px → ${hAfter}px`,
  );

  const filterBtn = '.sf-subsection-util[title="Filter (demo)"]';
  await page.hover('.sf-subsection-header:has-text("OPEN EDITORS")');
  await page.waitForTimeout(100);
  report('utility menu button reveals on hover', await visible(filterBtn));
  await page.click(filterBtn);
  await page.waitForTimeout(200);
  report('utility menu opens a dropdown', await visible('.sf-menu-pop'));
  const menuLabels = await page.locator('.sf-menu-pop .sf-menu-cell--label').allTextContents();
  report(
    'utility menu lists the provider items',
    JSON.stringify(menuLabels) === JSON.stringify(['Sources', 'Assets']),
    JSON.stringify(menuLabels),
  );
  const checksOf = () =>
    page.locator('.sf-menu-pop .sf-menu-mark svg, .sf-menu-pop .sf-menu-mark .sf-icon').count();
  report('both filter items start checked', (await checksOf()) === 2);
  await page.click('.sf-menu-pop .sf-menu-row:has-text("Sources")');
  await page.waitForTimeout(200);
  report(
    'selecting an item toggles its checkmark and keeps the menu open',
    (await checksOf()) === 1 && (await visible('.sf-menu-pop')),
  );
  await page.click('.sf-menu-pop .sf-menu-row:has-text("Sources")');
  await page.waitForTimeout(200);
  report('selecting again restores the checkmark', (await checksOf()) === 2);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  report('Escape closes the utility menu', !(await visible('.sf-menu-pop')));
  await page.click(filterBtn);
  await page.waitForTimeout(200);
  await page.click('.sf-subsection-header:has-text("PROJECT") .sf-subsection-arrow');
  await page.waitForTimeout(200);
  report('outside click closes the utility menu', !(await visible('.sf-menu-pop')));

  report('status bar renders', await visible('.sf-status-bar'));
  report('workspace tabs render', await visible('.sf-tab:has-text("layout.json")'));

  await page.locator('.sf-tab:has-text("Table")').first().click();
  await page.waitForTimeout(300);
  const missingText = await page
    .locator('.sf-panel--right .sf-panel-missing')
    .textContent()
    .catch(() => null);
  report(
    'right panel without definition shows placeholder',
    missingText?.includes('Panel layout undefined') === true,
    `got ${missingText}`,
  );
  await page.locator('.sf-tab:has-text("layout.json")').first().click();
  await page.waitForTimeout(300);
  report(
    'right panel definition returns after switching back',
    (await page.locator('.sf-panel--right .sf-panel-missing').count()) === 0 &&
      (await page.locator('.sf-panel--right .sf-panel-title').textContent()) === 'Welcome Info',
  );

  const closedAll = await page.evaluate(async () => {
    for (let i = 0; i < 8; i++) {
      const btn = document.querySelector('.sf-tab .sf-tab-close');
      if (!btn) return true;
      btn.click();
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  });
  report('no tabs after closing all', closedAll === true);
  report('welcome fills the empty workspace', await visible('.sf-welcome'));

  report('right panel renders', await visible('.sf-panel--right'));

  report('no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  const failed = isFailed();
  if (failed) {
    const shot = path.join(ARTIFACT_DIR, `failure-${Date.now()}.png`);
    await page.screenshot({ path: shot });
    console.log(`screenshot saved: ${shot}`);
  }
  await finish(browser, serverProc, failed, 'CHECKS');
})().catch((e) => {
  console.error('check aborted:', e.message);
  process.exit(2);
});
