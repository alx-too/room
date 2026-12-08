import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const playwrightCore = pathToFileURL('C:/Users/Alan/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright-core/index.mjs').href;
const { chromium } = await import(playwrightCore);

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
const consoleErrors = [];
page.on('console', message => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', error => consoleErrors.push(error.message));

await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '载入示例' }).click();
await page.getByRole('button', { name: '生成复习计划' }).click();
await page.locator('#results:not(.hidden)').waitFor({ timeout: 10_000 });

await page.getByRole('button', { name: '用 Qwen3 校正分类' }).click();
await page.locator('#llmStatus.success', { hasText: 'Qwen3 已校正' }).waitFor({ timeout: 240_000 });
const llmStatus = await page.locator('#llmStatus').textContent();
const qwenBadges = await page.locator('.pill.purple').count();
if (qwenBadges < 1) throw new Error('页面没有显示 Qwen3 校正标记。');
if (consoleErrors.length) throw new Error(`浏览器控制台错误: ${consoleErrors.join(' | ')}`);

const outputDir = join(process.cwd(), 'output', 'playwright');
await mkdir(outputDir, { recursive: true });
const screenshot = join(outputDir, 'homework-review-planner-qwen3.png');
await page.screenshot({ path: screenshot, fullPage: true });
console.log(JSON.stringify({ llmStatus, qwenBadges, screenshot }, null, 2));
await browser.close();
