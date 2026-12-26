import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, sep, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import axe from 'axe-core';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const output = mkdtempSync(join(tmpdir(), 'reijn-check-'));
const errors = new Set();
const check = (ok, message) => { if (!ok) errors.add(message); };
const files = dir => readdirSync(dir, {recursive:true});
const target = path => resolve(output, '.' + decodeURIComponent(path), path.endsWith('/') ? 'index.html' : '');
const types = {'.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.webp':'image/webp', '.svg':'image/svg+xml', '.html':'text/html; charset=utf-8'};
const server = createServer((req, res) => {
  try {
    const file = target(new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(output + sep)) throw Error();
    const data = gzipSync(readFileSync(file));
    res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream', 'Content-Encoding':'gzip', 'Content-Length':data.length});
    res.end(data);
  } catch { res.writeHead(404).end(); }
});

function staticChecks() {
  for (const file of files('content').filter(f => /\.(en|nl)\.md$/.test(f))) {
    const other = file.endsWith('.en.md') ? '.nl.md' : '.en.md';
    check(existsSync(join('content',file.slice(0,-6)+other)), 'Missing translation for '+file);
  }
  const keys = lang => [...readFileSync('themes/hello-friend-ng/i18n/'+lang+'.toml','utf8').matchAll(/^\[(.+?)\]/gm)].map(m=>m[1]).sort();
  assert.deepEqual(keys('en'), keys('nl'));
  const pages = files(output).filter(f => f.endsWith('.html'));
  for (const file of pages) {
    const html = readFileSync(join(output,file),'utf8');
    for (const [,value] of html.matchAll(/<(?:a|img|script|link)\b[^>]*?\s(?:href|src)=["']?([^\s"'>]+)/gi)) {
      const url = new URL(value,'https://reijn.dev/'+file);
      if (url.origin !== 'https://reijn.dev') continue;
      const path = target(url.pathname);
      check(path.startsWith(output+sep) && existsSync(path), file+' → '+url.pathname);
    }
    if (html.includes('<main') && /^(nl\/)?(about|projects|posts|books)\//.test(file)) {
      check(html.includes('hreflang=en-US') && html.includes('hreflang=nl-NL'), 'Missing published translation '+file);
    }
    if (/^(nl\/)?(posts\/|projects\/|books\/|about\/)?index.html$/.test(file))
      check(gzipSync(html).length < 20000, file+' exceeds 20 KB compressed HTML');
  }
  console.log('Checked translations and links in', pages.length, 'HTML files');
}

async function browserChecks(base) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    page.on('pageerror', e => errors.add(e.message));
    for (const lang of ['','nl/']) {
      await page.goto(base+lang+'posts/');
      const article = await page.locator('#archive a[href*="/2026/11/"][href*="cloudflare"]').first().getAttribute('href');
      for (const width of [375,768,1280]) {
        await page.setViewportSize({width,height:850});
        for (const path of ['','about/','about/military/','posts/','projects/','projects/portfolio/','books/','books/teamveiligheid/',article.slice(1+lang.length)]) {
          await page.goto(base+lang+path);
          await page.evaluate(() => document.fonts.ready);
          if (process.env.PREVIEW_DIR && !lang && !path)
            await page.screenshot({path:join(process.env.PREVIEW_DIR, width+'.png'), fullPage:true});
          const label = lang+path+' @ '+width;
          check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'Overflow '+label);
          check(await page.locator('main h1').count() === 1,'Heading '+label);
          if (width === 375 || width === 1280) {
            await page.emulateMedia({colorScheme:width===375?'light':'dark'});
            await page.addScriptTag({content:axe.source});
            const issues = await page.evaluate(async () => (await axe.run({runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.map(v=>v.id+' '+v.nodes[0].target+' '+v.nodes[0].failureSummary));
            for (const issue of issues) errors.add(label+' '+issue);
          }
          if (path === 'posts/') {
            const count = await page.locator('#archive .entry').count();
            for (const topic of ['privacy','software','infra','personalGrowth']) {
              await page.selectOption('#topic',topic);
              const visible = await page.locator('#archive .entry:visible').count();
              check(visible > 0 && visible < count, 'Filter '+topic);
            }
          }
        }
      }
      await page.setViewportSize({width:375,height:820});
      await page.goto(base+lang);
      await page.locator('.menu-trigger').press('Enter');
      await page.keyboard.press('Tab');
      check(await page.locator('.menu a:focus').count() === 1,'Mobile menu focus');
      await page.keyboard.press('Escape');
      check(await page.locator('.menu-trigger:focus').count() === 1 && await page.locator('.menu').isHidden(),'Escape');
      await page.locator('.theme-toggle').press('Enter');
      check(await page.locator('html[data-theme="light"]').count() === 1,'Keyboard theme switch');
      await page.goto(base+article.slice(1));
      check(await page.locator('html[data-theme="light"]').count() === 1,'Theme persistence');
      await page.evaluate(() => localStorage.removeItem('theme'));
      await page.locator('.languages a:not([aria-current])').click();
      check(await page.locator('.more ol').count() === 1 && page.url().startsWith(base+(lang?'posts/':'nl/posts/')), 'Translated article');
    }
  } finally { await browser.close(); }
}

async function scores(base) {
  const chrome = await launch({chromePath:chromium.executablePath(), chromeFlags:['--headless','--disable-gpu', ...(process.env.CI ? ['--no-sandbox'] : [])]}); // Ubuntu runners block Chrome's sandbox
  try {
    for (const route of ['','posts/']) {
      const {lhr} = await lighthouse(base+route, {port:chrome.port,onlyCategories:['performance','accessibility'],logLevel:'error'});
      const {performance,accessibility} = lhr.categories;
      console.log(route || '/', 'performance',performance.score,'accessibility',accessibility.score,'bytes',lhr.audits['total-byte-weight'].numericValue);
      check(performance.score >= .95,'Performance '+route);
      check(accessibility.score === 1,'Accessibility '+route+' '+accessibility.auditRefs.filter(a=>lhr.audits[a.id].score===0).map(a=>a.id));
      check(lhr.audits['total-byte-weight'].numericValue < 110000, '110 KB budget '+route);
    }
  } finally { await chrome.kill(); }
}

try {
  execFileSync('hugo',['--minify','--destination',output,'--printI18nWarnings'],{stdio:'inherit'});
  staticChecks();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const base = 'http://127.0.0.1:'+server.address().port+'/';
  await browserChecks(base);
  await scores(base);
} finally {
  server.close();
  rmSync(output,{recursive:true,force:true});
  if (errors.size) {
    console.error([...errors].join('\n'));
    process.exitCode = 1;
  }
}
