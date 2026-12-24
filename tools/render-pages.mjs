// Prints every page of index.html to assets/pages/, for the 3D tome.
// Run it after changing any page's text or styling:
//   npm install --no-save puppeteer-core
//   node tools/render-pages.mjs [path to chrome]
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const root = resolve(import.meta.dirname, '..');
const chrome = process.argv[2] ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(existsSync);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  try {
    const body = await readFile(join(root, path === '/' ? 'index.html' : path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const browser = await puppeteer.launch({ executablePath: chrome });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1640, height: 1000, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${server.address().port}/?bake`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await mkdir(join(root, 'assets/pages'), { recursive: true });

  const shoot = (name, x) => page.screenshot({
    path: join(root, `assets/pages/${name}.webp`), type: 'webp', quality: 88, omitBackground: true, clip: { x, y: 0, width: 820, height: 1000 },
  });
  for (const id of await page.$$eval('.spread', spreads => spreads.map(spread => spread.id))) {
    await page.evaluate(id => document.querySelectorAll('.spread').forEach(spread => spread.classList.toggle('open', spread.id === id)), id);
    await page.evaluate(() => Promise.all([...document.images].map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); })));
    await shoot(`${id}-left`, 0);
    await shoot(`${id}-right`, 820);
    const spill = await page.$eval('.spread.open', spread => Math.max(...[...spread.querySelectorAll('.ink')].map(ink => ink.scrollHeight - ink.clientHeight)));
    console.log(id, spill > 0 ? `WARNING: ${spill}px of content does not fit on the page` : 'ok');
  }
  // Blank parchment, for the pages that riffle past
  await page.addStyleTag({ content: '.ink, .turn { visibility: hidden !important; }' });
  await shoot('blank-left', 0);
  await shoot('blank-right', 820);
} finally {
  await browser.close();
  server.close();
}
