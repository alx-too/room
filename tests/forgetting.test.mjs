import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeDocuments, rebuildDerived, toLocalDateString } from '../public/js/analyzer.js';
import { addDays } from '../public/js/date-utils.js';
import {
  BASE_HALF_LIFE_DAYS,
  DECAY_FLOOR,
  MAX_HALF_LIFE_DAYS,
  computeHalfLifeDays,
  describeReview,
  nextIntervalDays,
  retention,
  reviewState
} from '../public/js/forgetting.js';
import { masterySummary, recordQuestionAttempt } from '../public/js/mastery.js';

const NOW = new Date('2026-12-21T09:00:00');

function record(overrides = {}) {
  return {
    score: 0.9,
    attempts: 3,
    correct: 3,
    partial: 0,
    wrong: 0,
    firstAttemptAt: addDays(NOW, -10).toISOString(),
    lastAttemptAt: NOW.toISOString(),
    lastResult: 'correct',
    ...overrides
  };
}

test('半衰期随答对次数增长、做错会拉回，并有上限', () => {
  assert.equal(computeHalfLifeDays(record({ correct: 0, partial: 0, wrong: 0 })), BASE_HALF_LIFE_DAYS);
  assert.equal(computeHalfLifeDays(record({ correct: 3 })), BASE_HALF_LIFE_DAYS + 6);
  assert.equal(computeHalfLifeDays(record({ correct: 3, wrong: 2 })), BASE_HALF_LIFE_DAYS + 4);
  assert.equal(computeHalfLifeDays(record({ correct: 2, partial: 2 })), BASE_HALF_LIFE_DAYS + 6);
  assert.equal(computeHalfLifeDays(record({ correct: 50 })), MAX_HALF_LIFE_DAYS);
});

test('保持率在恰好一个半衰期后降到一半', () => {
  assert.equal(retention(0, 8), 1);
  assert.equal(retention(8, 8), 0.5);
  assert.ok(retention(4, 8) > 0.7 && retention(4, 8) < 0.8);
});

test('有效掌握度随时间衰减，但不会超过原始值，也不会归零', () => {
  const immediate = reviewState(record(), NOW);
  assert.equal(immediate.effective, 0.9);
  assert.equal(immediate.retention, 1);

  const afterHalfLife = reviewState(record(), addDays(NOW, 8));
  assert.equal(afterHalfLife.retention, 0.5);
  assert.ok(Math.abs(afterHalfLife.effective - (DECAY_FLOOR + (0.9 - DECAY_FLOOR) * 0.5)) < 1e-9);
  assert.ok(afterHalfLife.effective < immediate.effective);
  assert.ok(afterHalfLife.effective > DECAY_FLOOR);

  const longAfter = reviewState(record(), addDays(NOW, 400));
  assert.ok(longAfter.effective >= DECAY_FLOOR);
  assert.ok(longAfter.effective <= 0.9);
});

test('原本就低于下限的知识点不会因为放久了反而变好', () => {
  const weak = record({ score: 0.2, correct: 0, wrong: 3, lastResult: 'wrong' });
  const now = reviewState(weak, NOW);
  const later = reviewState(weak, addDays(NOW, 30));
  assert.equal(now.effective, 0.2);
  assert.equal(later.effective, 0.2);
});

test('下次复习间隔：做错立即重做，部分会减半，答对按半衰期', () => {
  assert.equal(nextIntervalDays(record({ lastResult: 'wrong' })), 0);
  assert.equal(nextIntervalDays(record({ lastResult: 'partial', correct: 3 })), 4);
  assert.equal(nextIntervalDays(record({ lastResult: 'correct', correct: 3 })), 8);

  const state = reviewState(record(), NOW);
  assert.equal(state.dueDate, toLocalDateString(addDays(NOW, 8)));
  assert.equal(state.daysToDue, 8);
  assert.equal(state.isDue, false);

  const due = reviewState(record(), addDays(NOW, 9));
  assert.equal(due.isDue, true);
  assert.equal(due.overdueDays, 1);
  assert.match(describeReview(due), /逾期 1 天/);
  assert.match(describeReview(state), /8 天后复习/);
});

test('未诊断的知识点没有记忆状态', () => {
  assert.equal(reviewState(null, NOW), null);
  assert.equal(reviewState({ score: 0.5, attempts: 0 }, NOW), null);
});

function makeAnalysis(examInDays = 10) {
  const text = '1. 求极限 lim_{x→0} sin(x)/x。\n2. 求极限 lim_{x→0} (1-cos x)/x^2。';
  return analyzeDocuments(
    [{ name: 'higher-math-homework.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '高等数学', subjectPack: 'higher-math', examDate: toLocalDateString(addDays(NOW, examInDays)), dailyMinutes: 120 }
  );
}

test('计划会把未到期的稳定知识点推迟到到期日，薄弱的立刻安排', () => {
  const analysis = makeAnalysis(10);
  analysis.mastery = {
    'function-limit': record()
  };
  rebuildDerived(analysis, NOW);

  const topic = analysis.topics.find(item => item.id === 'function-limit');
  assert.equal(topic.masteryStatus, '稳定');
  assert.equal(topic.intervalDays, 8);
  assert.equal(topic.dueDate, toLocalDateString(addDays(NOW, 8)));

  const dayIndex = analysis.plan.findIndex(day => day.tasks.some(task => task.key === 'main::function-limit'));
  assert.equal(analysis.plan[dayIndex].date, toLocalDateString(addDays(NOW, 8)));

  // 薄弱知识点仍然排在今天
  analysis.mastery['function-limit'] = record({ score: 0.2, correct: 0, wrong: 3, lastResult: 'wrong' });
  rebuildDerived(analysis, NOW);
  const weakIndex = analysis.plan.findIndex(day => day.tasks.some(task => task.key === 'main::function-limit'));
  assert.equal(weakIndex, 0);
});

test('到期日超过考试时，复习至少排在考前一天', () => {
  const analysis = makeAnalysis(3);
  analysis.mastery = { 'function-limit': record() };
  rebuildDerived(analysis, NOW);

  const dayIndex = analysis.plan.findIndex(day => day.tasks.some(task => task.key === 'main::function-limit'));
  assert.equal(dayIndex, analysis.plan.length - 1);
});

test('放久之后掌握度会下降，状态和汇总随之变化', () => {
  const analysis = makeAnalysis(10);
  analysis.mastery = { 'function-limit': record() };
  rebuildDerived(analysis, NOW);
  const before = analysis.topics.find(item => item.id === 'function-limit');
  const summaryBefore = masterySummary(analysis, NOW);

  rebuildDerived(analysis, addDays(NOW, 8));
  const after = analysis.topics.find(item => item.id === 'function-limit');
  const summaryAfter = masterySummary(analysis, addDays(NOW, 8));

  assert.ok(after.masteryScore < before.masteryScore);
  assert.equal(before.masteryStatus, '稳定');
  assert.equal(after.masteryStatus, '巩固中');
  assert.ok(summaryAfter.average < summaryBefore.average);
  assert.equal(summaryAfter.due, 1);
});

test('同一题同一天重复标记相同结果不重复计分', () => {
  let analysis = makeAnalysis(10);
  analysis = recordQuestionAttempt(analysis, 'q-1', 'correct', NOW);
  const firstScore = analysis.mastery['function-limit'].score;
  const firstAttempts = analysis.mastery['function-limit'].attempts;

  analysis = recordQuestionAttempt(analysis, 'q-1', 'correct', addDays(NOW, 0.01));
  assert.equal(analysis.lastAttemptDuplicate, true);
  assert.equal(analysis.mastery['function-limit'].score, firstScore);
  assert.equal(analysis.mastery['function-limit'].attempts, firstAttempts);

  // 换成不同结果仍然计分
  analysis = recordQuestionAttempt(analysis, 'q-1', 'wrong', NOW);
  assert.equal(analysis.lastAttemptDuplicate, false);
  assert.ok(analysis.mastery['function-limit'].score < firstScore);

  // 第二天再标记相同结果也计分
  const scoreBefore = analysis.mastery['function-limit'].score;
  analysis = recordQuestionAttempt(analysis, 'q-1', 'wrong', addDays(NOW, 1));
  assert.equal(analysis.lastAttemptDuplicate, false);
  assert.ok(analysis.mastery['function-limit'].score <= scoreBefore);
});
