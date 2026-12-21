import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

async function loadChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE,
    'playwright-core',
    'C:/Users/Alan/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright-core/index.mjs'
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const specifier = candidate.includes('\\') || candidate.includes('/') ? pathToFileURL(candidate).href : candidate;
      const module = await import(specifier);
      return module.chromium;
    } catch {
      /* 继续尝试下一个候选 */
    }
  }
  throw new Error('未找到 playwright-core，请先执行 npm install playwright-core 或设置 PLAYWRIGHT_CORE 环境变量。');
}

const chromium = await loadChromium();
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const consoleErrors = [];
page.on('console', message => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', error => consoleErrors.push(error.message));

await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

// 点击示例按钮会自动载入并生成复习计划
await page.getByRole('button', { name: '高数', exact: true }).click();
await page.locator('#results:not(.hidden)').waitFor({ timeout: 15_000 });

const initialTopicCount = await page.locator('.topic-row').count();
const initialDiagnosticCount = await page.locator('.diagnostic-item').count();
if (initialTopicCount < 5) throw new Error(`知识点过少: ${initialTopicCount}`);
if (initialDiagnosticCount < 3) throw new Error(`诊断题过少: ${initialDiagnosticCount}`);

await page.locator('#diagnosticList .diagnostic-item').first().getByRole('button', { name: '做错' }).click();
await page.locator('#diagnosticStatus', { hasText: '已记录' }).waitFor({ timeout: 5_000 });
await page.locator('.task-type', { hasText: '补弱' }).first().waitFor({ timeout: 5_000 });
await page.locator('.task-type', { hasText: '重做' }).first().waitFor({ timeout: 5_000 });

await page.reload({ waitUntil: 'networkidle' });
await page.locator('#results:not(.hidden)').waitFor({ timeout: 10_000 });
await page.locator('#diagnosticStatus', { hasText: '已记录' }).waitFor({ timeout: 5_000 });

const restoredTopics = await page.locator('.topic-row').count();
const masteryText = await page.locator('.stat-card').nth(5).innerText();
if (restoredTopics !== initialTopicCount) throw new Error(`刷新后知识点数量变化: ${initialTopicCount} -> ${restoredTopics}`);
if (!masteryText.includes('%')) throw new Error(`刷新后未恢复掌握度: ${masteryText}`);
if (consoleErrors.length) throw new Error(`浏览器控制台错误: ${consoleErrors.join(' | ')}`);

const outputDir = join(process.cwd(), 'output', 'playwright');
await mkdir(outputDir, { recursive: true });
const screenshot = join(outputDir, 'offline-stem-workspace.png');
await page.screenshot({ path: screenshot, fullPage: true });
console.log(JSON.stringify({ initialTopicCount, initialDiagnosticCount, restoredTopics, masteryText, screenshot }, null, 2));
await browser.close();
