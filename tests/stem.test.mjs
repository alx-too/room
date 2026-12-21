import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeDocuments,
  classificationStatusText,
  toLocalDateString
} from '../public/js/analyzer.js';
import {
  masterySummary,
  recordQuestionAttempt,
  selectDiagnosticQuestions
} from '../public/js/mastery.js';
import { clearWorkspace, loadWorkspace, saveWorkspace } from '../public/js/storage.js';
import { selectSubjectPackId } from '../public/js/subject-packs.js';

function examDateIn(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

test('概率课程包能正确消解“连续”歧义并识别贝叶斯公式', () => {
  const text = `1. 设 X 为连续型随机变量，其概率密度函数 f(x) 已知，求分布函数 F(x)。
2. 已知 P(A|B)=0.8，P(B)=0.3，利用贝叶斯公式求 P(B|A)。`;
  const analysis = analyzeDocuments(
    [{ name: 'probability-homework.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '概率论', subjectPack: 'probability', examDate: examDateIn(5), dailyMinutes: 120 }
  );

  assert.equal(analysis.questions[0].conceptIds[0], 'random-variables');
  assert.equal(analysis.questions[1].conceptIds[0], 'bayes');
  assert.ok(!analysis.questions[0].conceptIds.includes('continuity'));
  assert.ok(analysis.questions[0].candidates.length >= 1);
});

test('线性代数课程包识别逆矩阵、线性方程组并保留前置关系', () => {
  const text = `1. 求矩阵 A 的逆矩阵，其中 det(A) 已知。
2. 解齐次线性方程组 Ax=0，并求基础解系。
3. 求矩阵 A 的特征值和特征向量。`;
  const analysis = analyzeDocuments(
    [{ name: 'linear-algebra-homework.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '线性代数', subjectPack: 'linear-algebra', examDate: examDateIn(5), dailyMinutes: 120 }
  );

  assert.equal(analysis.questions[0].conceptIds[0], 'inverse-matrix');
  assert.equal(analysis.questions[1].conceptIds[0], 'linear-equations');
  assert.equal(analysis.questions[2].conceptIds[0], 'eigenvalues');

  const equations = analysis.topics.find(topic => topic.id === 'linear-equations');
  assert.ok(equations.prereqNames.includes('矩阵的秩'));
});

test('作答结果会更新掌握度，并把首诊任务重排为补弱和重做', () => {
  const text = `1. 求极限 lim_{x→0} sin(3x)/(2x)。
2. 使用洛必达法则求极限。
3. 求定积分 ∫_0^1 x sqrt(1+x^2) dx。`;
  let analysis = analyzeDocuments(
    [{ name: 'higher-math-homework.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '高等数学', subjectPack: 'higher-math', examDate: examDateIn(4), dailyMinutes: 120 }
  );

  assert.ok(analysis.plan.some(day => day.tasks.some(task => task.type === '首诊' && task.topicId === 'function-limit')));

  analysis = recordQuestionAttempt(analysis, 'q-1', 'wrong');
  const mastery = analysis.mastery['function-limit'];
  const topic = analysis.topics.find(item => item.id === 'function-limit');
  const taskTypes = analysis.plan.flatMap(day => day.tasks).filter(task => task.topicId === 'function-limit').map(task => task.type);

  assert.ok(mastery.score < 0.35);
  assert.equal(mastery.wrong, 1);
  assert.equal(topic.masteryStatus, '薄弱');
  assert.ok(taskTypes.includes('补弱'));
  assert.ok(taskTypes.includes('重做'));
  assert.equal(analysis.stats.diagnosedCount, 1);

  const diagnosticIds = selectDiagnosticQuestions(analysis).map(item => item.id);
  assert.equal(new Set(diagnosticIds).size, diagnosticIds.length);

  const summary = masterySummary(analysis);
  assert.equal(summary.diagnosed, 1);
  assert.equal(summary.weak, 1);
});

test('课程包自动识别覆盖三科，未知材料不强行归类', () => {
  assert.equal(selectSubjectPackId({ courseName: '高等数学 A1' }), 'higher-math');
  assert.equal(selectSubjectPackId({ courseName: 'Linear Algebra' }), 'linear-algebra');
  assert.equal(selectSubjectPackId({ courseName: '概率论与数理统计' }), 'probability');
  assert.equal(selectSubjectPackId({ courseName: '我的课程', text: '请谈谈本学期印象最深的一件事。' }), null);

  const text = '1. 请谈谈你本学期印象最深的一件事。';
  const analysis = analyzeDocuments(
    [{ name: 'reflection.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '高等数学', subjectPack: 'higher-math', examDate: examDateIn(3), dailyMinutes: 90 }
  );
  assert.equal(analysis.questions[0].conceptIds.length, 0);
  assert.equal(analysis.questions[0].classificationStatus, 'unknown');
  assert.equal(classificationStatusText('unknown'), '未识别');
});

test('本地工作区可以保存、恢复和清空', () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key)
  };

  const text = '1. 求极限 lim_{x→0} sin(x)/x。';
  const analysis = analyzeDocuments(
    [{ name: 'workspace.txt', type: 'text/plain', size: text.length, text }],
    { courseName: '高等数学', subjectPack: 'higher-math', examDate: examDateIn(2), dailyMinutes: 90 }
  );

  const saved = saveWorkspace({ analysis, documents: [], filesMeta: [] });
  assert.equal(saved.ok, true);
  const restored = loadWorkspace();
  assert.equal(restored.analysis.questions.length, 1);
  assert.equal(restored.analysis.questions[0].conceptIds[0], 'function-limit');
  clearWorkspace();
  assert.equal(loadWorkspace(), null);
  delete globalThis.localStorage;
});
