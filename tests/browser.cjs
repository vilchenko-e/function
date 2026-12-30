// Optional smoke test. Uses a temporary SQLite database, never data/library.sqlite3.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

async function run() {
  const temp = mkdtempSync(path.join(tmpdir(), 'function-test-'));
  const server = spawn(process.env.FUNCTION_PYTHON || 'python', [
    '-c',
    'from app.main import create_app; from pathlib import Path; import sys,uvicorn; uvicorn.run(create_app(Path(sys.argv[1])),host="127.0.0.1",port=0)',
    path.join(temp, 'test.sqlite3'),
  ], { cwd: path.resolve(__dirname, '..'), windowsHide: true });
  let browser;
  try {
    const origin = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Startup timeout')), 15000);
      server.on('error', reject);
      server.on('exit', () => {
        clearTimeout(timer);
        reject(Error('Server exited'));
      });
      server.stderr.on('data', data => {
        const url = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
        if (url) {
          clearTimeout(timer);
          resolve(url[0]);
        }
      });
    });
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin);
    await page.getByText('Пока нет материалов').waitFor();
    if (process.env.PREVIEW_DIR) {
      await page.screenshot({path: path.join(process.env.PREVIEW_DIR, 'library.png')});
    }

    const click = name => page.getByRole('button', { name, exact: true }).click();
    const create = () => page.getByRole('link', {name:'Создать материал'}).click();
    const title = page.locator('[name=title]');
    const content = page.locator('[name=content]');
    const sources = page.locator('[name=sources]');
    const warning = page.locator('#editor [role=alert]');
    await create();
    await click('Сохранить');
    await warning.waitFor();
    await title.fill('Предел');
    await content.fill('x'.repeat(16000));
    await click('Сохранить');
    assert.match(await warning.innerText(), /16 000/);
    const text = '<b>Текст</b> и Γ(x)';
    await content.fill(text);
    await sources.fill('Книга');
    await click('Сохранить');
    await page.locator('#reader').waitFor();
    await page.reload();
    await page.getByText(text, {exact:true}).waitFor();
    assert.equal(await page.locator('.content b').count(), 0);

    await create();
    await title.fill('Предел');
    await content.fill(text);
    await sources.fill('Книга');
    await click('Сохранить');
    await warning.waitFor();
    assert.match(await warning.innerText(), /уже существует/);
    assert.equal(await content.inputValue(), text);
    await page.getByText('Отмена', {exact:true}).filter({visible:true}).click();
    await page.setViewportSize({width:375,height:812});
    const search = page.getByRole('searchbox');
    await search.fill('неизвестно');
    await page.getByText('Ничего не найдено').waitFor();
    await search.fill('книг');
    await page.locator('.card').click();
    await page.getByText('Редактировать', {exact:true}).click();
    await title.fill('Изменённый материал');
    if (process.env.PREVIEW_DIR) {
      await page.screenshot({path:path.join(process.env.PREVIEW_DIR, 'editor.png'),fullPage:true});
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click('Сохранить');
    await page.getByRole('heading', {name:'Изменённый материал'}).waitFor();
    await click('Удалить');
    await page.keyboard.press('Escape');
    await page.locator('#remove').waitFor({state:'hidden'});
    await click('Удалить');
    await click('Удалить материал');
    await page.getByText('Пока нет материалов').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: desktop/mobile, validation, create, reload, duplicate, search, edit, cancel, delete');
  } finally {
    await browser?.close();
    if (server.pid && server.exitCode === null) {
      const stopped = once(server, 'exit');
      server.kill();
      await stopped;
    }
    rmSync(temp, {recursive:true, force:true});
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
