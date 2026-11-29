/**
 * Records the README media from the production build.
 *
 *   npm run build && npm run capture
 *
 * Needs a Chromium-based browser and ffmpeg. The browser is taken from CHROME_PATH, then
 * /usr/bin/google-chrome, then whatever playwright-core can find by itself.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve(new URL('..', import.meta.url).pathname);
const media = resolve(root, 'docs/media');
const tmp = resolve(tmpdir(), 'eulerstick', 'capture');
const port = 4451;
const origin = `http://localhost:${port}/`;
const ffmpeg =
  process.env.FFMPEG_PATH ??
  (existsSync('/usr/local/bin/ffmpeg') ? '/usr/local/bin/ffmpeg' : 'ffmpeg');

const titleOf = (html) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';

async function launch() {
  const attempts = [
    process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH },
    existsSync('/usr/bin/google-chrome') && { executablePath: '/usr/bin/google-chrome' },
    { channel: 'chrome' },
    {},
  ].filter(Boolean);
  let lastError;
  for (const options of attempts) {
    try {
      return await chromium.launch({ ...options, args: ['--no-sandbox'] });
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`No usable browser found. Set CHROME_PATH.\n${lastError}`);
}

async function portInUse() {
  try {
    await fetch(origin);
    return true;
  } catch {
    return false;
  }
}

function startPreview() {
  // Vite is run directly, not through npx, so that killing this child stops the server.
  return spawn(
    process.execPath,
    [
      resolve(root, 'node_modules/vite/bin/vite.js'),
      'preview',
      '--port',
      String(port),
      '--strictPort',
    ],
    { cwd: root, stdio: 'ignore' },
  );
}

async function waitForServer(expected) {
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(origin);
      if (response.ok) {
        // Some other project on this port would otherwise be recorded without complaint.
        const served = titleOf(await response.text());
        if (served !== expected) {
          throw new Error(
            `Port ${port} serves "${served}", not "${expected}". Free the port and try again.`,
          );
        }
        return;
      }
    } catch (error) {
      if (String(error.message).startsWith('Port')) throw error;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Preview server did not start');
}

function frameDir(name) {
  const dir = resolve(tmp, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** ffmpeg wants frames of one size, so the clip is measured once and reused. */
async function clipOf(locator) {
  const box = await locator.boundingBox();
  return {
    x: Math.floor(box.x),
    y: Math.floor(box.y),
    width: Math.ceil(box.width),
    height: Math.ceil(box.height),
  };
}

function toGif(dir, output, { fps, width, colours = 64 }) {
  const filter =
    `fps=${fps},scale=${width}:-1:flags=lanczos,split[a][b];` +
    `[a]palettegen=max_colors=${colours}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
  const result = spawnSync(
    ffmpeg,
    [
      '-y',
      '-framerate',
      String(fps),
      '-i',
      resolve(dir, '%04d.png'),
      '-vf',
      filter,
      '-loop',
      '0',
      output,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  if (result.status !== 0) throw new Error(`ffmpeg failed:\n${result.stderr}`);
  return `${(statSync(output).size / 1e6).toFixed(2)} MB`;
}

const settle = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

const clockText = (page) => page.locator('#clock').textContent();
const finished = async (page) => (await clockText(page)).includes('finished');

/** Runs finished on the page's clock, which reads "Run 5 of 100,000" while run 5 is under way. */
const runsDone = async (page) =>
  Number((await page.locator('#clock b').first().textContent()).replace(/\D/g, '')) - 1;

/**
 * Opens the page with motion allowed, where it starts playing by itself, and brings it back
 * to zero runs, paused: restart, then pause before the first stick is due.
 */
async function openAtZero(context, query = '') {
  const page = await context.newPage();
  await page.goto(origin + query);
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press('r');
  await page.keyboard.press(' ');
  await settle(page);
  if ((await finished(page)) || (await runsDone(page)) !== 0) {
    throw new Error('Could not bring the page back to zero runs');
  }
  return page;
}

function shooter(page, dir, clip) {
  let frame = 0;
  const shoot = async (times = 1) => {
    for (let i = 0; i < times; i++) {
      const path = resolve(dir, `${String(frame++).padStart(4, '0')}.png`);
      await page.screenshot({ path, clip });
    }
  };
  return { shoot, count: () => frame };
}

if (!existsSync(resolve(root, 'dist/index.html'))) {
  throw new Error('dist/ is missing. Run "npm run build" first.');
}
const expectedTitle = titleOf(readFileSync(resolve(root, 'dist/index.html'), 'utf8'));
if (await portInUse()) {
  // Whatever answers there was not started here and is left running.
  await waitForServer(expectedTitle);
  throw new Error(`Port ${port} is already in use. Stop that server and try again.`);
}

const server = startPreview();
let browser;
try {
  await waitForServer(expectedTitle);
  browser = await launch();
  mkdirSync(media, { recursive: true });

  // Hero: the first ten runs stacked stick by stick with the page's own single-stick step,
  // so every frame is one stick further; then the page plays on by itself and is
  // photographed as it accelerates to the end. Narrow enough for the settings rail to fold
  // away, wide enough for the three lanes to stand side by side.
  {
    const context = await browser.newContext({
      viewport: { width: 900, height: 1500 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    });
    const page = await openAtZero(context);
    const dir = frameDir('hero');
    const { shoot, count } = shooter(page, dir, await clipOf(page.locator('#race-area')));
    await shoot(4);
    while ((await runsDone(page)) < 10) {
      const before = await runsDone(page);
      await page.keyboard.press('.');
      await settle(page);
      // A finished stack is held for a few frames, as it is when the page plays by itself.
      await shoot((await runsDone(page)) > before ? 3 : 1);
    }
    await page.keyboard.press(' ');
    for (let i = 0; i < 400 && !(await finished(page)); i++) {
      await page.waitForTimeout(60);
      await shoot();
    }
    await settle(page);
    await shoot(20);
    const size = toGif(dir, resolve(media, 'hero.gif'), { fps: 8, width: 800, colours: 48 });
    console.log(`hero.gif: ${count()} frames, ${size}`);
    await context.close();
  }

  // The lane-by-lane charts: run by run at first, then in batches of a thousand, then to
  // the end.
  {
    const context = await browser.newContext({
      viewport: { width: 1100, height: 1000 },
      deviceScaleFactor: 1,
      colorScheme: 'dark',
    });
    const page = await openAtZero(context);
    const grid = page.locator('#settle-grid');
    await grid.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await settle(page);
    const dir = frameDir('settle');
    const { shoot, count } = shooter(page, dir, await clipOf(grid));
    await shoot(3);
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('/');
      await settle(page);
      await shoot();
    }
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('k');
      await settle(page);
      await shoot(2);
    }
    await page.keyboard.press('s');
    for (let i = 0; i < 100 && !(await finished(page)); i++) await page.waitForTimeout(50);
    await settle(page);
    await shoot(16);
    const size = toGif(dir, resolve(media, 'settle.gif'), { fps: 10, width: 900, colours: 64 });
    console.log(`settle.gif: ${count()} frames, ${size}`);
    await context.close();
  }

  // Stills. With reduced motion the page computes straight to the end and shows the result.
  const still = async (colorScheme, query, shots) => {
    const context = await browser.newContext({
      viewport: { width: 1360, height: 900 },
      deviceScaleFactor: 1,
      colorScheme,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto(origin + query);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#clock').filter({ hasText: 'finished' }).waitFor({ timeout: 60000 });
    await page.waitForTimeout(300);
    await shots(page);
    await context.close();
  };
  await still('light', '', async (page) => {
    await page.locator('#stage').screenshot({ path: resolve(media, 'run-light.png') });
    await page.locator('#explorer').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page
      .locator('#explorer-status')
      .filter({ hasText: 'simulated points' })
      .waitFor({ timeout: 60000 });
    await page.locator('#explorer-zoom').click();
    await page.waitForTimeout(300);
    await page.locator('#explorer').screenshot({ path: resolve(media, 'explorer-light.png') });
  });
  await still('dark', '?a=u1&b=e0.5&c=f0.5&n=1000-1000-1000', async (page) => {
    await page.locator('#race-area').screenshot({ path: resolve(media, 'cuts-dark.png') });
  });
  await still('dark', '', async (page) => {
    await page.locator('#proof').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.locator('#proof-more').click();
    await page.locator('#proof-more').click();
    await page.waitForTimeout(300);
    await page.locator('#proof').screenshot({ path: resolve(media, 'proof-dark.png') });
  });
  console.log('run-light.png, explorer-light.png, cuts-dark.png, proof-dark.png');

  // Social preview: the SVG is drawn inside the app's own page so that it gets the same fonts.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 640 } });
    const page = await context.newPage();
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    const svg = readFileSync(resolve(media, 'social-preview.svg'), 'utf8');
    await page.evaluate((markup) => {
      document.body.innerHTML = markup;
      document.body.style.margin = '0';
      document.body.style.overflow = 'hidden';
    }, svg);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: resolve(media, 'social-preview.png') });
    await page.screenshot({ path: resolve(root, 'public/social-preview.png') });
    await context.close();
    console.log('social-preview.png');
  }
} finally {
  await browser?.close();
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
