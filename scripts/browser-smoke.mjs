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

await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

// 课程 1：高数示例（点击示例按钮会自动生成计划）
await page.getByRole('button', { name: '高数', exact: true }).click();
await page.locator('#results:not(.hidden)').waitFor({ timeout: 15_000 });
await page.locator('.stat-card').nth(1).waitFor();

const stats = await page.locator('.stat-card strong').allTextContents();
const dayCount = await page.locator('.day-card').count();
const topicCount = await page.locator('.topic-row').count();
const questionStat = stats.find(value => value.includes('道'));
if (!questionStat || Number.parseInt(questionStat, 10) < 1) throw new Error(`题目统计不符合预期: ${stats.join(', ')}`);
if (dayCount < 2) throw new Error('每日计划未生成');
if (topicCount < 5) throw new Error('考点主题过少');

// 日期回归：计划第一天必须是本地今天，不能早一天
const firstDayTitle = await page.locator('.day-card .day-title strong').first().innerText();
const today = new Date();
const dateMatch = firstDayTitle.match(/(\d+)月(\d+)日/);
if (!firstDayTitle.includes('今天') || !dateMatch) {
  throw new Error(`计划首日标题异常: ${firstDayTitle}`);
}
if (Number(dateMatch[1]) !== today.getMonth() + 1 || Number(dateMatch[2]) !== today.getDate()) {
  throw new Error(`计划首日日期不是今天: ${firstDayTitle}`);
}

// 课程 2：新建后载入线代示例
await page.getByRole('button', { name: '新建课程' }).click();
await page.getByRole('button', { name: '线代', exact: true }).click();
await page.locator('#results:not(.hidden)').waitFor({ timeout: 15_000 });

const optionCount = await page.locator('#workspaceSelect option').count();
if (optionCount !== 2) throw new Error(`课程数量不符合预期: ${optionCount}`);

// 切回课程 1（列表按保存时间倒序，当前课程是最近保存的线代）
const currentId = await page.locator('#workspaceSelect').inputValue();
const otherId = await page.locator(`#workspaceSelect option:not([value="${currentId}"])`).first().getAttribute('value');
await page.locator('#workspaceSelect').selectOption(otherId);
await page.locator('#courseName').waitFor();
const courseName = await page.locator('#courseName').inputValue();
if (courseName !== '高等数学') throw new Error(`切换课程后课程名不符: ${courseName}`);

// 刷新后仍然停留在当前课程
await page.reload({ waitUntil: 'networkidle' });
await page.locator('#results:not(.hidden)').waitFor({ timeout: 15_000 });
const courseNameAfterReload = await page.locator('#courseName').inputValue();
if (courseNameAfterReload !== '高等数学') throw new Error(`刷新后课程未恢复: ${courseNameAfterReload}`);
const optionCountAfterReload = await page.locator('#workspaceSelect option').count();
if (optionCountAfterReload !== 2) throw new Error(`刷新后课程数量变化: ${optionCountAfterReload}`);

// 今日任务勾选
const todayCard = page.locator('.day-card.today');
await todayCard.waitFor({ timeout: 10_000 });
await todayCard.locator('.task-check').first().check();
await page.locator('.task.done').first().waitFor({ timeout: 10_000 });

// 只看今天
const allDayCount = await page.locator('.day-card').count();
await page.locator('#planTodayOnly').check();
const todayOnlyCount = await page.locator('.day-card').count();
if (todayOnlyCount !== 1) throw new Error(`只看今天应只剩 1 天，实际 ${todayOnlyCount} 天（原本 ${allDayCount} 天）`);
await page.locator('#planTodayOnly').uncheck();

// 错题本：诊断里标记做错 → 进入错题本 → 记错因 → 重做答对后移出
await page.locator('#diagnosticList .diagnostic-item').first().getByRole('button', { name: '做错' }).click();
await page.locator('#wrongBookList .wrongbook-item').first().waitFor({ timeout: 10_000 });
const wrongCount = await page.locator('#wrongBookList .wrongbook-item').count();
if (wrongCount < 1) throw new Error('错题本没有收录做错的题目');

await page.locator('#wrongBookList .wrongbook-item select').first().selectOption('概念');
const wrongBookStatus = await page.locator('#wrongBookStatus').innerText();
if (!wrongBookStatus.includes('概念')) throw new Error(`错因统计未更新: ${wrongBookStatus}`);

await page.locator('#wrongBookList .wrongbook-item').first().getByRole('button', { name: '答对' }).click();
const wrongCountAfter = await page.locator('#wrongBookList .wrongbook-item').count();
if (wrongCountAfter !== wrongCount - 1) throw new Error(`答对后错题未移出: ${wrongCount} -> ${wrongCountAfter}`);

// 间隔复习：已诊断的知识点要显示记忆保持率和下次复习时间
const topicMetas = await page.locator('.topic-row .topic-meta').allInnerTexts();
if (!topicMetas.some(text => text.includes('下次复习'))) throw new Error('知识点没有显示下次复习信息');
if (!topicMetas.some(text => text.includes('记忆保持'))) throw new Error('知识点没有显示记忆保持率');
const diagnosticStatus = await page.locator('#diagnosticStatus').innerText();
if (!diagnosticStatus.includes('到期需复习')) throw new Error(`诊断状态缺少到期信息: ${diagnosticStatus}`);

// 刷新后勾选状态和错题本都还在
await page.reload({ waitUntil: 'networkidle' });
await page.locator('#results:not(.hidden)').waitFor({ timeout: 15_000 });
const doneAfterReload = await page.locator('.task.done').count();
if (doneAfterReload < 1) throw new Error('刷新后任务完成状态丢失');
const wrongAfterReload = await page.locator('#wrongBookList .wrongbook-item').count();
if (wrongAfterReload !== wrongCountAfter) throw new Error(`刷新后错题本数量变化: ${wrongCountAfter} -> ${wrongAfterReload}`);

if (consoleErrors.length) throw new Error(`浏览器控制台错误: ${consoleErrors.join(' | ')}`);

const outputDir = join(process.cwd(), 'output', 'playwright');
await mkdir(outputDir, { recursive: true });
const screenshot = join(outputDir, 'homework-review-planner-mvp.png');
await page.screenshot({ path: screenshot, fullPage: true });
console.log(JSON.stringify({ stats, dayCount, topicCount, firstDayTitle, optionCount, wrongCount, wrongCountAfter, doneAfterReload, screenshot }, null, 2));
await browser.close();
