import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeDocuments,
  applyQuestionOverride,
  detectQuestionType,
  extractTopicTerms,
  splitQuestions,
  toLocalDateString,
  toMarkdown
} from '../public/js/analyzer.js';

const sample = `高等数学作业
1. 求极限 lim_{x→0} sin(3x)/(2x)。
2. 设 f(x)=x^3-2x，利用导数定义计算 f'(1)。
3. 计算不定积分 ∫ x e^{x^2} dx。
4. 证明罗尔定理：函数连续且可导，f(a)=f(b)，则存在 c 使得 f'(c)=0。`;

function examDateIn(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

test('识别编号题目', () => {
  const result = splitQuestions(sample, 'homework-01.txt');
  assert.equal(result.method, 'numbered-headers');
  assert.equal(result.questions.length, 4);
  assert.equal(result.questions[0].number, 1);
});

test('识别题型', () => {
  assert.equal(detectQuestionType('求极限并计算'), '计算题');
  assert.equal(detectQuestionType('证明罗尔定理'), '证明题');
});

test('提取主题线索', () => {
  const terms = extractTopicTerms(sample);
  assert.ok(terms.includes('极限'));
  assert.ok(terms.includes('导数'));
  assert.ok(terms.includes('积分'));
});

test('归并中英文同义知识点并保留判断证据', () => {
  const text = `高等数学练习
1. Use l'Hopital's rule to calculate lim_{x→0} sin(x)/x.
2. 使用罗比达法则求极限。`;
  const analysis = analyzeDocuments(
    [{ name: 'practice.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '高等数学', examDate: examDateIn(3), dailyMinutes: 120 }
  );

  assert.deepEqual(analysis.questions.map(question => question.conceptNames[0]), ['洛必达法则', '洛必达法则']);
  assert.ok(analysis.topics.some(topic => topic.name === '洛必达法则'));
  assert.ok(analysis.questions[0].evidence.some(item => item.text.includes("l'hopital")));
});

test('人工校正后自动重建知识点、优先级和计划', () => {
  const analysis = analyzeDocuments(
    [{ name: 'homework-01.txt', type: 'text/plain', size: sample.length, text: sample }],
    { courseName: '高等数学', examDate: examDateIn(3), dailyMinutes: 120, intensity: 'balanced' }
  );

  applyQuestionOverride(analysis, 'q-1', { type: '证明题', conceptIds: ['lhopital-rule'] });
  const question = analysis.questions[0];
  const topic = analysis.topics.find(item => item.id === 'lhopital-rule');

  assert.equal(question.type, '证明题');
  assert.equal(question.overridden, true);
  assert.equal(topic.frequency, 1);
  assert.ok(analysis.plan.some(day => day.tasks.some(task => task.topicId === 'lhopital-rule')));
});

test('生成完整复习分析', () => {
  const analysis = analyzeDocuments(
    [{ name: 'homework-01.txt', type: 'text/plain', size: sample.length, text: sample }],
    { courseName: '高等数学', examDate: examDateIn(3), dailyMinutes: 120, intensity: 'balanced' }
  );
  assert.equal(analysis.stats.documentCount, 1);
  assert.equal(analysis.stats.questionCount, 4);
  assert.equal(analysis.plan.length, 3);
  assert.equal(analysis.discipline.name, '数学');
  assert.ok(analysis.stats.totalMinutes > 0);
  assert.match(toMarkdown(analysis), /# 高等数学复习计划/);
  assert.match(toMarkdown(analysis), /知识点证据/);
});

test('计划首日使用本地日期，不会因时区早一天', () => {
  const analysis = analyzeDocuments(
    [{ name: 'homework-01.txt', type: 'text/plain', size: sample.length, text: sample }],
    { courseName: '高等数学', examDate: examDateIn(3), dailyMinutes: 120 }
  );
  assert.equal(analysis.plan[0].label, '今天');
  assert.equal(analysis.plan[0].date, toLocalDateString(new Date()));
  assert.equal(analysis.plan[2].date, examDateIn(2));
});
