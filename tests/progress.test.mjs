import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeDocuments, toLocalDateString } from '../public/js/analyzer.js';
import { recordQuestionAttempt } from '../public/js/mastery.js';
import {
  MISTAKE_TAGS,
  dayProgress,
  isTaskDone,
  selectWrongQuestions,
  setMistakeTag,
  setTaskCompleted,
  wrongSummary
} from '../public/js/progress.js';

function localDateIn(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

const sample = `高等数学作业
1. 求极限 lim_{x→0} sin(3x)/(2x)。
2. 设 f(x)=x^3-2x，利用导数定义计算 f'(1)。
3. 计算不定积分 ∫ x e^{x^2} dx。`;

function makeAnalysis() {
  return analyzeDocuments(
    [{ name: 'homework-01.txt', type: 'text/plain', size: sample.length, text: sample }],
    { courseName: '高等数学', subjectPack: 'higher-math', examDate: localDateIn(3), dailyMinutes: 120 }
  );
}

test('计划任务都有稳定且不重复的 key', () => {
  const analysis = makeAnalysis();
  const keys = analysis.plan.flatMap(day => day.tasks.map(task => task.key));
  assert.ok(keys.length > 0);
  assert.ok(keys.every(Boolean));
  assert.equal(new Set(keys).size, keys.length);
});

test('勾选任务后进度会保存并可取消', () => {
  let analysis = makeAnalysis();
  const today = analysis.plan[0];
  const task = today.tasks[0];

  assert.equal(isTaskDone(analysis, task.key), false);
  analysis = setTaskCompleted(analysis, task.key, true);
  assert.equal(isTaskDone(analysis, task.key), true);

  const progress = dayProgress(analysis.plan[0], analysis);
  assert.equal(progress.done, 1);
  assert.equal(progress.total, analysis.plan[0].tasks.length);
  assert.equal(progress.minutesLeft, analysis.plan[0].tasks.reduce((sum, item) => sum + item.minutes, 0) - task.minutes);
  assert.equal(analysis.stats.todayDoneCount, 1);
  assert.equal(analysis.stats.planDoneCount, 1);

  // 重排计划后完成状态仍然保留
  analysis = recordQuestionAttempt(analysis, 'q-1', 'correct');
  assert.equal(isTaskDone(analysis, task.key), true);

  analysis = setTaskCompleted(analysis, task.key, false);
  assert.equal(isTaskDone(analysis, task.key), false);
  assert.equal(analysis.stats.todayDoneCount, 0);
});

test('错题本收录做错和部分会的题目，答对后移出', () => {
  let analysis = makeAnalysis();
  assert.equal(selectWrongQuestions(analysis).length, 0);

  analysis = recordQuestionAttempt(analysis, 'q-1', 'wrong');
  analysis = recordQuestionAttempt(analysis, 'q-2', 'partial');

  const items = selectWrongQuestions(analysis);
  assert.equal(items.length, 2);
  assert.equal(items[0].lastResult, 'wrong');
  assert.equal(items[0].wrongCount, 1);
  assert.equal(analysis.stats.wrongCount, 2);

  const summary = wrongSummary(analysis);
  assert.equal(summary.total, 2);
  assert.equal(summary.wrong, 1);
  assert.equal(summary.partial, 1);

  analysis = recordQuestionAttempt(analysis, 'q-1', 'correct');
  const after = selectWrongQuestions(analysis);
  assert.equal(after.length, 1);
  assert.equal(after[0].id, 'q-2');
});

test('错因标签可以记录并统计', () => {
  let analysis = makeAnalysis();
  analysis = recordQuestionAttempt(analysis, 'q-1', 'wrong');
  analysis = recordQuestionAttempt(analysis, 'q-2', 'wrong');

  analysis = setMistakeTag(analysis, 'q-1', MISTAKE_TAGS[0]);
  analysis = setMistakeTag(analysis, 'q-2', '计算');

  const items = selectWrongQuestions(analysis);
  assert.equal(items.find(item => item.id === 'q-1').mistakeTag, '概念');
  assert.equal(wrongSummary(analysis).byTag['概念'], 1);
  assert.equal(wrongSummary(analysis).byTag['计算'], 1);
  assert.equal(wrongSummary(analysis).byTag['未标记'], undefined);

  analysis = setMistakeTag(analysis, 'q-1', '');
  assert.equal(wrongSummary(analysis).byTag['未标记'], 1);
});
