import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const playwrightCore = pathToFileURL('C:/Users/Alan/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright-core/index.mjs').href;
const { chromium } = await import(playwrightCore);

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const consoleErrors = [];
page.on('console', message => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', error => consoleErrors.push(error.message));

await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '载入示例' }).click();
await page.getByRole('button', { name: '生成复习计划' }).click();
await page.locator('#results:not(.hidden)').waitFor({ timeout: 10_000 });
await page.locator('.stat-card').nth(1).waitFor();

const stats = await page.locator('.stat-card strong').allTextContents();
const dayCount = await page.locator('.day-card').count();
const topicCount = await page.locator('.topic-row').count();
if (!stats.some(value => value.includes('10道'))) throw new Error(`题目统计不符合预期: ${stats.join(', ')}`);
if (dayCount < 2) throw new Error('每日计划未生成');
if (topicCount < 5) throw new Error('考点主题过少');
if (consoleErrors.length) throw new Error(`浏览器控制台错误: ${consoleErrors.join(' | ')}`);

const outputDir = join(process.cwd(), 'output', 'playwright');
await mkdir(outputDir, { recursive: true });
const screenshot = join(outputDir, 'homework-review-planner-mvp.png');
await page.screenshot({ path: screenshot, fullPage: true });
console.log(JSON.stringify({ stats, dayCount, topicCount, screenshot }, null, 2));
await browser.close();

