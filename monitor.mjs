import { mkdir, writeFile, rename, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { primaryStatus, resaleStatus, combinedStatus, TARGET } from './classify.mjs';

const URL = 'https://www.ticketone.it/event/22simba-per-miria-22simba-live-al-forum-unipol-forum-22409137/';
const interval = 300_000;
const directory = process.env.DATA_DIR || './data';
let stopping = false;
const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  stopping = true;
  controller.abort();
});

async function check() {
  const result = { checkedAt: new Date().toISOString(), url: URL, target: TARGET,
    primary: { status: 'unknown', reason: 'Controllo non completato' },
    resale: { status: 'unknown', reason: 'Controllo non completato' } };
  let browser; let page;
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch({ channel: 'chrome', headless: false, chromiumSandbox: true });
    page = await browser.newPage({ locale: 'it-IT' });
    page.setDefaultTimeout(15_000);
    const response = await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    if (!response?.ok()) throw new Error(`TicketOne HTTP ${response?.status() ?? 'nessuna risposta'}`);
    const reject = page.getByRole('button', { name: 'Rifiuta e Chiudi', exact: true });
    if (await reject.isVisible()) await reject.click();
    await page.locator('[data-qa="price-category"]').first().waitFor({ state: 'visible' });
    if (!/22simba/i.test(await page.title())) throw new Error('Pagina evento non riconosciuta');
    const cards = await page.locator('[data-qa="price-category"]').evaluateAll(elements => elements.map(card => {
      const visible = el => el.getClientRects().length > 0;
      const selects = [...card.querySelectorAll('select')].filter(el => !el.disabled && visible(el));
      const inputs = [...card.querySelectorAll('input[type="number"], input[role="spinbutton"]')]
        .filter(el => !el.disabled && visible(el));
      return {
        label: card.querySelector('.pc-list-category')?.textContent?.trim() || '',
        hint: card.querySelector('[data-qa="ticket-type-availability-hint"]')?.textContent?.trim() || '',
        canSelectOne: selects.some(el => [...el.options].some(option => option.value === '1' && !option.disabled))
          || inputs.some(el => Number(el.min || 0) <= 1 && (!el.max || Number(el.max) >= 1)),
      };
    }));
    result.primary = primaryStatus(cards);
    try {
      // Scrolling triggers the lazy-loaded fanSALE widget. Read only; never reserve tickets.
      const widget = page.locator('#fansaleframe, .fansaleframe').first();
      await widget.scrollIntoViewIfNeeded();
      let resaleFrame;
      for (let attempt = 0; attempt < 15; attempt++) {
        resaleFrame = page.frames().find(frame => /^https:\/\/(?:www\.)?fansale\.it\//i.test(frame.url()));
        if (resaleFrame && /biglietti da fan a fan/i.test(await resaleFrame.locator('body').innerText().catch(() => ''))) break;
        await sleep(1000);
      }
      if (!resaleFrame) throw new Error('Widget fanSALE non raggiungibile');
      const text = await resaleFrame.locator('body').innerText();
      const offers = await resaleFrame.locator('a[href]').evaluateAll(links => links.map(link => {
        const text = link.innerText.replace(/\s+/g, ' ').trim();
        const match = text.match(/(\d+)\s+bigliett[oi]\s+disponibil[ei]/i);
        return { text, quantity: match ? Number(match[1]) : 0, url: link.href };
      }).filter(offer => offer.quantity > 0));
      // If quantities are visible but their links could not be parsed, do not report sold out.
      result.resale = /\d+\s+bigliett[oi]\s+disponibil[ei]/i.test(text) && !offers.length
        ? { status: 'unknown', reason: 'Offerte visibili, struttura da verificare' }
        : resaleStatus({ loaded: true, text, offers });
    } catch (error) {
      result.resale = { status: 'unknown', reason: error.message };
    }
  } catch (error) {
    result.error = error.message;
    result.pageTitle = await page?.title().catch(() => '');
    result.pageText = (await page?.locator('body').innerText({ timeout: 5000 }).catch(() => '') || '').slice(0,2000);
    if (page) {
      try {
        const resaleUrl = 'https://www.fansale.it/detailSearch.htm?affiliate=FIT&language=it&mobile=true&name=22simba&evId=22409137&minPrice=0.0&vrid=1523495&tab=false';
        const response = await page.goto(resaleUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        const text = await page.locator('body').innerText();
        const offers = await page.locator('a[href]').evaluateAll(links => links.map(link => {
          const text = link.innerText.replace(/\s+/g, ' ').trim();
          const match = text.match(/(\d+)\s+bigliett[oi]\s+disponibil[ei]/i);
          return { text, quantity: match ? Number(match[1]) : 0, url: link.href };
        }).filter(offer => offer.quantity > 0));
        result.resale = /\d+\s+bigliett[oi]\s+disponibil[ei]/i.test(text) && !offers.length
          ? { status: 'unknown', reason: 'Offerte visibili, struttura da verificare' }
          : resaleStatus({ loaded: response?.ok(), text, offers });
        result.resalePageTitle = await page.title();
        if (result.resale.status === 'unknown') result.resalePageText = text.slice(0,1000);
      } catch (resaleError) {
        result.resale = { status: 'unknown', reason: resaleError.message };
      }
    }
  } finally {
    await browser?.close().catch(() => {});
  }
  result.status = combinedStatus(result.primary, result.resale);
  result.finishedAt = new Date().toISOString();
  await mkdir(directory, { recursive: true });
  const json = JSON.stringify(result);
  await writeFile(join(directory, 'latest.json.tmp'), json + '\n');
  await rename(join(directory, 'latest.json.tmp'), join(directory, 'latest.json'));
  await appendFile(join(directory, 'history.jsonl'), json + '\n');
  console.log(json);
  return result;
}

do {
  const started = Date.now();
  const result = await check();
  if (process.argv.includes('--once')) {
    if (result.status === 'unknown' && !process.argv.includes('--record-only')) process.exitCode = 2;
    break;
  }
  // Fixed start-to-start interval, no overlapping checks; no notifications are sent.
  if (!stopping) await sleep(Math.max(0, interval - (Date.now() - started)), undefined,
    { signal: controller.signal }).catch(error => { if (error.name !== 'AbortError') throw error; });
} while (!stopping);
